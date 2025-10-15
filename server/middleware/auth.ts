import type { AuthSession } from "../types"

const sessions = new Map<string, AuthSession>()

export function generateSessionId(): string {
  return crypto.randomUUID()
}

export function createSession(useOwnKey: boolean, apiKey?: string): string {
  const sessionId = generateSessionId()
  sessions.set(sessionId, {
    authenticated: true,
    useOwnKey,
    apiKey,
  })
  return sessionId
}

export function getSession(sessionId: string): AuthSession | undefined {
  return sessions.get(sessionId)
}

export function deleteSession(sessionId: string): void {
  sessions.delete(sessionId)
}

export function verifyPassword(password: string): boolean {
  const serverPassword = process.env.SERVER_PASSWORD
  if (!serverPassword) {
    throw new Error("SERVER_PASSWORD not configured")
  }
  return password === serverPassword
}

export function getApiKey(session: AuthSession): string {
  if (session.useOwnKey && session.apiKey) {
    return session.apiKey
  }

  const serverApiKey = process.env.OPENAI_API_KEY
  if (!serverApiKey) {
    throw new Error("OPENAI_API_KEY not configured")
  }

  return serverApiKey
}
