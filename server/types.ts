export interface VideoGenerationRequest {
  prompt: string;
  duration?: number;
  resolution?: string;
}

export interface VideoJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  prompt: string;
  duration?: number;
  resolution?: string;
  videoUrl?: string;
  error?: string;
  progress?: number;
  createdAt: number;
}

export interface AuthRequest {
  password?: string;
  apiKey?: string;
}

export interface SessionData {
  authenticated: boolean;
  useServerKey: boolean;
  userApiKey?: string;
}
