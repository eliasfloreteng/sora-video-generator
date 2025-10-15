import { useState, useEffect } from 'react';

interface AuthState {
  authenticated: boolean;
  token: string | null;
  useServerKey: boolean;
}

export function useAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    authenticated: false,
    token: null,
    useServerKey: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing token
    const token = localStorage.getItem('auth_token');
    if (token) {
      validateToken(token);
    } else {
      setLoading(false);
    }
  }, []);

  async function validateToken(token: string) {
    try {
      const response = await fetch('/api/session', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.valid) {
          setAuthState({
            authenticated: true,
            token,
            useServerKey: data.useServerKey,
          });
        } else {
          localStorage.removeItem('auth_token');
        }
      } else {
        localStorage.removeItem('auth_token');
      }
    } catch (error) {
      console.error('Error validating token:', error);
      localStorage.removeItem('auth_token');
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
      localStorage.setItem('auth_token', data.token);
      setAuthState({
        authenticated: true,
        token: data.token,
        useServerKey: data.useServerKey,
      });

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  }

  async function logout() {
    try {
      // Call logout endpoint (though it's a no-op with JWT)
      await fetch('/api/logout', {
        method: 'POST',
      });
    } catch (error) {
      console.error('Error logging out:', error);
    }

    localStorage.removeItem('auth_token');
    setAuthState({
      authenticated: false,
      token: null,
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
