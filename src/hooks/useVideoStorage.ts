import { useState, useEffect } from 'react';

const STORAGE_KEY = 'sora_video_ids';

export function useVideoStorage() {
  const [videoIds, setVideoIds] = useState<string[]>([]);

  useEffect(() => {
    loadVideoIds();
  }, []);

  function loadVideoIds() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const ids = JSON.parse(stored);
        setVideoIds(Array.isArray(ids) ? ids : []);
      }
    } catch (error) {
      console.error('Error loading video IDs:', error);
      setVideoIds([]);
    }
  }

  function addVideoId(id: string) {
    setVideoIds(prev => {
      const updated = [id, ...prev];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }

  function removeVideoId(id: string) {
    setVideoIds(prev => {
      const updated = prev.filter(vid => vid !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }

  function clearVideoIds() {
    setVideoIds([]);
    localStorage.removeItem(STORAGE_KEY);
  }

  return {
    videoIds,
    addVideoId,
    removeVideoId,
    clearVideoIds,
  };
}
