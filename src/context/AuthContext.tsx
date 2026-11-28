import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { StaffProfile } from '@/types';

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: StaffProfile | null;
  loading: boolean;
  needsSetup: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  async function loadProfile(uid: string) {
    const { data } = await supabase
      .from('staff_profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();
    if (data) {
      setProfile(data as StaffProfile);
      setNeedsSetup(false);
    } else {
      setProfile(null);
      const { count } = await supabase
        .from('staff_profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'ceo');
      setNeedsSetup(count === 0);
    }
  }

  async function checkSetupRequired() {
    const { count } = await supabase
      .from('staff_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'ceo');
    setNeedsSetup(count === 0);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        loadProfile(data.session.user.id).finally(() => setLoading(false));
      } else {
        checkSetupRequired().finally(() => setLoading(false));
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        loadProfile(sess.user.id).finally(() => setLoading(false));
      } else {
        setProfile(null);
        checkSetupRequired().finally(() => setLoading(false));
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setNeedsSetup(false);
  };

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  return (
    <AuthContext.Provider value={{ session, user, profile, loading, needsSetup, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
