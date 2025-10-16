import OpenAI from 'openai';
import type { VideoJob, VideoGenerationRequest } from './types';

export async function createVideoGeneration(
  apiKey: string,
  request: VideoGenerationRequest
): Promise<string> {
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

    // Return only the job ID - no server-side storage
    return response.id;
  } catch (error: any) {
    console.error('Error creating video generation:', error);
    throw new Error(`Failed to create video generation: ${error.message}`);
  }
}

// Fetch video status directly from OpenAI API
export async function getVideoStatus(apiKey: string, jobId: string): Promise<VideoJob | null> {
  const openai = new OpenAI({ apiKey });

  try {
    const response = await openai.videos.retrieve(jobId);

    // Map OpenAI response to our VideoJob format
    const job: VideoJob = {
      id: response.id,
      status: mapOpenAIStatus(response.status),
      prompt: '', // OpenAI doesn't return prompt in retrieve
      createdAt: Date.now(), // We don't have the original creation time
    };

    // Add progress if available
    if ('progress' in response && typeof response.progress === 'number') {
      job.progress = response.progress;
    }

    // Add error if failed
    if (response.status === 'failed') {
      job.error = response.error?.message || 'Video generation failed';
    }

    // Add video URL if completed
    if (response.status === 'completed') {
      job.videoUrl = jobId;
    }

    return job;
  } catch (error: any) {
    console.error('Error fetching video status:', error);
    return null;
  }
}

// Fetch multiple video statuses in parallel from OpenAI API
export async function getBatchVideoStatus(apiKey: string, jobIds: string[]): Promise<VideoJob[]> {
  const promises = jobIds.map(jobId => getVideoStatus(apiKey, jobId));
  const results = await Promise.all(promises);
  return results.filter((job): job is VideoJob => job !== null);
}

// Helper function to map OpenAI status to our status
function mapOpenAIStatus(status: string): 'pending' | 'processing' | 'completed' | 'failed' {
  switch (status) {
    case 'queued':
      return 'pending';
    case 'processing':
      return 'processing';
    case 'completed':
      return 'completed';
    case 'failed':
      return 'failed';
    default:
      return 'processing';
  }
}

export async function getVideoStream(apiKey: string, jobId: string): Promise<ReadableStream | null> {
  try {
    // Download the video content directly from OpenAI API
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

export async function getThumbnailStream(apiKey: string, jobId: string): Promise<ReadableStream | null> {
  try {
    // Download the thumbnail directly from OpenAI API
    const openai = new OpenAI({ apiKey });
    const response = await openai.videos.downloadContent(jobId, {
      variant: 'thumbnail',
    });

    // Convert the response to a ReadableStream
    const blob = await response.blob();
    return blob.stream();
  } catch (error) {
    console.error('Error fetching thumbnail:', error);
    return null;
  }
}
