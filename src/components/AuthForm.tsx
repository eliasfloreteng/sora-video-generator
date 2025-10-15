import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface AuthFormProps {
  onLogin: (password?: string, apiKey?: string) => Promise<{ success: boolean; error?: string }>;
}

export function AuthForm({ onLogin }: AuthFormProps) {
  const [mode, setMode] = useState<'password' | 'apikey'>('password');
  const [password, setPassword] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result = await onLogin(
        mode === 'password' ? password : undefined,
        mode === 'apikey' ? apiKey : undefined
      );

      if (!result.success) {
        setError(result.error || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">Sora 2 Video Generator</CardTitle>
          <CardDescription>
            Enter the access password or provide your own OpenAI API key
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Button
              type="button"
              variant={mode === 'password' ? 'default' : 'outline'}
              onClick={() => setMode('password')}
              className="flex-1"
            >
              Password
            </Button>
            <Button
              type="button"
              variant={mode === 'apikey' ? 'default' : 'outline'}
              onClick={() => setMode('apikey')}
              className="flex-1"
            >
              API Key
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'password' ? (
              <div className="space-y-2">
                <Label htmlFor="password">Access Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter access password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  disabled={loading}
                  required
                />
                <p className="text-sm text-muted-foreground">
                  Use the server's shared API key
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="apikey">OpenAI API Key</Label>
                <Input
                  id="apikey"
                  type="password"
                  placeholder="sk-..."
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  disabled={loading}
                  required
                />
                <p className="text-sm text-muted-foreground">
                  Use your own OpenAI API key
                </p>
              </div>
            )}

            {error && (
              <div className="text-sm text-red-500 bg-red-50 p-3 rounded">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Authenticating...' : 'Continue'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
