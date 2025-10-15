import { verifyToken, getApiKey } from './auth';
import type { TokenPayload } from './types';

export async function authenticateRequest(req: Request): Promise<{ payload: TokenPayload; apiKey: string } | { error: Response }> {
  const authHeader = req.headers.get('authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      error: Response.json(
        { error: 'Unauthorized - No token provided' },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.substring(7);
  const payload = await verifyToken(token);

  if (!payload) {
    return {
      error: Response.json(
        { error: 'Unauthorized - Invalid token' },
        { status: 401 }
      ),
    };
  }

  try {
    const apiKey = getApiKey(payload);
    return { payload, apiKey };
  } catch (error: any) {
    return {
      error: Response.json(
        { error: error.message },
        { status: 500 }
      ),
    };
  }
}
