import { randomUUID } from "crypto";

const SESSION_COOKIE_NAME = "vg_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface SessionRecord {
  id: string;
  createdAt: number;
  allowServerKey: boolean;
}

const sessionStore = new Map<string, SessionRecord>();

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  return Object.fromEntries(
    cookieHeader.split(";").map(part => {
      const [name, ...rest] = part.trim().split("=");
      return [name, decodeURIComponent(rest.join("="))];
    }),
  );
}

export function getSessionFromRequest(request: Request): SessionRecord | null {
  const cookies = parseCookies(request.headers.get("cookie"));
  const sessionId = cookies[SESSION_COOKIE_NAME];
  if (!sessionId) {
    return null;
  }
  const record = sessionStore.get(sessionId);
  if (!record) {
    return null;
  }
  if (Date.now() - record.createdAt > SESSION_TTL_MS) {
    sessionStore.delete(sessionId);
    return null;
  }
  return record;
}

export function createSession(allowServerKey: boolean): SessionRecord {
  const id = randomUUID();
  const record: SessionRecord = {
    id,
    allowServerKey,
    createdAt: Date.now(),
  };
  sessionStore.set(id, record);
  return record;
}

export function deleteSession(sessionId: string | null | undefined): void {
  if (!sessionId) {
    return;
  }
  sessionStore.delete(sessionId);
}

export function buildSessionCookie(session: SessionRecord, isProduction: boolean): string {
  const directives = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(session.id)}`,
    "HttpOnly",
    "Path=/",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    "SameSite=Lax",
  ];

  if (isProduction) {
    directives.push("Secure");
  }

  return directives.join("; ");
}

export function clearSessionCookie(isProduction: boolean): string {
  const directives = [
    `${SESSION_COOKIE_NAME}=`,
    "HttpOnly",
    "Path=/",
    "Max-Age=0",
    "SameSite=Lax",
  ];

  if (isProduction) {
    directives.push("Secure");
  }

  return directives.join("; ");
}

export function getSessionIdFromRequest(request: Request): string | null {
  const cookies = parseCookies(request.headers.get("cookie"));
  return cookies[SESSION_COOKIE_NAME] ?? null;
}
