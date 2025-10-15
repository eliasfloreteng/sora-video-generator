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

// Helper function to convert OpenAI video response to our VideoJob format
function convertOpenAIResponseToJob(response: any): VideoJob {
  // Map OpenAI status to our internal status
  let jobStatus: 'pending' | 'processing' | 'completed' | 'failed' = 'processing';
  if (response.status === 'completed') {
    jobStatus = 'completed';
  } else if (response.status === 'failed') {
    jobStatus = 'failed';
  } else if (response.status === 'in_progress') {
    jobStatus = 'processing';
  } else {
    jobStatus = 'pending'; // queued or other statuses
  }

  const job: VideoJob = {
    id: response.id,
    status: jobStatus,
    prompt: '', // We don't have the original prompt from OpenAI
    createdAt: response.created_at ? response.created_at * 1000 : Date.now(),
    progress: response.progress,
  };

  // Extract metadata from OpenAI response if available
  if ('seconds' in response && response.seconds) {
    job.duration = parseInt(response.seconds);
  }
  if ('size' in response && response.size) {
    job.resolution = response.size; // Store raw size for now
  }

  if (job.status === 'failed' && response.error) {
    job.error = response.error.message || 'Video generation failed';
  }

  return job;
}

export async function getJob(apiKey: string, jobId: string): Promise<VideoJob | null> {
  // First check in-memory storage
  let job = jobs.get(jobId);

  // If not found in memory, try to fetch from OpenAI
  if (!job) {
    try {
      const openai = new OpenAI({ apiKey });
      const response = await openai.videos.retrieve(jobId);

      job = convertOpenAIResponseToJob(response);

      // Store in memory for future requests
      jobs.set(jobId, job);
    } catch (error: any) {
      console.error(`Failed to fetch video ${jobId} from OpenAI:`, error);
      return null;
    }
  }

  return job || null;
}

export async function getAllJobs(apiKey: string, jobIds: string[]): Promise<VideoJob[]> {
  const foundJobs: VideoJob[] = [];

  for (const id of jobIds) {
    // First check in-memory storage
    let job = jobs.get(id);

    // If not found in memory, try to fetch from OpenAI
    if (!job) {
      try {
        const openai = new OpenAI({ apiKey });
        const response = await openai.videos.retrieve(id);

        job = convertOpenAIResponseToJob(response);

        // Store in memory for future requests
        jobs.set(id, job);
      } catch (error: any) {
        console.error(`Failed to fetch video ${id} from OpenAI:`, error);
        // Skip this video if we can't fetch it
        continue;
      }
    }

    if (job) {
      foundJobs.push(job);
    }
  }

  return foundJobs;
}

export async function getVideoStream(apiKey: string, jobId: string): Promise<ReadableStream | null> {
  try {
    // First check if the video is completed
    const job = await getJob(apiKey, jobId);
    if (!job || job.status !== 'completed') {
      console.log(`Video ${jobId} not ready for download. Status: ${job?.status || 'not found'}`);
      return null;
    }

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
