import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '@daymark/database';

export interface MobileUserProfile {
  id: string;
  email: string;
  isDemo?: boolean;
}

interface MobileAuthContextType {
  user: MobileUserProfile | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password?: string) => Promise<void>;
  signUp: (email: string, password?: string) => Promise<void>;
  signInAsDemo: () => void;
  signOut: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextType | undefined>(undefined);

const DEMO_USER_KEY = 'daymark_mobile_demo_user';

export const MobileAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MobileUserProfile | null>(null);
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
          AsyncStorage.getItem(DEMO_USER_KEY).then((saved) => {
            if (saved) setUser(JSON.parse(saved));
          });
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
          AsyncStorage.getItem(DEMO_USER_KEY).then((saved) => {
            setUser(saved ? JSON.parse(saved) : null);
          });
        }
        setLoading(false);
      });

      return () => {
        subscription.unsubscribe();
      };
    } else {
      AsyncStorage.getItem(DEMO_USER_KEY).then((saved) => {
        if (saved) {
          setUser(JSON.parse(saved));
        } else {
          const defaultDemo: MobileUserProfile = {
            id: 'user_daymark_default',
            email: 'journal@daymark.app',
            isDemo: true
          };
          AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(defaultDemo));
          setUser(defaultDemo);
        }
        setLoading(false);
      });
    }
  }, [supabase]);

  const signIn = async (email: string, password?: string) => {
    if (supabase && password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else {
      const demoUser: MobileUserProfile = {
        id: 'user_mobile_' + Date.now().toString(36),
        email,
        isDemo: true
      };
      await AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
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

  const signInAsDemo = async () => {
    const demoUser: MobileUserProfile = {
      id: 'user_daymark_default',
      email: 'journal@daymark.app',
      isDemo: true
    };
    await AsyncStorage.setItem(DEMO_USER_KEY, JSON.stringify(demoUser));
    setUser(demoUser);
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    await AsyncStorage.removeItem(DEMO_USER_KEY);
    setUser(null);
  };

  return (
    <MobileAuthContext.Provider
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
    </MobileAuthContext.Provider>
  );
};

export const useMobileAuth = () => {
  const context = useContext(MobileAuthContext);
  if (!context) {
    throw new Error('useMobileAuth must be used within MobileAuthProvider');
  }
  return context;
};

