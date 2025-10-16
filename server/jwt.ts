import { SignJWT, jwtVerify } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-in-production';
const secret = new TextEncoder().encode(JWT_SECRET);

export interface JWTPayload {
  useServerKey: boolean;
  userApiKey?: string;
}

export async function createToken(payload: JWTPayload): Promise<string> {
  return await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d') // Token expires in 7 days
    .sign(secret);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as JWTPayload;
  } catch (error) {
    return null;
  }
}

export function getApiKey(payload: JWTPayload): string {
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
