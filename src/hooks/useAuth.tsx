import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

// Local fallback user when Supabase is unreachable (offline / project paused)
const LOCAL_USER = {
  id: "local-practitioner",
  email: "local@biolens.local",
  app_metadata: {},
  user_metadata: {},
  aud: "authenticated",
  created_at: "",
} as unknown as User;

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let resolved = false;

    // Timeout: if Supabase doesn't respond in 3s, fall back to local user
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        setUser(LOCAL_USER);
        setLoading(false);
      }
    }, 3000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
      }
      setUser(session?.user ?? LOCAL_USER);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
      }
      setUser(session?.user ?? LOCAL_USER);
      setLoading(false);
    }).catch(() => {
      if (!resolved) {
        resolved = true;
        clearTimeout(timer);
        setUser(LOCAL_USER);
        setLoading(false);
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    try { await supabase.auth.signOut(); } catch { /* offline */ }
    setUser(null);
  };

  return { user, loading, signOut };
}
