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
  const [accessLevel, setAccessLevel] = useState(null);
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

  const fetchAccessLevel = useCallback(async (userId) => {
    if (!userId) return;
    try {
      const { data } = await supabase.rpc('get_current_user_access_level');
      setAccessLevel(data || 'free');
    } catch {
      setAccessLevel('free');
    }
  }, []);

  const refreshUserProfile = useCallback((userId) => {
    fetchUserProfile(userId);
    fetchAccessLevel(userId);
  }, [fetchUserProfile, fetchAccessLevel]);

  useEffect(() => {
    firstsavvy.auth.getSession()
      .then((session) => {
        const u = session?.user || null;
        setUser(u);
        if (u?.id) {
          fetchUserProfile(u.id);
          fetchAccessLevel(u.id);
        }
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
      if (u?.id) {
        fetchUserProfile(u.id);
        fetchAccessLevel(u.id);
      } else {
        setUserProfile(null);
        setAccessLevel(null);
      }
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
    accessLevel,
    isAdmin: accessLevel === 'admin',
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
      setAccessLevel(null);
    }
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
