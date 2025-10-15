# Sora 2 Video Generator

A modern web application for generating, viewing, and downloading videos using OpenAI's Sora 2 video generation model.

## Features

- 🎬 **Video Generation**: Create videos from text prompts using Sora 2 or Sora 2 Pro
- 🔐 **Flexible Authentication**: Use server password or your own OpenAI API key
- 📊 **Real-time Progress**: Monitor video generation with live progress updates
- 💾 **Local Storage**: Video IDs stored in browser localStorage for easy access
- 🔄 **Video Remix**: Modify existing videos with new prompts
- ⬇️ **Easy Downloads**: Download completed videos directly to your device
- 🎨 **Modern UI**: Clean, responsive interface built with TailwindCSS

## Tech Stack

- **Runtime**: Bun (package manager, bundler, and HTTP server)
- **Backend**: TypeScript with Bun's native HTTP server
- **Frontend**: Vanilla JavaScript with TailwindCSS
- **API**: OpenAI Video API (Sora 2)

## Prerequisites

- [Bun](https://bun.sh) installed on your system
- OpenAI API key with access to Sora 2

## Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd videogen
```

2. Install dependencies:

```bash
bun install
```

3. Create a `.env` file from the example:

```bash
cp .env.example .env
```

4. Configure your environment variables in `.env`:

```env
OPENAI_API_KEY=sk-your-api-key-here
SERVER_PASSWORD=your-secure-password-here
PORT=3000
HOST=localhost
```

5. Build the CSS:

```bash
bun run css:build
```

## Usage

### Development Mode

Run the server with hot reloading:

```bash
bun run dev
```

The application will be available at `http://localhost:3000`

### Production Mode

1. Build the application:

```bash
bun run build
```

2. Start the production server:

```bash
bun run start
```

## Authentication

The application supports two authentication methods:

### 1. Server Password

- Use the password defined in `SERVER_PASSWORD` environment variable
- Allows access to the server-wide OpenAI API key
- Recommended for trusted users

### 2. Own API Key

- Users can provide their own OpenAI API key
- No password required
- API key is stored in session only (not persisted)

## Video Generation

1. **Enter a Prompt**: Describe the video you want to generate
2. **Select Model**:
   - `sora-2`: Faster generation, good quality
   - `sora-2-pro`: Slower generation, higher quality
3. **Choose Resolution**: 720p or 1080p
4. **Select Duration**: 5 or 10 seconds
5. **Click Generate**: Video generation starts immediately

## Video Management

- **Progress Tracking**: Real-time progress updates every 10 seconds
- **Video Library**: All generated videos stored in localStorage
- **Download**: Download completed videos as MP4 files
- **Remix**: Create variations of existing videos
- **Delete**: Remove videos from both OpenAI and local storage

## API Endpoints

### Authentication

- `POST /api/auth/login` - Authenticate with password or API key

### Video Operations

- `POST /api/videos/create` - Create a new video
- `GET /api/videos/:id/status` - Get video generation status
- `GET /api/videos/:id/download` - Download completed video
- `POST /api/videos/:id/remix` - Remix an existing video
- `DELETE /api/videos/:id` - Delete a video

## Architecture

### Backend

- **Bun HTTP Server**: Native Bun.serve() for high performance
- **Session Management**: In-memory session storage with cookies
- **Video Caching**: Temporary server-side caching for downloads
- **Polling**: Status updates via polling (no webhooks required)

### Frontend

- **localStorage**: Persistent video ID storage
- **Polling**: Automatic status updates for in-progress videos
- **Responsive Design**: Mobile-friendly interface

## Security Considerations

- Passwords are compared directly (consider hashing for production)
- Sessions stored in-memory (cleared on server restart)
- API keys never exposed to client
- CORS enabled for development
- HttpOnly cookies for session management

## File Structure

```
videogen/
├── server/
│   ├── index.ts              # Main server file
│   ├── types.ts              # TypeScript interfaces
│   ├── middleware/
│   │   └── auth.ts           # Authentication logic
│   └── utils/
│       └── openai.ts         # OpenAI API client
├── public/
│   ├── index.html            # Main HTML file
│   ├── app.js                # Frontend JavaScript
│   ├── input.css             # Tailwind input
│   └── output.css            # Compiled CSS
├── .env.example              # Environment template
├── package.json              # Dependencies
├── tailwind.config.js        # Tailwind configuration
├── tsconfig.json             # TypeScript configuration
└── README.md                 # This file
```

## Troubleshooting

### CSS not loading

Run `bun run css:build` to compile Tailwind CSS

### Authentication fails

- Check `SERVER_PASSWORD` in `.env`
- Verify OpenAI API key is valid
- Ensure `.env` file is in project root

### Videos not generating

- Verify OpenAI API key has Sora 2 access
- Check API rate limits
- Review server logs for errors

## Development

### Hot Reloading

The development server uses Bun's `--hot` flag for automatic reloading on file changes.

### TypeScript

All server code is written in TypeScript with full type safety.

### Styling

TailwindCSS v4 with custom theme colors and utility classes.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

For issues and questions, please open an issue on GitHub.
