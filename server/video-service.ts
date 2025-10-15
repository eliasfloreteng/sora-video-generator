import OpenAI from 'openai';
import type { VideoJob, VideoGenerationRequest } from './types';

// In-memory job storage (jobs are tracked by ID, videos not saved)
const jobs = new Map<string, VideoJob>();

export async function createVideoGeneration(
  apiKey: string,
  request: VideoGenerationRequest
): Promise<VideoJob> {
  const openai = new OpenAI({ apiKey });

  try {
    // Create video generation request using the correct API
    // Map our format to OpenAI's expected format
    const createParams: any = {
      model: 'sora-2',
      prompt: request.prompt,
    };

    if (request.duration) {
      createParams.seconds = request.duration.toString();
    }

    // Convert resolution and aspect ratio to OpenAI's size format
    if (request.resolution) {
      const aspectRatio = request.aspectRatio || 'portrait';

      // Map resolution + aspect ratio to size format (widthxheight)
      if (aspectRatio === 'portrait') {
        // Portrait: 9:16 aspect ratio (vertical)
        if (request.resolution === '720p') {
          createParams.size = '720x1280';
        } else if (request.resolution === '1080p') {
          createParams.size = '1080x1920';
        } else {
          createParams.size = request.resolution;
        }
      } else {
        // Landscape: 16:9 aspect ratio (horizontal)
        if (request.resolution === '720p') {
          createParams.size = '1280x720';
        } else if (request.resolution === '1080p') {
          createParams.size = '1920x1080';
        } else {
          createParams.size = request.resolution;
        }
      }
    }

    const response = await openai.videos.create(createParams);

    // Store job information
    const job: VideoJob = {
      id: response.id,
      status: response.status === 'queued' ? 'pending' : 'processing',
      prompt: request.prompt,
      duration: request.duration,
      resolution: request.resolution,
      aspectRatio: request.aspectRatio,
      createdAt: Date.now(),
    };

    jobs.set(job.id, job);

    // Start polling for completion in the background
    pollVideoStatus(apiKey, job.id).catch(err => {
      console.error('Error polling video status:', err);
      const job = jobs.get(job.id);
      if (job) {
        job.status = 'failed';
        job.error = err.message;
      }
    });

    return job;
  } catch (error: any) {
    console.error('Error creating video generation:', error);
    throw new Error(`Failed to create video generation: ${error.message}`);
  }
}

export async function pollVideoStatus(apiKey: string, jobId: string): Promise<void> {
  const openai = new OpenAI({ apiKey });
  const maxAttempts = 120; // 10 minutes with 5 second intervals
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      // Retrieve the video generation status using the correct API
      const response = await openai.videos.retrieve(jobId);

      const job = jobs.get(jobId);
      if (!job) return;

      // Update job progress if available
      if ('progress' in response && typeof response.progress === 'number') {
        job.progress = response.progress;
      }

      // Update job status based on response
      if (response.status === 'completed') {
        job.status = 'completed';
        // Store the video ID for later download
        job.videoUrl = jobId; // We'll use this to fetch content later
        return;
      } else if (response.status === 'failed') {
        job.status = 'failed';
        job.error = response.error?.message || 'Video generation failed';
        return;
      } else if (response.status === 'queued') {
        job.status = 'pending';
      } else {
        job.status = 'processing';
      }

      // Still processing, wait and try again
      await new Promise(resolve => setTimeout(resolve, 5000));
      attempts++;
    } catch (error: any) {
      console.error('Error polling video status:', error);
      const job = jobs.get(jobId);
      if (job) {
        job.status = 'failed';
        job.error = error.message;
      }
      throw error;
    }
  }

  // Timeout
  const job = jobs.get(jobId);
  if (job) {
    job.status = 'failed';
    job.error = 'Video generation timed out';
  }
}

export function getJob(jobId: string): VideoJob | null {
  return jobs.get(jobId) || null;
}

export function getAllJobs(jobIds: string[]): VideoJob[] {
  return jobIds
    .map(id => jobs.get(id))
    .filter((job): job is VideoJob => job !== null);
}

export async function getVideoStream(apiKey: string, jobId: string): Promise<ReadableStream | null> {
  const job = jobs.get(jobId);
  if (!job || job.status !== 'completed') {
    return null;
  }

  try {
    // Download the video content using the correct API
    const openai = new OpenAI({ apiKey });
    const response = await openai.videos.downloadContent(jobId);

    // Convert the response to a ReadableStream
    const blob = await response.blob();
    return blob.stream();
  } catch (error) {
    console.error('Error fetching video:', error);
    return null;
  }
}
