// Video Library Management
class VideoLibrary {
  constructor() {
    this.videos = this.loadVideos()
    this.activePolls = new Map()
  }

  loadVideos() {
    const stored = localStorage.getItem("soraVideos")
    return stored ? JSON.parse(stored) : []
  }

  saveVideos() {
    localStorage.setItem("soraVideos", JSON.stringify(this.videos))
  }

  addVideo(video) {
    this.videos.unshift(video)
    this.saveVideos()
  }

  updateVideo(id, updates) {
    const index = this.videos.findIndex((v) => v.id === id)
    if (index !== -1) {
      this.videos[index] = { ...this.videos[index], ...updates }
      this.saveVideos()
    }
  }

  getVideo(id) {
    return this.videos.find((v) => v.id === id)
  }

  removeVideo(id) {
    this.videos = this.videos.filter((v) => v.id !== id)
    this.saveVideos()
  }
}

const library = new VideoLibrary()

// Authentication
document.addEventListener("DOMContentLoaded", () => {
  const authModal = document.getElementById("authModal")
  const mainApp = document.getElementById("mainApp")
  const loginBtn = document.getElementById("loginBtn")
  const authError = document.getElementById("authError")
  const passwordField = document.getElementById("passwordField")
  const apiKeyField = document.getElementById("apiKeyField")

  // Toggle auth fields
  document.querySelectorAll('input[name="authType"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      if (e.target.value === "password") {
        passwordField.classList.remove("hidden")
        apiKeyField.classList.add("hidden")
      } else {
        passwordField.classList.add("hidden")
        apiKeyField.classList.remove("hidden")
      }
    })
  })

  // Login handler
  loginBtn.addEventListener("click", async () => {
    const authType = document.querySelector(
      'input[name="authType"]:checked'
    ).value
    const password = document.getElementById("password").value
    const apiKey = document.getElementById("apiKey").value

    authError.classList.add("hidden")
    loginBtn.disabled = true
    loginBtn.textContent = "Authenticating..."

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          useOwnKey: authType === "ownKey",
          password: authType === "password" ? password : undefined,
          apiKey: authType === "ownKey" ? apiKey : undefined,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        authModal.classList.add("hidden")
        mainApp.classList.remove("hidden")
        initializeApp()
      } else {
        authError.textContent = data.error || "Authentication failed"
        authError.classList.remove("hidden")
      }
    } catch (error) {
      authError.textContent = "Network error. Please try again."
      authError.classList.remove("hidden")
    } finally {
      loginBtn.disabled = false
      loginBtn.textContent = "Continue"
    }
  })
})

// Initialize app after authentication
function initializeApp() {
  renderVideoLibrary()
  setupGenerationForm()
  checkIncompleteVideos()
}

// Setup video generation form
function setupGenerationForm() {
  const generateBtn = document.getElementById("generateBtn")
  const promptInput = document.getElementById("prompt")
  const modelSelect = document.getElementById("model")
  const sizeSelect = document.getElementById("size")
  const secondsSelect = document.getElementById("seconds")

  generateBtn.addEventListener("click", async () => {
    const prompt = promptInput.value.trim()
    if (!prompt) {
      alert("Please enter a prompt")
      return
    }

    generateBtn.disabled = true
    generateBtn.textContent = "Generating..."

    try {
      const response = await fetch("/api/videos/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          model: modelSelect.value,
          size: sizeSelect.value,
          seconds: secondsSelect.value,
        }),
      })

      const video = await response.json()

      if (response.ok) {
        library.addVideo({
          id: video.id,
          prompt,
          model: video.model,
          timestamp: Date.now(),
          status: video.status,
        })

        promptInput.value = ""
        renderVideoLibrary()
        startPolling(video.id)
      } else {
        alert(video.error || "Failed to create video")
      }
    } catch (error) {
      alert("Network error. Please try again.")
    } finally {
      generateBtn.disabled = false
      generateBtn.textContent = "Generate Video"
    }
  })
}

// Poll video status
function startPolling(videoId) {
  if (library.activePolls.has(videoId)) return

  const pollInterval = setInterval(async () => {
    try {
      const response = await fetch(`/api/videos/${videoId}/status`)
      const video = await response.json()

      if (response.ok) {
        library.updateVideo(videoId, {
          status: video.status,
          progress: video.progress,
        })

        renderVideoLibrary()

        if (video.status === "completed" || video.status === "failed") {
          clearInterval(pollInterval)
          library.activePolls.delete(videoId)
        }
      }
    } catch (error) {
      console.error("Polling error:", error)
    }
  }, 10000) // Poll every 10 seconds

  library.activePolls.set(videoId, pollInterval)
}

