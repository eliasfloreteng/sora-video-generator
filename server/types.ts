export interface VideoGenerationRequest {
  prompt: string
  model: "sora-2" | "sora-2-pro"
  size?: "1280x720" | "1920x1080"
  seconds?: "4" | "8" | "12"
  input_reference?: File
}

export interface VideoJob {
  id: string
  status: "queued" | "in_progress" | "completed" | "failed"
  progress?: number
  model: string
  prompt: string
  created_at: number
  error?: {
    message: string
  }
}

export interface StoredVideo {
  id: string
  prompt: string
  model: string
  timestamp: number
  status: string
}

export interface AuthSession {
  authenticated: boolean
  useOwnKey: boolean
  apiKey?: string
}
