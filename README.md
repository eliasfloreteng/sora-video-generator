# Sora 2 Video Generator

A web application for generating, viewing, and downloading videos using OpenAI's Sora 2 API. Built with Bun, React, and TypeScript.

## Features

- **Dual Authentication**: Use a shared password for server-managed API key, or provide your own OpenAI API key
- **Video Generation**: Create videos with customizable prompts, duration (4-12 seconds), aspect ratio (portrait/landscape), and resolution (720p/1080p)
- **Real-time Status Polling**: Automatically tracks generation progress with 5-second polling intervals
- **Progress Indicators**: Visual progress bars showing generation completion percentage (0-100%)
- **Persistent Video Access**: Video generation IDs stored in browser localStorage, retrievable even after server restarts via OpenAI API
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

# Temporary video storage directory
TEMP_VIDEO_DIR=./temp_videos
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
- Videos persist even after server restarts (fetched from OpenAI API)
- Remove videos from your list using the trash icon
- All video generation IDs persist across sessions

## Architecture

### Backend (`server/`)

- **auth.ts**: Session management and authentication logic
- **video-service.ts**: OpenAI API integration with polling mechanism
- **types.ts**: TypeScript interfaces
- **index.ts**: Main server with API routes

### Frontend (`src/`)

- **App.tsx**: Main application component
- **components/AuthForm.tsx**: Login interface
- **components/VideoGenerationForm.tsx**: Video creation form
- **components/VideoList.tsx**: Video status and download manager
- **hooks/useAuth.ts**: Authentication state management
- **hooks/useVideoStorage.ts**: localStorage integration

## API Endpoints

- `POST /api/auth` - Authenticate with password or API key
- `POST /api/logout` - End session
- `GET /api/session` - Validate current session
- `POST /api/videos` - Create video generation job
- `GET /api/videos/:jobId` - Get video job status
- `POST /api/videos/batch` - Get multiple video jobs
- `GET /api/videos/:jobId/download` - Download completed video

## Architecture Notes

### Video Persistence
- Video jobs are stored in-memory on the server for quick access
- If a job isn't found in memory (e.g., after server restart), it's automatically fetched from OpenAI's API
- This ensures users can always access their videos via stored IDs in localStorage
- Only video IDs are stored locally - actual video content is streamed from OpenAI

### Security
- **Stateless JWT authentication** - No server-side session storage required
- Cryptographically signed tokens (HS256 algorithm)
- 7-day token expiration with automatic validation
- Videos are not permanently stored on the server
- API keys are never exposed to the client
- Each user's API key is isolated to their token payload

## Technologies

- **Bun**: Runtime and package manager
- **React 19**: UI framework
- **TypeScript**: Type safety
- **OpenAI SDK**: API integration
- **jose**: JWT signing and verification
- **Radix UI**: Accessible component primitives
- **Tailwind CSS**: Styling
- **Lucide React**: Icons
