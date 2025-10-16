import { serve } from 'bun';
import { validateAuth } from './auth';
import { createVideoGeneration, getVideoStatus, getBatchVideoStatus, getVideoStream, getThumbnailStream } from './video-service';
import { createToken, verifyToken, getApiKey } from './jwt';
import type { VideoGenerationRequest, AuthRequest } from './types';

// Import the frontend build
import index from '../src/index.html';

const PORT = process.env.PORT || 3000;

const server = serve({
  port: PORT,
  routes: {
    // Serve the frontend for all unmatched routes
    '/*': index,

    // Authentication endpoint
    '/api/auth': {
      async POST(req) {
        try {
          const body: AuthRequest = await req.json();
          const authResult = validateAuth(body);

          if (!authResult.valid) {
            return Response.json(
              { error: 'Invalid credentials' },
              { status: 401 }
            );
          }

          const token = await createToken({
            useServerKey: authResult.useServerKey,
            userApiKey: authResult.apiKey,
          });

          return Response.json({
            token,
            useServerKey: authResult.useServerKey,
          });
        } catch (error: any) {
          return Response.json(
            { error: error.message },
            { status: 400 }
          );
        }
      },
    },

    // Logout endpoint (now stateless, just returns success)
    '/api/logout': {
      async POST() {
        return Response.json({ success: true });
      },
    },

    // Token validation endpoint
    '/api/session': {
      async GET(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json({ valid: false }, { status: 401 });
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json({ valid: false }, { status: 401 });
        }

        return Response.json({
          valid: true,
          useServerKey: payload.useServerKey,
        });
      },
    },

    // Create video generation
    '/api/videos': {
      async POST(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json(
            { error: 'Invalid token' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(payload);
          const body: VideoGenerationRequest = await req.json();

          if (!body.prompt) {
            return Response.json(
              { error: 'Prompt is required' },
              { status: 400 }
            );
          }

          const jobId = await createVideoGeneration(apiKey, body);

          return Response.json({ id: jobId });
        } catch (error: any) {
          console.error('Error creating video:', error);
          return Response.json(
            { error: error.message },
            { status: 500 }
          );
        }
      },
    },

    // Get video job status
    '/api/videos/:jobId': {
      async GET(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json(
            { error: 'Invalid token' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(payload);
          const jobId = req.params.jobId;
          const job = await getVideoStatus(apiKey, jobId);

          if (!job) {
            return Response.json(
              { error: 'Job not found' },
              { status: 404 }
            );
          }

          return Response.json(job);
        } catch (error: any) {
          return Response.json(
            { error: error.message },
            { status: 500 }
          );
        }
      },
    },

    // Get multiple video jobs (fetch directly from OpenAI)
    '/api/videos/batch': {
      async POST(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json(
            { error: 'Invalid token' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(payload);
          const { jobIds }: { jobIds: string[] } = await req.json();
          const jobs = await getBatchVideoStatus(apiKey, jobIds);
          return Response.json(jobs);
        } catch (error: any) {
          return Response.json(
            { error: error.message },
            { status: 400 }
          );
        }
      },
    },

    // Download/stream video
    '/api/videos/:jobId/download': {
      async GET(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json(
            { error: 'Invalid token' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(payload);
          const jobId = req.params.jobId;
          const stream = await getVideoStream(apiKey, jobId);

          if (!stream) {
            return Response.json(
              { error: 'Video not available' },
              { status: 404 }
            );
          }

          return new Response(stream, {
            headers: {
              'Content-Type': 'video/mp4',
              'Content-Disposition': `attachment; filename="video-${jobId}.mp4"`,
            },
          });
        } catch (error: any) {
          console.error('Error downloading video:', error);
          return Response.json(
            { error: error.message },
            { status: 500 }
          );
        }
      },
    },

    // Get video thumbnail
    '/api/videos/:jobId/thumbnail': {
      async GET(req) {
        const authHeader = req.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const token = authHeader.substring(7);
        const payload = await verifyToken(token);
        if (!payload) {
          return Response.json(
            { error: 'Invalid token' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(payload);
          const jobId = req.params.jobId;
          const stream = await getThumbnailStream(apiKey, jobId);

          if (!stream) {
            return Response.json(
              { error: 'Thumbnail not available' },
              { status: 404 }
            );
          }

          return new Response(stream, {
            headers: {
              'Content-Type': 'image/webp',
              'Cache-Control': 'public, max-age=31536000',
            },
          });
        } catch (error: any) {
          console.error('Error fetching thumbnail:', error);
          return Response.json(
            { error: error.message },
            { status: 500 }
          );
        }
      },
    },
  },

  development: process.env.NODE_ENV !== 'production' && {
    hmr: true,
    console: true,
  },
});

console.log(`🚀 Sora 2 Video Generator running at ${server.url}`);
console.log(`📁 Environment: ${process.env.NODE_ENV || 'development'}`);
