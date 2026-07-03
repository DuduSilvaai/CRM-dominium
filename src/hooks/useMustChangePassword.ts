import { useAuth } from "@/contexts/AuthContext";

export function useMustChangePassword() {
  const { mustChangePassword, mustChangePasswordLoaded, refreshMustChangePassword } = useAuth();
  return {
    mustChange: mustChangePassword,
    loading: !mustChangePasswordLoaded,
    refresh: refreshMustChangePassword,
  };
}
