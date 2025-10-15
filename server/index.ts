import { serve } from 'bun';
import { validateAuth, createSession, getSession, deleteSession, getApiKey } from './auth';
import { createVideoGeneration, getJob, getAllJobs, getVideoStream } from './video-service';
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

          const sessionId = createSession(authResult.useServerKey, authResult.apiKey);

          return Response.json({
            sessionId,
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

    // Logout endpoint
    '/api/logout': {
      async POST(req) {
        const sessionId = req.headers.get('x-session-id');
        if (sessionId) {
          deleteSession(sessionId);
        }
        return Response.json({ success: true });
      },
    },

    // Session validation endpoint
    '/api/session': {
      async GET(req) {
        const sessionId = req.headers.get('x-session-id');
        if (!sessionId) {
          return Response.json({ valid: false }, { status: 401 });
        }

        const session = getSession(sessionId);
        if (!session) {
          return Response.json({ valid: false }, { status: 401 });
        }

        return Response.json({
          valid: true,
          useServerKey: session.useServerKey,
        });
      },
    },

    // Create video generation
    '/api/videos': {
      async POST(req) {
        const sessionId = req.headers.get('x-session-id');
        if (!sessionId) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const session = getSession(sessionId);
        if (!session) {
          return Response.json(
            { error: 'Invalid session' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(session);
          const body: VideoGenerationRequest = await req.json();

          if (!body.prompt) {
            return Response.json(
              { error: 'Prompt is required' },
              { status: 400 }
            );
          }

          const job = await createVideoGeneration(apiKey, body);

          return Response.json(job);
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
        const sessionId = req.headers.get('x-session-id');
        if (!sessionId) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const session = getSession(sessionId);
        if (!session) {
          return Response.json(
            { error: 'Invalid session' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(session);
          const jobId = req.params.jobId;
          const job = await getJob(apiKey, jobId);

          if (!job) {
            return Response.json(
              { error: 'Job not found' },
              { status: 404 }
            );
          }

          return Response.json(job);
        } catch (error: any) {
          console.error('Error fetching video:', error);
          return Response.json(
            { error: error.message },
            { status: 500 }
          );
        }
      },
    },

    // Get multiple video jobs
    '/api/videos/batch': {
      async POST(req) {
        const sessionId = req.headers.get('x-session-id');
        if (!sessionId) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const session = getSession(sessionId);
        if (!session) {
          return Response.json(
            { error: 'Invalid session' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(session);
          const { jobIds }: { jobIds: string[] } = await req.json();
          const jobs = await getAllJobs(apiKey, jobIds);
          return Response.json(jobs);
        } catch (error: any) {
          console.error('Error fetching batch videos:', error);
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
        const sessionId = req.headers.get('x-session-id');
        if (!sessionId) {
          return Response.json(
            { error: 'Unauthorized' },
            { status: 401 }
          );
        }

        const session = getSession(sessionId);
        if (!session) {
          return Response.json(
            { error: 'Invalid session' },
            { status: 401 }
          );
        }

        try {
          const apiKey = getApiKey(session);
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
  },

  development: process.env.NODE_ENV !== 'production' && {
    hmr: true,
    console: true,
  },
});

console.log(`🚀 Sora 2 Video Generator running at ${server.url}`);
console.log(`📁 Environment: ${process.env.NODE_ENV || 'development'}`);
