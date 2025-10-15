import { useState, useEffect } from 'react';

interface AuthState {
  authenticated: boolean;
  sessionId: string | null;
  useServerKey: boolean;
}

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    sessionId: null,
    useServerKey: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing session
    const sessionId = localStorage.getItem('sessionId');
    if (sessionId) {
      validateSession(sessionId);
    } else {
      setLoading(false);
    }
  }, []);

  async function validateSession(sessionId: string) {
    try {
      const response = await fetch('/api/session', {
        headers: {
          'x-session-id': sessionId,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.valid) {
          setAuthState({
            authenticated: true,
            sessionId,
            useServerKey: data.useServerKey,
          });
        } else {
          localStorage.removeItem('sessionId');
        }
      } else {
        localStorage.removeItem('sessionId');
      }
    } catch (error) {
      console.error('Error validating session:', error);
      localStorage.removeItem('sessionId');
    } finally {
      setLoading(false);
    }
  }

  async function login(password?: string, apiKey?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password, apiKey }),
      });

      if (!response.ok) {
        const data = await response.json();
        return { success: false, error: data.error || 'Authentication failed' };
      }

      const data = await response.json();
      localStorage.setItem('sessionId', data.sessionId);
      setAuthState({
        authenticated: true,
        sessionId: data.sessionId,
        useServerKey: data.useServerKey,
      });

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async function logout() {
    if (authState.sessionId) {
      try {
        await fetch('/api/logout', {
          method: 'POST',
          headers: {
            'x-session-id': authState.sessionId,
          },
        });
      } catch (error) {
        console.error('Error logging out:', error);
      }
    }

    localStorage.removeItem('sessionId');
    setAuthState({
      authenticated: false,
      sessionId: null,
      useServerKey: false,
    });
  }

  return {
    ...authState,
    loading,
    login,
    logout,
  };
}
