# Docker Deployment Guide

This guide explains how to containerize and run the Video Generator application using Docker.

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed on your machine
- Environment variables configured (see `.env.example`)

## Quick Start

### Using Docker Compose (Recommended)

1. **Set up environment variables**

   Create a `.env` file in the project root with your configuration:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and add your values:

   ```
   PORT=3000
   OPENAI_API_KEY=your_openai_api_key_here
   ACCESS_PASSWORD=your_secure_password_here
   JWT_SECRET=your_jwt_secret_here
   ```

2. **Build and run with docker-compose**

   ```bash
   docker-compose up -d
   ```

   This will:

   - Build the Docker image
   - Start the container in detached mode
   - Map port 3000 to your host machine

3. **Access the application**

   Open your browser and navigate to:

   ```
   http://localhost:3000
   ```

4. **View logs**

   ```bash
   docker-compose logs -f videogen
   ```

5. **Stop the application**

   ```bash
   docker-compose down
   ```

### Using Docker Directly

1. **Build the Docker image**

   ```bash
   docker build --pull -t videogen .
   ```

   This will:

   - Download the latest Bun base image
   - Install dependencies
   - Build the frontend
   - Create an optimized production image

2. **Run the container**

   ```bash
   docker run -d \
     --name videogen-app \
     -p 3000:3000 \
     -e OPENAI_API_KEY=your_api_key \
     -e ACCESS_PASSWORD=your_password \
     -e JWT_SECRET=your_jwt_secret \
     -e NODE_ENV=production \
     videogen
   ```

3. **Access the application**

   Visit `http://localhost:3000` in your browser

4. **View logs**

   ```bash
   docker logs -f videogen-app
   ```

5. **Stop the container**

   ```bash
   docker stop videogen-app
   ```

6. **Remove the container**

   ```bash
   docker rm videogen-app
   ```

## Docker Configuration

### Dockerfile

The application uses a multi-stage build process:

1. **Base stage**: Sets up the Bun runtime environment
2. **Install stage**: Installs both development and production dependencies
3. **Prerelease stage**: Copies code and builds the frontend
4. **Release stage**: Creates the final optimized production image

### .dockerignore

The `.dockerignore` file ensures that unnecessary files are not included in the Docker build context, which speeds up the build process and reduces image size.

### Environment Variables

Required environment variables:

- `OPENAI_API_KEY`: Your OpenAI API key for video generation
- `ACCESS_PASSWORD`: Password for accessing the application
- `JWT_SECRET`: Secret key for JWT token generation
- `PORT`: Port number (default: 3000)
- `NODE_ENV`: Environment mode (set to `production` in Docker)

## Advanced Usage

### Custom Port Mapping

To run the application on a different port:

```bash
docker run -d \
  --name videogen-app \
  -p 8080:3000 \
  -e OPENAI_API_KEY=your_api_key \
  -e ACCESS_PASSWORD=your_password \
  -e JWT_SECRET=your_jwt_secret \
  videogen
```

Then access at `http://localhost:8080`

### Using Environment File

Create a `.env` file and use it with Docker:

```bash
docker run -d \
  --name videogen-app \
  -p 3000:3000 \
  --env-file .env \
  videogen
```

### Rebuilding the Image

To rebuild after code changes:

```bash
docker-compose build --no-cache
docker-compose up -d
```

Or with Docker directly:

```bash
docker build --no-cache -t videogen .
docker stop videogen-app && docker rm videogen-app
docker run -d --name videogen-app -p 3000:3000 --env-file .env videogen
```

## Troubleshooting

### Container won't start

1. Check logs:

   ```bash
   docker logs videogen-app
   ```

2. Verify environment variables are set correctly

3. Ensure port 3000 is not already in use:
   ```bash
   lsof -i :3000
   ```

### Build fails

1. Clear Docker cache and rebuild:

   ```bash
   docker system prune -a
   docker build --no-cache -t videogen .
   ```

2. Ensure you have sufficient disk space

### Application is slow

Docker Desktop may need more resources allocated:

- Go to Docker Desktop → Settings → Resources
- Increase CPU and Memory allocation

## Production Deployment

For production deployment, consider:

1. **Use a reverse proxy** (nginx, Traefik) for SSL/TLS termination
2. **Set strong secrets** for `JWT_SECRET` and `ACCESS_PASSWORD`
3. **Use Docker secrets** or a secrets management service for sensitive data
4. **Enable logging** to a centralized logging service
5. **Set up health checks** in your docker-compose.yml
6. **Use container orchestration** (Kubernetes, Docker Swarm) for scaling

Example production docker-compose.yml with health checks:

```yaml
version: "3.8"

services:
  videogen:
    build: .
    image: videogen
    container_name: videogen-app
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - ACCESS_PASSWORD=${ACCESS_PASSWORD}
      - JWT_SECRET=${JWT_SECRET}
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
```

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Bun Docker Guide](https://bun.sh/guides/ecosystem/docker)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
