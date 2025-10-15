import type { AuthRequest, SessionData } from './types';

const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD || '';

// Simple session store (in production, use Redis or similar)
const sessions = new Map<string, SessionData>();

export function generateSessionId(): string {
  return crypto.randomUUID();
}

export function validateAuth(auth: AuthRequest): { valid: boolean; useServerKey: boolean; apiKey?: string } {
  // Check if password matches - allows using server API key
  if (auth.password && auth.password === ACCESS_PASSWORD) {
    return { valid: true, useServerKey: true };
  }

  // Check if user provided their own API key
  if (auth.apiKey && auth.apiKey.startsWith('sk-')) {
    return { valid: true, useServerKey: false, apiKey: auth.apiKey };
  }

  return { valid: false, useServerKey: false };
}

export function createSession(useServerKey: boolean, userApiKey?: string): string {
  const sessionId = generateSessionId();
  sessions.set(sessionId, {
    authenticated: true,
    useServerKey,
    userApiKey,
  });
  return sessionId;
}

export function getSession(sessionId: string): SessionData | null {
  return sessions.get(sessionId) || null;
}

export function deleteSession(sessionId: string): void {
  sessions.delete(sessionId);
}

export function getApiKey(session: SessionData): string {
  if (session.useServerKey) {
    const serverKey = process.env.OPENAI_API_KEY;
    if (!serverKey) {
      throw new Error('Server API key not configured');
    }
    return serverKey;
  }

  if (!session.userApiKey) {
    throw new Error('No API key available');
  }

  return session.userApiKey;
}
