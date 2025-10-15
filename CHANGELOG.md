# Changelog

## [2.0.0] - Stateless JWT Authentication

### Breaking Changes

⚠️ **Session-based authentication replaced with JWT tokens**

- Users will be logged out and must re-authenticate
- `sessionId` in localStorage replaced with `auth_token`
- API requests now use `Authorization: Bearer <token>` instead of `x-session-id` header

### Added

✨ **Stateless Authentication**
- JWT-based authentication using `jose` library
- Cryptographically signed tokens (HS256 algorithm)
- 7-day token expiration
- No server-side session storage
- Survives server restarts

📝 **New Documentation**
- [JWT_AUTH.md](JWT_AUTH.md) - Complete JWT implementation guide
- [PERSISTENCE.md](PERSISTENCE.md) - Video persistence architecture
- [FIXES.md](FIXES.md) - Bug fix documentation

### Changed

🔄 **Backend (`server/`)**
- `server/auth.ts` - Replaced session functions with JWT functions (`createToken`, `verifyToken`)
- `server/auth-middleware.ts` - New middleware helper for JWT authentication
- `server/index.ts` - All endpoints now use JWT bearer tokens
- `server/types.ts` - Added `TokenPayload` interface

🔄 **Frontend (`src/`)**
- `src/hooks/useAuth.ts` - Changed from `sessionId` to `token`
- `src/components/VideoGenerationForm.tsx` - Uses `Authorization` header with bearer token
- `src/components/VideoList.tsx` - Uses `Authorization` header with bearer token
- `src/App.tsx` - Passes `token` instead of `sessionId` to components

### Configuration

📋 **New Environment Variable**
```env
JWT_SECRET=<generated_secret>
```

Generate with:
```bash
openssl rand -base64 32
```

### Security Improvements

🔒 **Enhanced Security**
- No session storage vulnerability
- Cryptographic signature verification
- Self-contained tokens (no server lookups)
- Stateless scalability

### Migration Guide

**For Users:**
1. Existing sessions will be invalidated
2. Re-login required after upgrade
3. Tokens stored as `auth_token` in localStorage

**For Developers:**
1. Add `JWT_SECRET` to `.env`
2. Restart server
3. Clear browser localStorage (optional, will auto-clear on first request)

## [1.0.0] - Initial Release

### Features

- Dual authentication (password or API key)
- Video generation with Sora 2
- Real-time progress tracking
- Video download functionality
- localStorage persistence
- Responsive UI with Radix UI + Tailwind CSS
