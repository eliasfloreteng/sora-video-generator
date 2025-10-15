import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Download, Loader2, CheckCircle, XCircle, Clock, Trash2 } from 'lucide-react';

interface VideoJob {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  prompt: string;
  duration?: number;
  resolution?: string;
  aspectRatio?: 'portrait' | 'landscape';
  videoUrl?: string;
  error?: string;
  progress?: number;
  createdAt: number;
}

interface VideoListProps {
  token: string;
  videoIds: string[];
  onRemoveVideo: (id: string) => void;
}

export function VideoList({ token, videoIds, onRemoveVideo }: VideoListProps) {
  const [videos, setVideos] = useState<VideoJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingIds, setMissingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (videoIds.length === 0) {
      setVideos([]);
      setLoading(false);
      return;
    }

    fetchVideos();
    const interval = setInterval(fetchVideos, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, [videoIds, token]);

  async function fetchVideos() {
    try {
      const response = await fetch('/api/videos/batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ jobIds: videoIds }),
      });

      if (response.ok) {
        const jobs = await response.json();
        // Ensure we only set valid video objects
        const validJobs = Array.isArray(jobs)
          ? jobs.filter(job => job !== null && job !== undefined && typeof job === 'object' && job.id)
          : [];
        setVideos(validJobs);

        // Track missing video IDs (jobs that couldn't be found)
        const foundIds = new Set(validJobs.map(job => job.id));
        const currentMissing = new Set<string>();
        videoIds.forEach(id => {
          if (!foundIds.has(id)) {
            currentMissing.add(id);
            // If a video ID has been missing for more than 3 fetch cycles, remove it
            if (missingIds.has(id)) {
              console.warn(`Removing stale video ID: ${id}`);
              onRemoveVideo(id);
            }
          }
        });
        setMissingIds(currentMissing);
      }
    } catch (error) {
      console.error('Error fetching videos:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload(videoId: string) {
    try {
      const response = await fetch(`/api/videos/${videoId}/download`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to download video');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `video-${videoId}.mp4`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error downloading video:', error);
      alert('Failed to download video');
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'processing':
      case 'pending':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-5 h-5 text-gray-500" />;
    }
  }

  function getStatusText(status: string) {
    switch (status) {
      case 'completed':
        return 'Completed';
      case 'failed':
        return 'Failed';
      case 'processing':
        return 'Processing';
      case 'pending':
        return 'Pending';
      default:
        return 'Unknown';
    }
  }

  if (loading && videoIds.length > 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (videos.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Videos</CardTitle>
          <CardDescription>Videos you generate will appear here</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-8">
            No videos yet. Create your first video above!
          </p>
        </CardContent>
      </Card>
    );
  }

  const validVideos = videos.filter(video => video !== null && video !== undefined);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Videos</CardTitle>
        <CardDescription>
          {validVideos.length} video{validVideos.length !== 1 ? 's' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {validVideos.map(video => (
            <div
              key={video.id}
              className="border rounded-lg p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{video.prompt}</p>
                  <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                    {video.duration && <span>{video.duration}s</span>}
                    {video.resolution && <span>{video.resolution}</span>}
                    {video.aspectRatio && (
                      <span className="capitalize">{video.aspectRatio}</span>
                    )}
                    <span>{new Date(video.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getStatusIcon(video.status)}
                </div>
              </div>

              {/* Progress bar for processing/pending videos */}
              {(video.status === 'processing' || video.status === 'pending') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{getStatusText(video.status)}</span>
                    {typeof video.progress === 'number' && (
                      <span>{video.progress}%</span>
                    )}
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${typeof video.progress === 'number' ? video.progress : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                {(video.status === 'completed' || video.status === 'failed') && (
                  <span className="text-sm text-muted-foreground">
                    {getStatusText(video.status)}
                  </span>
                )}

                <div className="flex gap-2 ml-auto">
                  {video.status === 'completed' && (
                    <Button
                      size="sm"
                      onClick={() => handleDownload(video.id)}
                      className="gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRemoveVideo(video.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {video.error && (
                <div className="text-sm text-red-500 bg-red-50 p-2 rounded">
                  {video.error}
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
