import { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '@/api/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    // Check if user is logged in (from localStorage or API)
    const checkAuth = async () => {
      try {
        setIsLoadingPublicSettings(true);
        setIsLoadingAuth(true);

        // Simulate checking auth status
        const savedUser = localStorage.getItem('user');
        if (savedUser && apiClient.getToken()) {
          setUser(JSON.parse(savedUser));
        } else {
          // Not registered error
          setAuthError({ type: 'user_not_registered' });
        }
      } catch (err) {
        setAuthError({ type: 'auth_error', message: err.message });
      } finally {
        setIsLoadingPublicSettings(false);
        setIsLoadingAuth(false);
      }
    };

    checkAuth();
  }, []);

  useEffect(() => {
    const endSession = () => {
      setUser(null);
      setAuthError(null);
      window.location.replace('/login');
    };
    window.addEventListener('vitality-session-ended', endSession);
    return () => window.removeEventListener('vitality-session-ended', endSession);
  }, []);

  const register = async (email, password) => {
    try {
      setIsLoadingAuth(true);

      // Call API to register
      const response = await apiClient.entities.User.register(email, password, email.split('@')[0]);

      // Store user data
      const sessionData = { id: response.user.id, email: response.user.email, name: response.user.name };
      setUser(sessionData);
      localStorage.setItem('user', JSON.stringify(sessionData));
      setAuthError(null);
      return sessionData;
    } catch (err) {
      setAuthError({ type: 'auth_error', message: err.message });
      throw err;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const login = async (email, password) => {
    try {
      setIsLoadingAuth(true);

      // Call API to login
      const response = await apiClient.entities.User.login(email, password);

      // Store user data and token
      const sessionData = { id: response.user.id, email: response.user.email, name: response.user.name };
      setUser(sessionData);
      localStorage.setItem('user', JSON.stringify(sessionData));
      setAuthError(null);
      return sessionData;
    } catch (err) {
      setAuthError({ type: 'auth_error', message: err.message });
      throw err;
    } finally {
      setIsLoadingAuth(false);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('user');
    apiClient.clearToken();
    setAuthError(null);
  };

  const navigateToLogin = () => {
    // Redirect to login page - implement based on your routing
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{
      user,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      login,
      register,
      logout,
      navigateToLogin,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
