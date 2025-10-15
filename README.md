# Sora 2 Video Studio

A Bun + React application for generating, previewing, and downloading videos from OpenAI&apos;s Sora 2 models. Users can unlock the shared server-side API key with a password, or supply their own OpenAI key if they prefer.

## Prerequisites

- [Bun](https://bun.com) v1.3 or newer
- An OpenAI API key with access to Sora 2 video generation

## Configuration

Create a `.env` file based on the provided template:

```bash
cp .env.example .env
```

Populate the variables:

- `APP_PASSWORD` &mdash; password required to access the server-owned OpenAI key
- `OPENAI_API_KEY` &mdash; server-owned key used after successful password authentication
- `PORT` (optional) &mdash; HTTP port for the Bun server (defaults to `3000`)

## Installation

Install dependencies:

```bash
bun install
```

## Development

Start the hot-reloading dev server:

```bash
bun dev
```

Open http://localhost:3000 and sign in with the shared password or provide a personal OpenAI API key.

## Production

Build and start the server:

```bash
bun run build.ts
bun start
```

The Bun server exposes a REST API for sessions and Sora 2 video jobs, streams downloads directly from OpenAI, and never stores generated media. Video IDs and prompts are kept in the user&apos;s browser storage so they can be revisited later.
