import { serve } from "bun";
import path from "path";
import { fileURLToPath } from "url";
import OpenAI from "openai";
import { APIError } from "openai/error";
import type { VideoDownloadContentParams } from "openai/resources/videos";

import indexHtml from "./index.html";
import { buildSessionCookie, clearSessionCookie, createSession, deleteSession, getSessionFromRequest } from "../server/auth";
import { env, isProduction } from "../server/env";
import { badRequest, jsonResponse, serverError, unauthorized } from "../server/utils/http";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcDir = __dirname;
const publicDir = path.join(__dirname, "../public");

const SERVER_CLIENT = env.serverApiKey ? new OpenAI({ apiKey: env.serverApiKey }) : null;

type RouteRequest = Request & {
  params?: Record<string, string>;
};

function getRouteParam(request: RouteRequest, key: string): string | undefined {
  return request.params?.[key];
}

async function tryServeStaticAsset(pathname: string): Promise<Response | null> {
  if (!pathname.startsWith("/")) {
    return null;
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.some(segment => segment === "..")) {
    return null;
  }
  if (segments.length === 0) {
    return null;
  }

  const relativePath = segments.join("/");
  const candidatePaths = [
    path.join(publicDir, relativePath),
    path.join(srcDir, relativePath),
  ];

  for (const candidate of candidatePaths) {
    const file = Bun.file(candidate);
    if (await file.exists()) {
      const mimeType = file.type || "application/octet-stream";
      return new Response(file, {
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }
  }

  return null;
}

async function handleSessionStatus(request: Request): Promise<Response> {
  const session = getSessionFromRequest(request);
  return jsonResponse({
    authenticated: Boolean(session?.allowServerKey),
  });
}

async function handleSessionLogin(request: Request): Promise<Response> {
  const { password } = await request.json().catch(() => ({}));
  if (typeof password !== "string" || password.length === 0) {
    return badRequest("Password is required.");
  }
  if (!env.appPassword) {
    return serverError("Server password is not configured.");
  }
  if (password !== env.appPassword) {
    return unauthorized("Invalid password.");
  }
  if (!env.serverApiKey || !SERVER_CLIENT) {
    return serverError("Server API key is not configured.");
  }
  const newSession = createSession(true);
  return jsonResponse(
    {
      authenticated: true,
    },
    {
      headers: {
        "Set-Cookie": buildSessionCookie(newSession, isProduction),
      },
    },
  );
}

async function handleSessionLogout(request: Request): Promise<Response> {
  const session = getSessionFromRequest(request);
  if (session) {
    deleteSession(session.id);
  }
  const headers = new Headers({
    "Set-Cookie": clearSessionCookie(isProduction),
  });
  return new Response(null, {
    status: 204,
    headers,
  });
}

function resolveOpenAIClient(request: Request, session: ReturnType<typeof getSessionFromRequest>): { client: OpenAI } | Response {
  const personalKey = request.headers.get("x-openai-key")?.trim();
  if (personalKey) {
    return { client: new OpenAI({ apiKey: personalKey }) };
  }

  if (session?.allowServerKey) {
    if (!SERVER_CLIENT) {
      return serverError("Server API key is not configured.");
    }
    return { client: SERVER_CLIENT };
  }

  return unauthorized("Provide the application password or supply a personal OpenAI API key via the `x-openai-key` header.");
}

async function handleCreateVideo(request: Request, session: ReturnType<typeof getSessionFromRequest>): Promise<Response> {
  const result = resolveOpenAIClient(request, session);
  if (result instanceof Response) {
    return result;
  }

  const payload = await request.json().catch(() => null);
  if (!payload || typeof payload.prompt !== "string" || payload.prompt.trim().length === 0) {
    return badRequest("Prompt is required.");
  }

  try {
    const video = await result.client.videos.create({
      prompt: payload.prompt,
      seconds: payload.seconds,
      size: payload.size,
      model: payload.model,
    });
    return jsonResponse({ video });
  } catch (error) {
    console.error("Video creation failed:", error);
    if (error instanceof APIError) {
      return jsonResponse(
        {
          error: error.message,
          type: error.type,
        },
        { status: error.status ?? 500 },
      );
    }
    return serverError("Unexpected error while creating the video.");
  }
}

async function handleRetrieveVideo(request: Request, session: ReturnType<typeof getSessionFromRequest>, videoId: string): Promise<Response> {
  const result = resolveOpenAIClient(request, session);
  if (result instanceof Response) {
    return result;
  }

  try {
    const video = await result.client.videos.retrieve(videoId);
    return jsonResponse({ video });
  } catch (error) {
    console.error("Video retrieval failed:", error);
    if (error instanceof APIError) {
      return jsonResponse(
        {
          error: error.message,
          type: error.type,
        },
        { status: error.status ?? 500 },
      );
    }
    return serverError("Unexpected error while retrieving the video.");
  }
}

async function handleDownloadVideo(
  request: Request,
  session: ReturnType<typeof getSessionFromRequest>,
  videoId: string,
  searchParams: URLSearchParams,
): Promise<Response> {
  const result = resolveOpenAIClient(request, session);
  if (result instanceof Response) {
    return result;
  }

  const variantParam = searchParams.get("variant") ?? "video";
  const variant = ["video", "thumbnail", "spritesheet"].includes(variantParam)
    ? (variantParam as VideoDownloadContentParams["variant"])
    : "video";

  try {
    const response = await result.client.videos.downloadContent(videoId, { variant });
    const contentType = response.headers.get("content-type") ?? "application/octet-stream";
    const disposition = variant === "video" ? `attachment; filename="${videoId}.mp4"` : undefined;

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=0, must-revalidate",
        ...(disposition ? { "Content-Disposition": disposition } : {}),
      },
    });
  } catch (error) {
    console.error("Video download failed:", error);
    if (error instanceof APIError) {
      return jsonResponse(
        {
          error: error.message,
          type: error.type,
        },
        { status: error.status ?? 500 },
      );
    }
    return serverError("Unexpected error while downloading the video.");
  }
}

