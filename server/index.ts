import { OpenAIClient } from "./utils/openai"
import {
  createSession,
  getSession,
  verifyPassword,
  getApiKey,
} from "./middleware/auth"

const PORT = process.env.PORT || 3000
const HOST = process.env.HOST || "localhost"

// Temporary video storage
const videoCache = new Map<string, ArrayBuffer>()

// Helper to get session from cookie
function getSessionFromCookie(req: Request): string | null {
  const cookie = req.headers.get("cookie")
  if (!cookie) return null

  const match = cookie.match(/session=([^;]+)/)
  return match ? match[1] : null
}

// Helper to create JSON response
function jsonResponse(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

// Helper to create error response
function errorResponse(message: string, status = 400) {
  return jsonResponse({ error: message }, status)
}

const server = Bun.serve({
  port: PORT,
  hostname: HOST,

  async fetch(req) {
    const url = new URL(req.url)
    const path = url.pathname

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    }

    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders })
    }

    // Serve static files
    if (path === "/" || path === "/index.html") {
      const file = Bun.file("./public/index.html")
      return new Response(file)
    }

    if (path === "/output.css") {
      const file = Bun.file("./public/output.css")
      return new Response(file, {
        headers: { "Content-Type": "text/css" },
      })
    }

    if (path === "/app.js") {
      const file = Bun.file("./public/app.js")
      return new Response(file, {
        headers: { "Content-Type": "application/javascript" },
      })
    }

    // API Routes
    if (path === "/api/auth/login") {
      if (req.method !== "POST") {
        return errorResponse("Method not allowed", 405)
      }

      try {
        const body: any = await req.json()
        const { password, useOwnKey, apiKey } = body

        if (useOwnKey) {
          if (!apiKey) {
            return errorResponse("API key required when using own key")
          }
          const sessionId = createSession(true, apiKey)
          return new Response(JSON.stringify({ success: true, sessionId }), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Set-Cookie": `session=${sessionId}; Path=/; HttpOnly; SameSite=Strict`,
            },
          })
        } else {
          if (!password) {
            return errorResponse("Password required")
          }
          if (!verifyPassword(password)) {
            return errorResponse("Invalid password", 401)
          }
          const sessionId = createSession(false)
          return new Response(JSON.stringify({ success: true, sessionId }), {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              "Set-Cookie": `session=${sessionId}; Path=/; HttpOnly; SameSite=Strict`,
            },
          })
        }
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    // Protected routes - require authentication
    const sessionId = getSessionFromCookie(req)
    if (!sessionId) {
      return errorResponse("Unauthorized", 401)
    }

    const session = getSession(sessionId)
    if (!session || !session.authenticated) {
      return errorResponse("Unauthorized", 401)
    }

    const apiKey = getApiKey(session)
    const openai = new OpenAIClient(apiKey)

    // Create video
    if (path === "/api/videos/create" && req.method === "POST") {
      try {
        const body: any = await req.json()
        const { prompt, model, size, seconds } = body

        if (!prompt || !model) {
          return errorResponse("Prompt and model are required")
        }

        const video = await openai.createVideo(prompt, model, size, seconds)
        return jsonResponse(video)
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    // Get video status
    if (path.startsWith("/api/videos/") && path.endsWith("/status")) {
      const videoId = path.split("/")[3]!
      try {
        const status = await openai.getVideoStatus(videoId)
        return jsonResponse(status)
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    // Download video
    if (path.startsWith("/api/videos/") && path.endsWith("/download")) {
      const videoId = path.split("/")[3]!
      try {
        // Check cache first
        let videoData = videoCache.get(videoId)

        if (!videoData) {
          // Download from OpenAI
          videoData = await openai.downloadVideo(videoId)
          // Cache it temporarily
          videoCache.set(videoId, videoData)

          // Auto-cleanup after 1 hour
          setTimeout(() => {
            videoCache.delete(videoId)
          }, 60 * 60 * 1000)
        }

        return new Response(videoData, {
          headers: {
            "Content-Type": "video/mp4",
            "Content-Disposition": `attachment; filename="video-${videoId}.mp4"`,
          },
        })
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    // Remix video
    if (path.startsWith("/api/videos/") && path.endsWith("/remix")) {
      if (req.method !== "POST") {
        return errorResponse("Method not allowed", 405)
      }

      const videoId = path.split("/")[3]!
      try {
        const body: any = await req.json()
        const { prompt } = body

        if (!prompt) {
          return errorResponse("Prompt is required")
        }

        const video = await openai.remixVideo(videoId, prompt)
        return jsonResponse(video)
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    // Delete video
    if (path.startsWith("/api/videos/") && req.method === "DELETE") {
      const videoId = path.split("/")[3]!
      try {
        await openai.deleteVideo(videoId)
        videoCache.delete(videoId)
        return jsonResponse({ success: true })
      } catch (error: any) {
        return errorResponse(error.message, 500)
      }
    }

    return errorResponse("Not found", 404)
  },

  error(error) {
    console.error("Server error:", error)
    return new Response("Internal Server Error", { status: 500 })
  },
})

console.log(`🚀 Server running at http://${HOST}:${PORT}`)
