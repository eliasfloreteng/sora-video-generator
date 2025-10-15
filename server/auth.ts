import { SignJWT, jwtVerify } from 'jose';
import type { AuthRequest, TokenPayload } from './types';

const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD || '';
const JWT_SECRET = process.env.JWT_SECRET || '';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('⚠️  WARNING: JWT_SECRET not set or too short! Generate with: openssl rand -base64 32');
}

// Convert secret to Uint8Array for jose library
const getSecretKey = () => new TextEncoder().encode(JWT_SECRET);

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

export async function createToken(useServerKey: boolean, userApiKey?: string): Promise<string> {
  const payload: TokenPayload = {
    useServerKey,
    userApiKey: useServerKey ? undefined : userApiKey,
    iat: Math.floor(Date.now() / 1000),
  };

  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d') // Token expires in 7 days
    .sign(getSecretKey());

  return token;
}

export async function verifyToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload as TokenPayload;
  } catch (error) {
    console.error('Token verification failed:', error);
    return null;
  }
}

export function getApiKey(payload: TokenPayload): string {
  if (payload.useServerKey) {
    const serverKey = process.env.OPENAI_API_KEY;
    if (!serverKey) {
      throw new Error('Server API key not configured');
    }
    return serverKey;
  }

  if (!payload.userApiKey) {
    throw new Error('No API key available');
  }

  return payload.userApiKey;
}
