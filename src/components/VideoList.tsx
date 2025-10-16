import { useEffect, useState, useCallback } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card"
import { Button } from "./ui/button"
import {
  Download,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  Trash2,
} from "lucide-react"
import type { VideoMetadata } from "../hooks/useVideoStorage"

interface VideoJob {
  id: string
  status: "pending" | "processing" | "completed" | "failed"
  prompt: string
  duration?: number
  resolution?: string
  aspectRatio?: "portrait" | "landscape"
  videoUrl?: string
  error?: string
  progress?: number
  createdAt: number
}

interface VideoListProps {
  token: string
  videoIds: string[]
  videoMetadata: Map<string, VideoMetadata>
  isMetadataLoaded: boolean
  onRemoveVideo: (id: string) => void
}

export function VideoList({
  token,
  videoIds,
  videoMetadata,
  isMetadataLoaded,
  onRemoveVideo,
}: VideoListProps) {
  const [videos, setVideos] = useState<VideoJob[]>([])
  const [loading, setLoading] = useState(true)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [thumbnailUrls, setThumbnailUrls] = useState<Map<string, string>>(
    new Map()
  )

  // Track metadata size to detect changes
  const metadataSize = videoMetadata.size

  const fetchThumbnail = useCallback(
    async (videoId: string) => {
      try {
        const response = await fetch(`/api/videos/${videoId}/thumbnail`, {
          headers: {
            authorization: `Bearer ${token}`,
          },
        })

        if (response.ok) {
          const blob = await response.blob()
          const url = URL.createObjectURL(blob)
          setThumbnailUrls((prev) => {
            const newMap = new Map(prev)
            newMap.set(videoId, url)
            return newMap
          })
        }
      } catch (error) {
        console.error("Error fetching thumbnail:", error)
      }
    },
    [token]
  )

  const fetchVideos = useCallback(async () => {
    try {
      const response = await fetch("/api/videos/batch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jobIds: videoIds }),
      })

      if (response.ok) {
        const jobs = await response.json()

        // Merge API data with locally stored metadata
        // Always prefer local metadata since OpenAI doesn't return prompt
        const enrichedJobs = jobs.map((job: VideoJob) => {
          const metadata = videoMetadata.get(job.id)

          return {
            ...job,
            // Always use local metadata if available, server returns empty prompt
            prompt: metadata?.prompt || "No prompt available",
            duration: metadata?.duration ?? job.duration,
            resolution: metadata?.resolution ?? job.resolution,
            aspectRatio: metadata?.aspectRatio ?? job.aspectRatio,
            createdAt: metadata?.createdAt ?? job.createdAt,
          }
        })

        setVideos(enrichedJobs)

        // Fetch thumbnails for completed videos
        enrichedJobs.forEach((job: VideoJob) => {
          if (job.status === "completed" && !thumbnailUrls.has(job.id)) {
            fetchThumbnail(job.id)
          }
        })
      }
    } catch (error) {
      console.error("Error fetching videos:", error)
    } finally {
      setLoading(false)
    }
  }, [token, videoIds, videoMetadata, metadataSize, isMetadataLoaded, thumbnailUrls, fetchThumbnail])

  useEffect(() => {
    // Don't fetch until metadata is loaded from localStorage
    if (!isMetadataLoaded) {
      return
    }

    if (videoIds.length === 0) {
      setVideos([])
      setLoading(false)
      return
    }

    fetchVideos()
    const interval = setInterval(fetchVideos, 5000) // Poll every 5 seconds

    return () => clearInterval(interval)
  }, [videoIds, fetchVideos, isMetadataLoaded])

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      thumbnailUrls.forEach((url) => {
        URL.revokeObjectURL(url)
      })
    }
  }, [thumbnailUrls])

  async function handleDownload(videoId: string) {
    setDownloadingId(videoId)
    try {
      const response = await fetch(`/api/videos/${videoId}/download`, {
        headers: {
          authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to download video")
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `video-${videoId}.mp4`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error("Error downloading video:", error)
      alert("Failed to download video")
    } finally {
      setDownloadingId(null)
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case "failed":
        return <XCircle className="w-5 h-5 text-red-500" />
      case "processing":
      case "pending":
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />
      default:
        return <Clock className="w-5 h-5 text-gray-500" />
    }
  }

  function getStatusText(status: string) {
    switch (status) {
      case "completed":
        return "Completed"
      case "failed":
        return "Failed"
      case "processing":
        return "Processing"
      case "pending":
        return "Pending"
      default:
        return "Unknown"
    }
  }

  if (loading && videoIds.length > 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  if (videos.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Your Videos</CardTitle>
          <CardDescription>
            Videos you generate will appear here
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-8">
            No videos yet. Create your first video above!
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your Videos</CardTitle>
        <CardDescription>
          {videos.length} video{videos.length !== 1 ? "s" : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {videos.map((video) => (
            <div key={video.id} className="border rounded-lg p-4 space-y-3">
              <div className="flex items-start justify-between gap-4">
                {/* Thumbnail */}
                {video.status === "completed" && thumbnailUrls.has(video.id) && (
                  <div className="flex-shrink-0">
                    <img
                      src={thumbnailUrls.get(video.id)}
                      alt={`Thumbnail for ${video.prompt}`}
                      className="w-32 h-24 object-cover rounded border"
                      onError={(e) => {
                        // Hide thumbnail if it fails to load
                        e.currentTarget.style.display = "none"
                      }}
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm line-clamp-2 mb-1">
                    {video.prompt}
                  </p>
                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {video.duration && <span>{video.duration}s</span>}
                    {video.resolution && <span>{video.resolution}</span>}
                    {video.aspectRatio && (
                      <span className="capitalize">{video.aspectRatio}</span>
                    )}
                    <span>
                      {new Date(video.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {getStatusIcon(video.status)}
                </div>
              </div>

              {/* Progress bar for processing/pending videos */}
              {(video.status === "processing" ||
                video.status === "pending") && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{getStatusText(video.status)}</span>
                    {typeof video.progress === "number" && (
                      <span>{video.progress}%</span>
                    )}
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${
                          typeof video.progress === "number"
                            ? video.progress
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                {(video.status === "completed" ||
                  video.status === "failed") && (
                  <span className="text-sm text-muted-foreground">
                    {getStatusText(video.status)}
                  </span>
                )}

                <div className="flex gap-2 ml-auto">
                  {video.status === "completed" && (
                    <Button
                      size="sm"
                      onClick={() => handleDownload(video.id)}
                      disabled={downloadingId === video.id}
                      className="gap-2"
                    >
                      {downloadingId === video.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Downloading...
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          Download
                        </>
                      )}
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
  )
}
