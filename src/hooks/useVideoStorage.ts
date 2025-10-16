import { useState, useEffect } from "react"

const STORAGE_KEY = "sora_video_ids"
const METADATA_KEY = "sora_video_metadata"

export interface VideoMetadata {
  id: string
  prompt: string
  duration?: number
  resolution?: string
  aspectRatio?: "portrait" | "landscape"
  createdAt: number
  thumbnailUrl?: string
}

export function useVideoStorage() {
  const [videoIds, setVideoIds] = useState<string[]>([])
  const [videoMetadata, setVideoMetadata] = useState<
    Map<string, VideoMetadata>
  >(new Map())
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    loadVideoData()
  }, [])

  function loadVideoData() {
    try {
      // Load IDs
      const storedIds = localStorage.getItem(STORAGE_KEY)
      if (storedIds) {
        const ids = JSON.parse(storedIds)
        setVideoIds(Array.isArray(ids) ? ids : [])
      }

      // Load metadata
      const storedMetadata = localStorage.getItem(METADATA_KEY)
      if (storedMetadata) {
        const metadata = JSON.parse(storedMetadata)
        const metadataMap = new Map<string, VideoMetadata>(
          Object.entries(metadata)
        )
        setVideoMetadata(metadataMap)
      }

      setIsLoaded(true)
    } catch (error) {
      console.error("Error loading video data:", error)
      setVideoIds([])
      setVideoMetadata(new Map())
      setIsLoaded(true)
    }
  }

  function addVideo(metadata: VideoMetadata) {
    setVideoIds((prev) => {
      const updated = [metadata.id, ...prev]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return updated
    })

    setVideoMetadata((prev) => {
      const updated = new Map(prev)
      updated.set(metadata.id, metadata)
      localStorage.setItem(
        METADATA_KEY,
        JSON.stringify(Object.fromEntries(updated))
      )
      return updated
    })
  }

  function removeVideoId(id: string) {
    setVideoIds((prev) => {
      const updated = prev.filter((vid) => vid !== id)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
      return updated
    })

    setVideoMetadata((prev) => {
      const updated = new Map(prev)
      updated.delete(id)
      localStorage.setItem(
        METADATA_KEY,
        JSON.stringify(Object.fromEntries(updated))
      )
      return updated
    })
  }

  function clearVideoIds() {
    setVideoIds([])
    setVideoMetadata(new Map())
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(METADATA_KEY)
  }

  function getVideoMetadata(id: string): VideoMetadata | undefined {
    return videoMetadata.get(id)
  }

  return {
    videoIds,
    videoMetadata,
    isLoaded,
    addVideo,
    removeVideoId,
    clearVideoIds,
    getVideoMetadata,
  }
}
