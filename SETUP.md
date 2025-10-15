# Quick Setup Guide

## Prerequisites

- Bun installed ([https://bun.sh](https://bun.sh))
- OpenAI API key with Sora 2 access (or users can provide their own)

## Quick Start

1. **Configure Environment**

```sh
# Copy the example file
cp .env.example .env

# Edit .env and set:
# - OPENAI_API_KEY: Your OpenAI API key
# - ACCESS_PASSWORD: Password for users to access your API key
# - PORT: Server port (default: 3000)
```

2. **Install Dependencies**

```sh
bun install
```

3. **Start Development Server**

```sh
bun dev
```

The app will start at [http://localhost:3000](http://localhost:3000)

## First Time Use

1. Open [http://localhost:3000](http://localhost:3000) in your browser
2. Choose authentication method:
   - Enter the `ACCESS_PASSWORD` to use the server's API key
   - Or enter your own OpenAI API key (starts with `sk-`)
3. Start generating videos!

## Troubleshooting

### Port Already in Use

Change the PORT in `.env`:
```env
PORT=3001
```

### API Key Issues

- Ensure your OpenAI API key has access to Sora 2
- Check that the key is correctly set in `.env` or entered in the UI
- Verify no extra spaces or quotes in the `.env` file

### Videos Not Generating

- Check browser console for errors (F12 > Console)
- Verify OpenAI API status at [https://status.openai.com](https://status.openai.com)
- Ensure you have sufficient API credits

### Session Issues

- Clear browser localStorage and refresh
- Restart the server with `bun dev`

## Production Deployment

For production use:

1. Set `NODE_ENV=production` in your environment
2. Use a process manager like PM2 or systemd
3. Consider using Redis for session storage (modify `server/auth.ts`)
4. Set up proper SSL/TLS with a reverse proxy (nginx, Caddy)
5. Implement rate limiting and request validation

## Project Structure

```
videogen/
├── server/           # Backend API
│   ├── index.ts     # Main server & routes
│   ├── auth.ts      # Authentication logic
│   ├── video-service.ts  # OpenAI integration
│   └── types.ts     # TypeScript types
├── src/             # Frontend
│   ├── components/  # React components
│   ├── hooks/       # Custom React hooks
│   ├── App.tsx      # Main app component
│   └── frontend.tsx # React entry point
└── .env            # Environment configuration
```

## Support

For issues or questions:
- Check the [README.md](README.md) for detailed documentation
- Review OpenAI Sora 2 documentation
- Check server logs for error messages
