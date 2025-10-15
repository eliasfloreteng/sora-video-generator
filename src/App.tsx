import { useState } from 'react';
import { AuthForm } from './components/AuthForm';
import { VideoGenerationForm } from './components/VideoGenerationForm';
import { VideoList } from './components/VideoList';
import { Button } from './components/ui/button';
import { useAuth } from './hooks/useAuth';
import { useVideoStorage } from './hooks/useVideoStorage';
import { Loader2, LogOut } from 'lucide-react';
import './index.css';

export function App() {
  const { authenticated, sessionId, useServerKey, loading, login, logout } = useAuth();
  const { videoIds, addVideoId, removeVideoId } = useVideoStorage();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!authenticated) {
    return <AuthForm onLogin={login} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto p-4 md:p-8 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Sora 2 Video Generator</h1>
            <p className="text-muted-foreground mt-1">
              {useServerKey ? 'Using server API key' : 'Using your API key'}
            </p>
          </div>
          <Button variant="outline" onClick={logout} className="gap-2">
            <LogOut className="w-4 h-4" />
            Logout
          </Button>
        </div>

        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <VideoGenerationForm
              sessionId={sessionId!}
              onVideoCreated={addVideoId}
            />
          </div>
          <div>
            <VideoList
              sessionId={sessionId!}
              videoIds={videoIds}
              onRemoveVideo={removeVideoId}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
