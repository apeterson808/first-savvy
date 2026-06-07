import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { firstsavvy } from '@/api/firstsavvyClient';
import { supabase } from '@/api/supabaseClient';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(null);

  const fetchUserProfile = useCallback(async (userId) => {
    if (!userId) return;
    const { data } = await supabase
      .from('user_settings')
      .select('id, first_name, last_name, display_name, avatar_url, email')
      .eq('id', userId)
      .maybeSingle();
    setUserProfile(data || null);
  }, []);

  const refreshUserProfile = useCallback((userId) => {
    fetchUserProfile(userId);
  }, [fetchUserProfile]);

  useEffect(() => {
    firstsavvy.auth.getSession()
      .then((session) => {
        const u = session?.user || null;
        setUser(u);
        if (u?.id) fetchUserProfile(u.id);
        setLoading(false);
        setConnectionError(null);
      })
      .catch((error) => {
        setUser(null);
        setLoading(false);
        setConnectionError(error.message || 'Unable to connect to Supabase');
      });

    const subscription = firstsavvy.auth.onAuthStateChange((event, session) => {
      const u = session?.user || null;
      setUser(u);
      if (u?.id) fetchUserProfile(u.id);
      else setUserProfile(null);
    });

    return () => {
      if (subscription?.data?.subscription) {
        subscription.data.subscription.unsubscribe();
      }
    };
  }, [fetchUserProfile]);

  const value = {
    user,
    userProfile,
    refreshUserProfile,
    loading,
    connectionError,
    signUp: async (email, password, meta) => {
      try {
        const data = await firstsavvy.auth.signUp(email, password, typeof meta === 'string' ? { firstName: meta } : meta);
        return { user: data.user, error: null };
      } catch (error) {
        return { user: null, error };
      }
    },
    signOut: async () => {
      sessionStorage.removeItem('viewingChildProfile');
      await firstsavvy.auth.signOut();
      setUser(null);
      setUserProfile(null);
    }
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
