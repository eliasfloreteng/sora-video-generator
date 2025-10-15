# Video Persistence Architecture

## Overview

The application now supports **persistent video access** - users can retrieve their videos even after server restarts. This is achieved through a hybrid storage approach that combines in-memory caching with on-demand fetching from OpenAI's API.

## How It Works

### 1. Initial Video Creation
When a user creates a video:
1. Request is sent to OpenAI API
2. Video job is stored in server's in-memory Map
3. Video ID is stored in user's browser localStorage
4. Background polling updates job status

### 2. Normal Operation (In-Memory)
When fetching videos:
1. Server checks in-memory `jobs` Map first
2. If found, returns cached job data immediately
3. Fast response times, no external API calls

### 3. After Server Restart (Fallback to OpenAI)
When server restarts and memory is cleared:
1. User's localStorage still has video IDs
2. Server checks in-memory Map (empty after restart)
3. Server falls back to OpenAI API: `openai.videos.retrieve(videoId)`
4. Fetched data is converted to our `VideoJob` format
5. Job is cached in memory for future requests
6. Video data returned to user

## Implementation Details

### Key Functions

#### `getJob(apiKey: string, jobId: string)` - Single Video Retrieval
```typescript
// 1. Check memory first
let job = jobs.get(jobId);

// 2. If not found, fetch from OpenAI
if (!job) {
  const openai = new OpenAI({ apiKey });
  const response = await openai.videos.retrieve(jobId);
  job = convertOpenAIResponseToJob(response);
  jobs.set(jobId, job); // Cache it
}

return job;
```

#### `getAllJobs(apiKey: string, jobIds: string[])` - Batch Retrieval
```typescript
const foundJobs: VideoJob[] = [];

for (const id of jobIds) {
  let job = jobs.get(id);

  if (!job) {
    // Fetch from OpenAI if not in memory
    const response = await openai.videos.retrieve(id);
    job = convertOpenAIResponseToJob(response);
    jobs.set(id, job);
  }

  if (job) foundJobs.push(job);
}

return foundJobs;
```

#### `convertOpenAIResponseToJob(response)` - Data Conversion
Converts OpenAI's video response format to our internal `VideoJob` format:
- Maps status: `in_progress` → `processing`, `completed` → `completed`, etc.
- Extracts duration from `seconds` field
- Extracts resolution from `size` field
- Converts Unix timestamp to milliseconds
- Handles error messages

## Data Flow Diagram

```
┌─────────────┐
│   Browser   │
│ localStorage│
│  [videoIds] │
└──────┬──────┘
       │ Fetch videos
       ▼
┌─────────────────────────────────┐
│          Server API             │
│  /api/videos/batch              │
└─────────┬───────────────────────┘
          │
          ▼
    ┌─────────────┐
    │ In-Memory?  │◄─── Fast path (cache hit)
    └─────┬───────┘
          │ No
          ▼
    ┌─────────────────┐
    │ OpenAI API      │◄─── Slow path (after restart)
    │ videos.retrieve │
    └─────┬───────────┘
          │
          ▼
    ┌─────────────────┐
    │ Convert & Cache │
    └─────┬───────────┘
          │
          ▼
    ┌─────────────────┐
    │ Return to User  │
    └─────────────────┘
```

## Benefits

### For Users
✅ **No data loss** - Videos accessible after server restarts
✅ **Seamless experience** - Automatic fallback is transparent
✅ **Historical access** - Old video IDs remain valid
✅ **No re-generation** - Don't need to recreate lost videos

### For Developers
✅ **Simple deployment** - No database required
✅ **Stateless servers** - Can restart/scale without data loss
✅ **Cost efficient** - OpenAI stores videos, we don't need storage
✅ **Automatic sync** - Always get latest status from source of truth

## Limitations & Considerations

### Missing Data After Restart
When fetching from OpenAI after restart:
- ❌ **Original prompt**: Not returned by OpenAI API, shows as empty string
- ❌ **Aspect ratio**: Not stored in OpenAI response, shows as undefined
- ✅ **Duration**: Available from `seconds` field
- ✅ **Resolution**: Available from `size` field (but in raw format like "1280x720")
- ✅ **Status**: Accurate current status
- ✅ **Progress**: Accurate completion percentage

### Performance
- **In-memory**: ~1ms response time
- **OpenAI fallback**: ~500-1000ms response time
- **First request slow**: After restart, first request per video is slower
- **Subsequent fast**: Once cached, back to ~1ms

### API Rate Limits
- Each video fetch counts against OpenAI API rate limits
- For high-traffic scenarios, consider implementing Redis cache
- Batch endpoint fetches videos sequentially to avoid overwhelming API

## Future Improvements

### Recommended for Production

1. **Redis Cache**
   - Persist jobs across server restarts
   - Share cache between multiple server instances
   - Reduces OpenAI API calls

2. **Database Storage**
   - Store original prompts and metadata
   - Enable search and filtering
   - Provide analytics

3. **TTL/Expiry**
   - Videos expire after 24h (OpenAI policy)
   - Implement automatic cleanup
   - Show expiry warnings to users

4. **Optimized Batching**
   - Parallel fetching instead of sequential
   - Implement request debouncing
   - Cache entire batch results

## Testing

### Test Server Restart Resilience
```bash
# 1. Create a video and note its ID
# 2. Restart the server: Ctrl+C then bun dev
# 3. Refresh browser - video should still appear
# 4. Check server logs for "Failed to fetch video" messages
```

### Verify Fallback Logic
```bash
# Check that OpenAI API is called after restart
# Server logs should show: "Failed to fetch video X from OpenAI"
# only if video truly doesn't exist
```

## Code References

- **Video Service**: [server/video-service.ts:139-251](server/video-service.ts#L139-L251)
- **Batch Endpoint**: [server/index.ts:172-183](server/index.ts#L172-L183)
- **Single Video Endpoint**: [server/index.ts:139-158](server/index.ts#L139-L158)
- **Download Endpoint**: [server/video-service.ts:231-251](server/video-service.ts#L231-L251)
