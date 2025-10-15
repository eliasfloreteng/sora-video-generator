import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type VideoStatus = "unknown" | "queued" | "in_progress" | "completed" | "failed";

interface StoredVideoSnapshot {
  id: string;
  prompt: string;
  createdAt: number;
  size?: string | null;
  seconds?: string | null;
  model?: string | null;
}

interface VideoRecord extends StoredVideoSnapshot {
  status: VideoStatus;
  progress: number;
  error?: string | null;
  expiresAt?: number | null;
}

type AuthState =
  | { type: "checking" }
  | { type: "unauthenticated"; error?: string }
  | { type: "server" }
  | { type: "personal"; apiKey: string };

const PERSONAL_KEY_STORAGE_KEY = "videogen.personalKey";
const HISTORY_STORAGE_KEY = "videogen.history";
const DEFAULT_MODEL = "sora-2";
const POLL_INTERVAL = 2500;

const videoSizeOptions = [
  { value: "720x1280", label: "Vertical 720×1280" },
  { value: "1280x720", label: "Landscape 1280×720" },
  { value: "1024x1792", label: "Vertical 1024×1792" },
  { value: "1792x1024", label: "Landscape 1792×1024" },
];

const durationOptions = [
  { value: "4", label: "4 seconds" },
  { value: "8", label: "8 seconds" },
  { value: "12", label: "12 seconds" },
];

function isAuthenticated(state: AuthState): state is { type: "server" } | { type: "personal"; apiKey: string } {
  return state.type === "server" || state.type === "personal";
}

function buildAuthHeaders(state: AuthState): HeadersInit {
  const headers: HeadersInit = {};
  if (state.type === "personal") {
    headers["x-openai-key"] = state.apiKey;
  }
  return headers;
}

function formatDate(timestamp: number | undefined): string {
  if (!timestamp) {
    return "Unknown";
  }
  const date = new Date(timestamp);
  return date.toLocaleString();
}

function formatStatus(status: VideoStatus): string {
  switch (status) {
    case "queued":
      return "Queued";
    case "in_progress":
      return "In progress";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    default:
      return "Unknown";
  }
}

function readStoredPersonalKey(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return sessionStorage.getItem(PERSONAL_KEY_STORAGE_KEY);
}

function persistPersonalKey(value: string | null) {
  if (typeof window === "undefined") {
    return;
  }
  if (value) {
    sessionStorage.setItem(PERSONAL_KEY_STORAGE_KEY, value);
  } else {
    sessionStorage.removeItem(PERSONAL_KEY_STORAGE_KEY);
  }
}

function loadStoredVideos(): Record<string, VideoRecord> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw) as StoredVideoSnapshot[];
    if (!Array.isArray(parsed)) {
      return {};
    }
    return parsed.reduce<Record<string, VideoRecord>>((acc, item) => {
      if (item && typeof item.id === "string") {
        acc[item.id] = {
          ...item,
          status: "unknown",
          progress: 0,
          error: null,
          size: item.size ?? null,
          seconds: item.seconds ?? null,
          model: item.model ?? null,
        };
      }
      return acc;
    }, {});
  } catch (error) {
    console.warn("Failed to parse stored video history", error);
    return {};
  }
}