// Check for incomplete videos on load
function checkIncompleteVideos() {
  library.videos.forEach((video) => {
    if (video.status === "queued" || video.status === "in_progress") {
      startPolling(video.id)
    }
  })
}

// Render video library
function renderVideoLibrary() {
  const container = document.getElementById("videoLibrary")

  if (library.videos.length === 0) {
    container.innerHTML =
      '<p class="text-gray-500 col-span-full text-center py-8">No videos yet. Generate your first video above!</p>'
    return
  }

  container.innerHTML = library.videos
    .map(
      (video) => `
    <div class="card">
      <div class="mb-3">
        <span class="inline-block px-2 py-1 text-xs font-semibold rounded ${getStatusColor(
          video.status
        )}">
          ${video.status.toUpperCase()}
        </span>
        <span class="text-xs text-gray-500 ml-2">${video.model}</span>
      </div>
      
      <p class="text-sm text-gray-700 mb-3 line-clamp-2">${video.prompt}</p>
      
      ${
        video.status === "in_progress"
          ? `
        <div class="mb-3">
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div class="bg-primary h-2 rounded-full transition-all duration-300" style="width: ${
              video.progress || 0
            }%"></div>
          </div>
          <p class="text-xs text-gray-500 mt-1">${
            video.progress || 0
          }% complete</p>
        </div>
      `
          : ""
      }
      
      <div class="flex gap-2 mt-4">
        ${
          video.status === "completed"
            ? `
          <button onclick="downloadVideo('${video.id}')" class="btn-primary text-sm flex-1">
            Download
          </button>
          <button onclick="showRemixModal('${video.id}')" class="btn-secondary text-sm flex-1">
            Remix
          </button>
        `
            : ""
        }
        <button onclick="deleteVideo('${
          video.id
        }')" class="btn-secondary text-sm ${
        video.status === "completed" ? "" : "flex-1"
      }">
          Delete
        </button>
      </div>
    </div>
  `
    )
    .join("")
}

// Get status color
function getStatusColor(status) {
  switch (status) {
    case "completed":
      return "bg-green-100 text-green-800"
    case "in_progress":
      return "bg-blue-100 text-blue-800"
    case "queued":
      return "bg-yellow-100 text-yellow-800"
    case "failed":
      return "bg-red-100 text-red-800"
    default:
      return "bg-gray-100 text-gray-800"
  }
}

// Download video
async function downloadVideo(videoId) {
  try {
    const response = await fetch(`/api/videos/${videoId}/download`)
    if (response.ok) {
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `video-${videoId}.mp4`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } else {
      alert("Failed to download video")
    }
  } catch (error) {
    alert("Network error. Please try again.")
  }
}

// Show remix modal
function showRemixModal(videoId) {
  const video = library.getVideo(videoId)
  const newPrompt = prompt("Enter remix prompt:", video.prompt)

  if (newPrompt && newPrompt.trim()) {
    remixVideo(videoId, newPrompt.trim())
  }
}

// Remix video
async function remixVideo(videoId, prompt) {
  try {
    const response = await fetch(`/api/videos/${videoId}/remix`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    })

    const video = await response.json()

    if (response.ok) {
      library.addVideo({
        id: video.id,
        prompt,
        model: video.model,
        timestamp: Date.now(),
        status: video.status,
      })

      renderVideoLibrary()
      startPolling(video.id)
    } else {
      alert(video.error || "Failed to remix video")
    }
  } catch (error) {
    alert("Network error. Please try again.")
  }
}

// Delete video
async function deleteVideo(videoId) {
  if (!confirm("Are you sure you want to delete this video?")) {
    return
  }

  try {
    const response = await fetch(`/api/videos/${videoId}`, {
      method: "DELETE",
    })

    if (response.ok) {
      library.removeVideo(videoId)
      renderVideoLibrary()

      // Stop polling if active
      if (library.activePolls.has(videoId)) {
        clearInterval(library.activePolls.get(videoId))
        library.activePolls.delete(videoId)
      }
    } else {
      alert("Failed to delete video")
    }
  } catch (error) {
    alert("Network error. Please try again.")
  }
}
