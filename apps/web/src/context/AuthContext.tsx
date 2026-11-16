import React, { createContext, useContext, useEffect, useState } from 'react';
import { getSupabaseClient } from '@daymark/database';

export interface UserProfile {
  id: string;
  email: string;
  isDemo?: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password?: string) => Promise<void>;
  signUp: (email: string, password?: string) => Promise<void>;
  signInAsDemo: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_USER_STORAGE_KEY = 'daymark_demo_user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const supabase = getSupabaseClient();
  const isConfigured = !!supabase;

  useEffect(() => {
    if (supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || 'user@daymark.app',
            isDemo: false
          });
        } else {
          // Check if local demo user is logged in
          const savedDemo = localStorage.getItem(DEMO_USER_STORAGE_KEY);
          if (savedDemo) {
            setUser(JSON.parse(savedDemo));
          }
        }
        setLoading(false);
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || 'user@daymark.app',
            isDemo: false
          });
        } else {
          const savedDemo = localStorage.getItem(DEMO_USER_STORAGE_KEY);
          setUser(savedDemo ? JSON.parse(savedDemo) : null);
        }
        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      // Local mode
      const savedDemo = localStorage.getItem(DEMO_USER_STORAGE_KEY);
      if (savedDemo) {
        setUser(JSON.parse(savedDemo));
      } else {
        // Auto sign in as demo user for instant out-of-the-box experience
        const defaultUser: UserProfile = {
          id: 'user_daymark_default',
          email: 'journal@daymark.app',
          isDemo: true
        };
        localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(defaultUser));
        setUser(defaultUser);
      }
      setLoading(false);
    }
  }, [supabase]);

  const signIn = async (email: string, password?: string) => {
    if (supabase && password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else {
      // Demo / simulated login
      const demoUser: UserProfile = {
        id: 'user_' + btoa(email).substring(0, 12).toLowerCase(),
        email,
        isDemo: true
      };
      localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
    }
  };

  const signUp = async (email: string, password?: string) => {
    if (supabase && password) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
    } else {
      await signIn(email, password);
    }
  };

  const signInAsDemo = () => {
    const demoUser: UserProfile = {
      id: 'user_daymark_default',
      email: 'journal@daymark.app',
      isDemo: true
    };
    localStorage.setItem(DEMO_USER_STORAGE_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(DEMO_USER_STORAGE_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured,
        signIn,
        signUp,
        signInAsDemo,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