export function App() {
  const [authState, setAuthState] = useState<AuthState>({ type: "checking" });
  const [videos, setVideos] = useState<Record<string, VideoRecord>>(() => loadStoredVideos());
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState<string>(videoSizeOptions[0]!.value);
  const [seconds, setSeconds] = useState<string>(durationOptions[0]!.value);
  const [model, setModel] = useState<string>(DEFAULT_MODEL);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const videoUrlCache = useRef<Record<string, string>>({});

  const videoList = useMemo(() => {
    return Object.values(videos).sort((a, b) => b.createdAt - a.createdAt);
  }, [videos]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const snapshots: StoredVideoSnapshot[] = videoList.map(({ id, prompt: storedPrompt, createdAt, size: storedSize, seconds: storedSeconds, model: storedModel }) => ({
      id,
      prompt: storedPrompt,
      createdAt,
      size: storedSize ?? null,
      seconds: storedSeconds ?? null,
      model: storedModel ?? null,
    }));
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(snapshots));
  }, [videoList]);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch("/api/session", { credentials: "include" });
        if (!response.ok) {
          throw new Error(`Session request failed (${response.status})`);
        }
        const data = (await response.json()) as { authenticated: boolean };
        if (!cancelled && data.authenticated) {
          setAuthState({ type: "server" });
          return;
        }
      } catch (error) {
        console.warn("Session check failed", error);
      }

      if (cancelled) {
        return;
      }

      const storedKey = readStoredPersonalKey();
      if (storedKey) {
        setAuthState({ type: "personal", apiKey: storedKey });
      } else {
        setAuthState({ type: "unauthenticated" });
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(videoUrlCache.current).forEach(url => URL.revokeObjectURL(url));
      videoUrlCache.current = {};
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated(authState)) {
      return;
    }

    const pending = videoList.filter(video =>
      video.status === "unknown" || video.status === "queued" || video.status === "in_progress",
    );
    if (pending.length === 0) {
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (!isAuthenticated(authState) || cancelled) {
        return;
      }

      const authHeaders = buildAuthHeaders(authState);
      try {
        const updates = await Promise.all(
          pending.map(async job => {
            const response = await fetch(`/api/videos/${job.id}`, {
              headers: {
                Accept: "application/json",
                ...authHeaders,
              },
              credentials: "include",
            });

            if (response.status === 401 && authState.type === "server") {
              setAuthState({ type: "unauthenticated", error: "Session expired. Please sign in again." });
              return null;
            }

            if (!response.ok) {
              const errorBody = await response.json().catch(() => ({}));
              return {
                id: job.id,
                error: typeof errorBody?.error === "string" ? errorBody.error : "Unable to refresh status.",
                status: "failed" as VideoStatus,
                progress: job.progress,
                expiresAt: job.expiresAt,
              };
            }

            const data = (await response.json()) as { video: any };
            const video = data.video ?? {};
            return {
              id: video.id ?? job.id,
              status: (video.status ?? "unknown") as VideoStatus,
              progress: typeof video.progress === "number" ? video.progress : job.progress,
              error: video.error?.message ?? null,
              expiresAt: typeof video.expires_at === "number" ? video.expires_at * 1000 : null,
            };
          }),
        );

        const validUpdates = updates.filter(Boolean) as Array<{
          id: string;
          status: VideoStatus;
          progress: number;
          error: string | null | undefined;
          expiresAt: number | null | undefined;
        }>;

        if (validUpdates.length > 0) {
          setVideos(prev => {
            const next = { ...prev };
            for (const update of validUpdates) {
              const existing = next[update.id];
              if (!existing) {
                continue;
              }
              next[update.id] = {
                ...existing,
                status: update.status,
                progress: update.progress,
                error: update.error ?? null,
                expiresAt: update.expiresAt ?? existing.expiresAt,
              };
            }
            return next;
          });
        }
      } catch (error) {
        console.warn("Polling error", error);
      }

      if (!cancelled) {
        timer = setTimeout(poll, POLL_INTERVAL);
      }
    };

    timer = setTimeout(poll, POLL_INTERVAL);
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [authState, videoList]);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authState.type === "checking" || isLoggingIn) {
      return;
    }
    setLoginError(null);
    setIsLoggingIn(true);

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "").trim();
    if (!password) {
      setLoginError("Please enter the password.");
      setIsLoggingIn(false);
      return;
    }

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        setLoginError(typeof errorBody?.error === "string" ? errorBody.error : "Unable to sign in.");
        return;
      }

      setAuthState({ type: "server" });
      setLoginError(null);
    } catch (error) {
      console.error("Login failed", error);
      setLoginError("Unexpected error while signing in.");
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleUsePersonalKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const apiKey = String(formData.get("apiKey") ?? "").trim();
    if (!apiKey) {
      setAuthState({ type: "unauthenticated", error: "Provide an API key to continue." });
      persistPersonalKey(null);
      return;
    }
    persistPersonalKey(apiKey);
    setAuthState({ type: "personal", apiKey });
    setLoginError(null);
  }

  async function handleLogout() {
    try {
      await fetch("/api/session", { method: "DELETE", credentials: "include" });
    } finally {
      persistPersonalKey(null);
      setAuthState({ type: "unauthenticated" });
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    if (!isAuthenticated(authState)) {
      setSubmitError("Authenticate with the password or provide your own API key before generating.");
      return;
    }
    if (prompt.trim().length === 0) {
      setSubmitError("Describe the video you want to create.");
      return;
    }

    setIsSubmitting(true);
    setIsLoadingHistory(true);

    try {
      const response = await fetch("/api/videos", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...buildAuthHeaders(authState),
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          size,
          seconds,
          model,
        }),
      });

      if (response.status === 401 && authState.type === "server") {
        setAuthState({ type: "unauthenticated", error: "Session expired. Please sign in again." });
        setSubmitError("Session expired. Please sign in again.");
        return;
      }

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const message =
          typeof errorBody?.error === "string"
            ? errorBody.error
            : Array.isArray(errorBody?.errors)
              ? errorBody.errors.join(", ")
              : "Video generation failed.";
        setSubmitError(message);
        return;
      }

      const data = (await response.json()) as { video: any };
      const video = data.video;
      if (!video?.id) {
        setSubmitError("Unexpected response from the server.");
        return;
      }

      setVideos(prev => ({
        ...prev,
        [video.id]: {
          id: video.id,
          prompt: prompt.trim(),
          createdAt: Date.now(),
          size,
          seconds,
          model,
          status: (video.status ?? "queued") as VideoStatus,
          progress: typeof video.progress === "number" ? video.progress : 0,
          error: video.error?.message ?? null,
          expiresAt: typeof video.expires_at === "number" ? video.expires_at * 1000 : null,
        },
      }));
      setPrompt("");
    } catch (error) {
      console.error("Generation failed", error);
      setSubmitError("Unexpected error while generating the video.");
    } finally {
      setIsSubmitting(false);
      setIsLoadingHistory(false);
    }
  }

  async function loadPreview(videoId: string) {
    if (!isAuthenticated(authState)) {
      return;
    }
    setIsLoadingHistory(true);
    try {
      const response = await fetch(`/api/videos/${videoId}/download?variant=video`, {
        headers: {
          ...buildAuthHeaders(authState),
        },
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`Download failed (${response.status})`);
      }

      const blob = await response.blob();
      const existing = videoUrlCache.current[videoId];
      if (existing) {
        URL.revokeObjectURL(existing);
      }
      const objectUrl = URL.createObjectURL(blob);
      videoUrlCache.current[videoId] = objectUrl;
      setPreviewUrls(prev => ({ ...prev, [videoId]: objectUrl }));
    } catch (error) {
      console.error("Unable to load preview", error);
      setSubmitError("Unable to load the video preview. Try downloading instead.");
    } finally {
      setIsLoadingHistory(false);
    }
  }

  async function downloadVideo(videoId: string) {
    if (!isAuthenticated(authState)) {
      return;
    }
    setIsLoadingHistory(true);

    try {
      const response = await fetch(`/api/videos/${videoId}/download?variant=video`, {
        headers: {
          ...buildAuthHeaders(authState),
        },
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Download failed");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${videoId}.mp4`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download failed", error);
      setSubmitError("Unable to download the video right now.");
    } finally {
      setIsLoadingHistory(false);
    }
  }

  function forgetVideo(videoId: string) {
    setVideos(prev => {
      const next = { ...prev };
      delete next[videoId];
      return next;
    });
    setPreviewUrls(prev => {
      const next = { ...prev };
      const url = next[videoId];
      if (url) {
        URL.revokeObjectURL(url);
        delete next[videoId];
      }
      return next;
    });
    const cached = videoUrlCache.current[videoId];
    if (cached) {
      URL.revokeObjectURL(cached);
      delete videoUrlCache.current[videoId];
    }
  }

  const canGenerate = isAuthenticated(authState);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Sora 2 Video Studio</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-base">
                Generate, preview, and download videos using OpenAI&apos;s Sora 2 model. Sign in with the shared password
                to use the server API key, or provide your own key to run private generations.
              </p>
            </div>
            {authState.type === "server" ? (
              <Button variant="secondary" onClick={handleLogout}>
                Sign out
              </Button>
            ) : null}
          </div>
          {authState.type === "personal" ? (
            <div className="rounded border border-slate-700 bg-slate-900/60 px-4 py-2 text-xs text-slate-300 sm:text-sm">
              Using your personal OpenAI API key. Close the tab to clear it.
            </div>
          ) : null}
          {authState.type === "unauthenticated" && authState.error ? (
            <div className="rounded border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 sm:text-sm">
              {authState.error}
            </div>
          ) : null}
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <Card className="border-slate-800/70 bg-slate-900/40 backdrop-blur">
            <CardHeader>
              <CardTitle>Access</CardTitle>
              <CardDescription>Authenticate to use the shared key or switch to your personal key.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <form onSubmit={handleLogin} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="password">Shared password</Label>
                  <Input id="password" name="password" type="password" placeholder="Enter password" disabled={isLoggingIn} />
                </div>
                <Button className="w-full" type="submit" disabled={isLoggingIn}>
                  {isLoggingIn ? "Signing in..." : "Sign in with server key"}
                </Button>
              </form>
              {loginError ? <p className="text-sm text-rose-300">{loginError}</p> : null}
              <div className="h-px w-full bg-slate-800" aria-hidden="true" />
              <form onSubmit={handleUsePersonalKey} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="apiKey">Bring your own OpenAI API key</Label>
                  <Input
                    id="apiKey"
                    name="apiKey"
                    type="password"
                    placeholder="sk-..."
                    defaultValue={authState.type === "personal" ? authState.apiKey : ""}
                  />
                </div>
                <Button className="w-full" type="submit" variant="outline">
                  Use personal key
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-800/70 bg-slate-900/40 backdrop-blur">
            <CardHeader>
              <CardTitle>Create a video</CardTitle>
              <CardDescription>Describe your scene, tweak options, and start generation.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="prompt">Prompt</Label>
                  <Textarea
                    id="prompt"
                    value={prompt}
                    onChange={event => setPrompt(event.target.value)}
                    rows={6}
                    placeholder="A cinematic shot of bioluminescent jellyfish drifting through a futuristic underwater city..."
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="duration">Duration</Label>
                    <Select value={seconds} onValueChange={setSeconds}>
                      <SelectTrigger id="duration">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {durationOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="size">Resolution</Label>
                    <Select value={size} onValueChange={setSize}>
                      <SelectTrigger id="size">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {videoSizeOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="model">Model</Label>
                    <Select value={model} onValueChange={setModel}>
                      <SelectTrigger id="model">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sora-2">Sora 2</SelectItem>
                        <SelectItem value="sora-2-pro">Sora 2 Pro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {submitError ? <p className="text-sm text-rose-300">{submitError}</p> : null}

                <Button type="submit" className="w-full md:w-auto" disabled={!canGenerate || isSubmitting}>
                  {isSubmitting ? "Generating..." : "Generate video"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        <Card className="border-slate-800/70 bg-slate-900/40 backdrop-blur">
          <CardHeader>
            <CardTitle>History</CardTitle>
            <CardDescription>Recent generations are stored locally so you can revisit them later.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {videoList.length === 0 ? (
              <p className="text-sm text-slate-400">No videos yet. Generate something to get started.</p>
            ) : (
              <div className="space-y-4">
                {videoList.map(video => {
                  const previewUrl = previewUrls[video.id];
                  const statusLabel = formatStatus(video.status);
                  const isComplete = video.status === "completed";
                  const isPending = video.status === "queued" || video.status === "in_progress";
                  const isFailed = video.status === "failed";
                  const progressValue = Math.max(0, Math.min(100, Math.round(video.progress ?? 0)));

                  return (
                    <div
                      key={video.id}
                      className="rounded-lg border border-slate-800/70 bg-slate-950/40 p-4 shadow-sm shadow-slate-950/30 sm:p-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <p className="text-xs font-mono uppercase tracking-wide text-slate-400">#{video.id}</p>
                          <h3 className="text-lg font-medium text-slate-100">{statusLabel}</h3>
                          <p className="text-xs text-slate-400">Requested {formatDate(video.createdAt)}</p>
                        </div>
                        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
                          {video.model ? <span className="rounded bg-slate-800/60 px-2 py-1">Model: {video.model}</span> : null}
                          {video.seconds ? (
                            <span className="rounded bg-slate-800/60 px-2 py-1">Duration: {video.seconds}s</span>
                          ) : null}
                          {video.size ? <span className="rounded bg-slate-800/60 px-2 py-1">Size: {video.size}</span> : null}
                        </div>
                      </div>
                      <p className="mt-3 text-sm text-slate-300">{video.prompt}</p>

                      {isPending ? (
                        <div className="mt-4 space-y-2">
                          <div className="h-2 rounded bg-slate-800">
                            <div
                              className="h-full rounded bg-blue-500 transition-all"
                              style={{ width: `${progressValue}%` }}
                              aria-valuemax={100}
                              aria-valuemin={0}
                              aria-valuenow={progressValue}
                            />
                          </div>
                          <p className="text-xs text-slate-400">
                            {progressValue}% complete. The latest status updates will appear here automatically.
                          </p>
                        </div>
                      ) : null}

                      {isFailed && video.error ? (
                        <p className="mt-3 text-sm text-rose-300">Error: {video.error}</p>
                      ) : null}

                      {isComplete ? (
                        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                          <div className="flex flex-wrap items-center gap-2">
                            {previewUrl ? (
                              <video
                                controls
                                className="max-h-60 rounded border border-slate-800/70 bg-black"
                                src={previewUrl}
                              />
                            ) : authState.type === "server" ? (
                              <video
                                controls
                                className="max-h-60 rounded border border-slate-800/70 bg-black"
                                src={`/api/videos/${video.id}/download?variant=video`}
                              />
                            ) : (
                              <div className="rounded border border-slate-800/60 bg-slate-900/60 px-3 py-2 text-xs text-slate-300">
                                Load a preview to stream it in this browser.
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {authState.type !== "server" && !previewUrl ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => loadPreview(video.id)}
                                disabled={isLoadingHistory}
                              >
                                {isLoadingHistory ? "Loading..." : "Load preview"}
                              </Button>
                            ) : null}
                            <Button size="sm" onClick={() => downloadVideo(video.id)} disabled={isLoadingHistory}>
                              {isLoadingHistory ? "Preparing..." : "Download"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-slate-400 hover:text-slate-200"
                              onClick={() => forgetVideo(video.id)}
                            >
                              Remove from history
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-slate-400 hover:text-slate-200"
                            onClick={() => forgetVideo(video.id)}
                          >
                            Remove from history
                          </Button>
                        </div>
                      )}

                      {video.expiresAt ? (
                        <p className="mt-2 text-xs text-slate-500">
                          Download links expire {formatDate(video.expiresAt)}. Generate again if it becomes unavailable.
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <footer className="pb-10 text-center text-xs text-slate-500">
          Your prompts and video IDs stay in this browser. Videos stream from OpenAI and are not stored on this server.
        </footer>
      </div>
    </div>
  );
}

export default App;
