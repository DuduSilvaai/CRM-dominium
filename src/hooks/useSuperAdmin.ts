import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useState } from "react";

export function useSuperAdmin() {
  const { user } = useAuth();
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setIsSuperAdmin(false);
      setLoading(false);
      return;
    }

    const check = async () => {
      try {
        const { data, error } = await supabase.rpc("is_platform_admin", {
          _user_id: user.id,
        });
        if (!error) {
          setIsSuperAdmin(!!data);
        }
      } catch {
        setIsSuperAdmin(false);
      } finally {
        setLoading(false);
      }
    };

    check();
  }, [user?.id]);

  return { isSuperAdmin, loading };
}
