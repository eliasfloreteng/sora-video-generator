# Stateless JWT Authentication

The application now uses **stateless JSON Web Token (JWT)** authentication instead of server-side sessions.

## Overview

### What Changed

**Before (Session-based)**:
- Server stored sessions in a `Map<string, SessionData>`
- Each request sent `x-session-id` header
- Server looked up session in memory
- Lost all sessions on server restart

**After (JWT-based)**:
- No server-side session storage
- Each request sends `Authorization: Bearer <token>` header
- Server cryptographically verifies token
- Works across server restarts

## Benefits

✅ **Stateless** - No session storage needed
✅ **Scalable** - Works with multiple server instances
✅ **Resilient** - Survives server restarts
✅ **Secure** - Cryptographically signed with HS256
✅ **Self-contained** - Token contains all needed info

## How It Works

### 1. Login Flow

```
User enters password/API key
      ↓
POST /api/auth
      ↓
Server validates credentials
      ↓
Server creates JWT token:
{
  useServerKey: true,
  userApiKey: undefined,
  iat: 1234567890,
  exp: 1234567890 + 7days
}
      ↓
Token signed with JWT_SECRET
      ↓
Token returned to client
      ↓
Client stores in localStorage as 'auth_token'
```

### 2. Authenticated Request Flow

```
User makes API request
      ↓
Client sends: Authorization: Bearer <token>
      ↓
Server extracts token from header
      ↓
Server verifies signature with JWT_SECRET
      ↓
If valid: decode payload & extract API key
      ↓
Use API key for OpenAI request
```

### 3. Logout Flow

```
User clicks logout
      ↓
Client deletes token from localStorage
      ↓
(Optional) POST /api/logout - no-op on server
      ↓
User logged out
```

## Token Structure

### Payload
```typescript
{
  useServerKey: boolean,    // True if using server's API key
  userApiKey?: string,      // User's API key if provided
  iat: number,              // Issued at (Unix timestamp)
  exp: number               // Expires at (Unix timestamp)
}
```

### Token Lifetime
- **Duration**: 7 days
- **Auto-renewal**: No (user must re-login after 7 days)
- **Revocation**: Not supported (tokens valid until expiry)

## Security

### JWT Secret

The JWT secret is used to sign and verify tokens. **It must be kept secret!**

**Generate a secure secret:**
```bash
openssl rand -base64 32
```

**Set in `.env`:**
```env
JWT_SECRET=bnkN5Zc297I0eRhBvD6Z+lwR/+PuY6fWsl1l+VbjKQQ=
```

### Algorithm

- **Signing Algorithm**: HS256 (HMAC with SHA-256)
- **Library**: [jose](https://github.com/panva/jose) (industry-standard)
- **Key Size**: Minimum 32 characters (256 bits)

### Best Practices

✅ **DO**:
- Use a cryptographically random secret (via `openssl rand`)
- Keep JWT_SECRET in environment variables only
- Use HTTPS in production
- Set appropriate token expiration (currently 7 days)

❌ **DON'T**:
- Commit JWT_SECRET to version control
- Use predictable secrets like "secret123"
- Store sensitive data in JWT payload (it's base64, not encrypted)
- Share tokens between users

## Implementation Details

### Backend Files

#### `server/auth.ts`
```typescript
// Create JWT token
export async function createToken(
  useServerKey: boolean,
  userApiKey?: string
): Promise<string>

// Verify JWT token
export async function verifyToken(
  token: string
): Promise<TokenPayload | null>

// Extract API key from token payload
export function getApiKey(
  payload: TokenPayload
): string
```

#### `server/auth-middleware.ts`
```typescript
// Middleware helper to authenticate requests
export async function authenticateRequest(
  req: Request
): Promise<{ payload: TokenPayload; apiKey: string } | { error: Response }>
```

#### `server/index.ts`
All API endpoints now use:
```typescript
const auth = await authenticateRequest(req);
if ('error' in auth) return auth.error;
// Use auth.apiKey for OpenAI requests
```

### Frontend Files

#### `src/hooks/useAuth.ts`
```typescript
// Changed from sessionId to token
interface AuthState {
  authenticated: boolean;
  token: string | null;  // Changed from sessionId
  useServerKey: boolean;
}

// Validates token on mount
async function validateToken(token: string)

// Stores token in localStorage as 'auth_token'
async function login(password?: string, apiKey?: string)

// Removes token from localStorage
async function logout()
```

#### API Requests
All authenticated requests now send:
```typescript
headers: {
  'Authorization': `Bearer ${token}`
}
```

## Migration Guide

### For Existing Users

If you have users with active sessions (old `sessionId` in localStorage):

1. They will be logged out automatically (token validation will fail)
2. They must re-login to get a new JWT token
3. Old `sessionId` keys in localStorage are ignored

### For Developers

**Update your `.env`:**
```bash
# Generate a new secret
openssl rand -base64 32

# Add to .env
JWT_SECRET=<generated_secret>
```

**Restart the server:**
```bash
bun dev
```

## Testing

### Test Token Generation
```bash
# Login and check localStorage
# Should see 'auth_token' instead of 'sessionId'
```

### Test Token Validation
```bash
# Refresh page after login
# Should stay logged in (token validated)
```

### Test Server Restart
```bash
# 1. Login
# 2. Restart server: Ctrl+C then bun dev
# 3. Refresh browser
# 4. Should still be logged in! ✨
```

### Test Token Expiry
```bash
# Wait 7 days or manually edit token in localStorage
# Should be logged out on next API call
```

## Troubleshooting

### "WARNING: JWT_SECRET not set or too short"
**Solution**: Add JWT_SECRET to `.env` with at least 32 characters
```bash
openssl rand -base64 32 >> .env
```

### "Unauthorized - Invalid token"
**Causes**:
- Token expired (7 days)
- JWT_SECRET changed on server
- Token corrupted in localStorage

**Solution**: Logout and login again

### "Unauthorized - No token provided"
**Causes**:
- Not logged in
- Token not in localStorage
- Authorization header not sent

**Solution**: Check browser localStorage for 'auth_token'

## API Reference

### POST /api/auth
**Request**:
```json
{
  "password": "server_password",  // Or
  "apiKey": "sk-..."
}
```

**Response**:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "useServerKey": true
}
```

### GET /api/session
**Headers**:
```
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

**Response**:
```json
{
  "valid": true,
  "useServerKey": true
}
```

### POST /api/logout
**Headers**:
```
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
```

**Response**:
```json
{
  "success": true
}
```

Note: Logout is a no-op on server (just removes token client-side)

## Future Enhancements

Consider implementing:

1. **Refresh Tokens**: Long-lived refresh tokens to get new access tokens
2. **Token Revocation**: Blacklist for revoked tokens (requires storage)
3. **Role-Based Access**: Add roles/permissions to JWT payload
4. **OAuth Integration**: Support OAuth providers (Google, GitHub, etc.)
5. **Rate Limiting**: Per-token rate limits
6. **Audit Logging**: Track token usage and API calls

## Resources

- [JWT.io](https://jwt.io/) - JWT debugger and introduction
- [jose library docs](https://github.com/panva/jose) - JWT library used
- [RFC 7519](https://tools.ietf.org/html/rfc7519) - JWT specification
- [OWASP JWT Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html)
