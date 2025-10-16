import type { AuthRequest } from './types';

const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD || '';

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