async function handleAppRequest(request: Request): Promise<Response> {
  if (request.method.toUpperCase() !== "GET") {
    return new Response(null, { status: 404 });
  }

  const url = new URL(request.url);
  const assetResponse = await tryServeStaticAsset(url.pathname);
  if (assetResponse) {
    return assetResponse;
  }

  return new Response(indexHtml, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const server = serve({
  port: env.port,
  development: env.nodeEnv !== "production" && {
    hmr: true,
    console: true,
  },
  routes: {
    "/api/session": {
      async GET(request) {
        return handleSessionStatus(request);
      },
      async POST(request) {
        return handleSessionLogin(request);
      },
      async DELETE(request) {
        return handleSessionLogout(request);
      },
    },
    "/api/videos": {
      async POST(request) {
        const session = getSessionFromRequest(request);
        return handleCreateVideo(request, session);
      },
    },
    "/api/videos/:videoId": {
      async GET(request) {
        const routeRequest = request as RouteRequest;
        const videoId = getRouteParam(routeRequest, "videoId");
        if (!videoId) {
          return badRequest("Video ID is required.");
        }
        const session = getSessionFromRequest(request);
        return handleRetrieveVideo(request, session, videoId);
      },
    },
    "/api/videos/:videoId/download": {
      async GET(request) {
        const routeRequest = request as RouteRequest;
        const videoId = getRouteParam(routeRequest, "videoId");
        if (!videoId) {
          return badRequest("Video ID is required.");
        }
        const session = getSessionFromRequest(request);
        const url = new URL(request.url);
        return handleDownloadVideo(request, session, videoId, url.searchParams);
      },
    },
    "/*": handleAppRequest,
  },
});

console.log(`📽️  videogen server listening on ${server.url}`);
