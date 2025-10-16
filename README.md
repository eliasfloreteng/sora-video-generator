# Sora 2 Video Generator

A web application for generating, viewing, and downloading videos using OpenAI's Sora 2 API. Built with Bun, React, and TypeScript.

## Features

- **Stateless JWT Authentication**: Secure, token-based authentication using jose library - no server-side session storage
- **Dual Authentication**: Use a shared password for server-managed API key, or provide your own OpenAI API key
- **Client-side Storage**: All video IDs stored in browser localStorage - no server-side video tracking
- **Direct OpenAI Integration**: Batch endpoint fetches video status directly from OpenAI API without server caching
- **Video Generation**: Create videos with customizable prompts, duration (4-12 seconds), aspect ratio (portrait/landscape), and resolution (720p/1080p)
- **Real-time Status Polling**: Automatically tracks generation progress with 5-second polling intervals
- **Progress Indicators**: Visual progress bars showing generation completion percentage (0-100%)
- **Video Download**: Stream and download completed videos directly from the interface
- **Responsive UI**: Clean, modern interface built with Radix UI and Tailwind CSS

## Setup

### 1. Environment Configuration

Copy the example environment file and configure it:

```sh
cp .env.example .env
```

Edit `.env` and set your values:

```env
# Server configuration
PORT=3000

# OpenAI API Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Access password (users can use this password to access the server's API key)
ACCESS_PASSWORD=your_secure_password_here

# JWT secret for stateless authentication (change in production)
JWT_SECRET=your_jwt_secret_here
```

### 2. Install Dependencies

```sh
bun install
```

### 3. Run the Application

Development mode (with hot reloading):

```sh
bun dev
```

Production mode:

```sh
bun start
```

The application will be available at `http://localhost:3000`

## Usage

### Authentication

1. **Using Server Password**: Enter the password configured in `.env` to use the server's OpenAI API key
2. **Using Your Own API Key**: Switch to "API Key" tab and enter your own OpenAI API key (must start with `sk-`)

### Generating Videos

1. After authentication, you'll see the video generation form
2. Enter a descriptive prompt for your video
3. Select duration (4, 8, or 12 seconds)
4. Choose aspect ratio (Portrait 9:16 or Landscape 16:9)
5. Select resolution (720p or 1080p)
6. Click "Generate Video"

### Managing Videos

- Videos are automatically polled for status updates every 5 seconds
- Progress indicators show generation progress (0-100%)
- Once completed, a "Download" button appears
- Video IDs are stored in your browser's localStorage
- Remove videos from your list using the trash icon
- All video generation IDs persist across sessions

## Architecture

### Backend (`server/`)

- **jwt.ts**: Stateless JWT token creation and verification using jose
- **auth.ts**: Credential validation (no session storage)
- **video-service.ts**: OpenAI API integration - fetches video status directly from API
- **types.ts**: TypeScript interfaces
- **index.ts**: Main server with API routes

### Frontend (`src/`)

- **App.tsx**: Main application component
- **components/AuthForm.tsx**: Login interface
- **components/VideoGenerationForm.tsx**: Video creation form
- **components/VideoList.tsx**: Video status and download manager
- **hooks/useAuth.ts**: JWT-based authentication state management
- **hooks/useVideoStorage.ts**: localStorage integration for video IDs

### Key Architectural Changes

- **Stateless Server**: No in-memory storage of sessions or video jobs
- **JWT Tokens**: Authentication uses signed JWT tokens (7-day expiration)
- **Direct API Queries**: Video batch endpoint queries OpenAI API directly for each job ID
- **Client-side State**: All video tracking happens in browser localStorage
- **Scalability**: Server can be horizontally scaled without shared session state

## API Endpoints

All authenticated endpoints require `Authorization: Bearer <token>` header.

- `POST /api/auth` - Authenticate with password or API key, returns JWT token
- `POST /api/logout` - Logout (stateless, just returns success)
- `GET /api/session` - Validate JWT token
- `POST /api/videos` - Create video generation job, returns job ID
- `GET /api/videos/:jobId` - Get video job status (fetched from OpenAI API)
- `POST /api/videos/batch` - Get multiple video jobs (fetched from OpenAI API in parallel)
- `GET /api/videos/:jobId/download` - Download completed video from OpenAI

## Security Notes

- **Stateless Authentication**: JWT tokens signed with HS256 algorithm
- **No Server-side Storage**: No sessions or video jobs stored on server
- **Token Expiration**: JWT tokens expire after 7 days
- **Secure Secrets**: Change `JWT_SECRET` in production to a strong random value
- **Videos Not Stored**: Videos are never stored on server, fetched directly from OpenAI
- **API Keys Protected**: API keys are never exposed to the client, encoded in JWT payload
- **Horizontal Scaling**: Stateless design allows easy horizontal scaling

## Technologies

- **Bun**: Runtime and package manager
- **React 19**: UI framework
- **TypeScript**: Type safety
- **jose**: JWT creation and verification
- **OpenAI SDK**: API integration
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Styling
- **Lucide React**: Icons
