# OpenAI Sora 2 API Notes

## API Methods Used

Based on the official OpenAI API documentation:

### 1. Create Video
```typescript
await openai.videos.create({
  model: 'sora-2',
  prompt: 'A calico cat playing a piano on stage',
  seconds: '8',  // '4', '8', or '12'
  size: '720x1280'  // width x height format
});
```

### 2. Retrieve Video Status
```typescript
await openai.videos.retrieve(videoId);
```

Returns a video job object with:
- `id`: Video job identifier
- `status`: 'queued' | 'processing' | 'completed' | 'failed'
- `progress`: Number (0-100)
- `error`: Error object if failed

### 3. Download Video Content
```typescript
const response = await openai.videos.downloadContent(videoId);
const blob = await response.blob();
```

## Resolution and Aspect Ratio Mapping

Our UI uses simplified resolution labels and aspect ratios, which are mapped to OpenAI's size format:

### Portrait (9:16 - Vertical)
| UI Label | OpenAI Size Format |
|----------|-------------------|
| 720p     | 720x1280         |
| 1080p    | 1080x1920        |

### Landscape (16:9 - Horizontal)
| UI Label | OpenAI Size Format |
|----------|-------------------|
| 720p     | 1280x720         |
| 1080p    | 1920x1080        |

## Duration Options

Supported values: `'4'`, `'8'`, `'12'` (seconds as strings)

## Polling Strategy

- Backend polls OpenAI API every 5 seconds
- Frontend polls backend API every 5 seconds
- Maximum 120 attempts (10 minutes total)
- Timeout after 10 minutes with 'failed' status

## Status Flow

```
queued → processing → completed
                   ↘ failed
```

Our mapping:
- OpenAI 'queued' → Our 'pending'
- OpenAI 'processing' → Our 'processing'
- OpenAI 'completed' → Our 'completed'
- OpenAI 'failed' → Our 'failed'
