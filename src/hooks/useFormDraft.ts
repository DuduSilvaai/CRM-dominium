import { useEffect, useRef } from "react";
import { UseFormReturn, FieldValues } from "react-hook-form";
import { toast } from "sonner";

/**
 * Persists a react-hook-form's values to localStorage so the user
 * doesn't lose data when iOS Safari/PWA discards the tab in the background.
 *
 * - Restores draft on mount (if newer than maxAgeMs).
 * - Auto-saves (debounced) on every value change.
 * - Saves immediately on `pagehide` / `visibilitychange === hidden`.
 * - Caller is responsible for calling clearDraft() on successful submit/cancel.
 */
export function useFormDraft<T extends FieldValues>(
  key: string | null | undefined,
  form: UseFormReturn<T>,
  options: {
    enabled?: boolean;
    debounceMs?: number;
    maxAgeMs?: number;
    showRestoreToast?: boolean;
  } = {}
) {
  const {
    enabled = true,
    debounceMs = 500,
    maxAgeMs = 1000 * 60 * 60 * 24, // 24h
    showRestoreToast = true,
  } = options;

  const storageKey = key ? `draft:${key}` : null;
  const restoredRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore on mount
  useEffect(() => {
    if (!enabled || !storageKey || restoredRef.current) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      if (parsed.savedAt && Date.now() - parsed.savedAt > maxAgeMs) {
        localStorage.removeItem(storageKey);
        return;
      }
      if (parsed.values) {
        form.reset(parsed.values, { keepDefaultValues: true });
        restoredRef.current = true;
        if (showRestoreToast) {
          toast.info("Rascunho restaurado", {
            description: "Continuamos de onde você parou.",
          });
        }
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, enabled]);

  // Debounced auto-save on changes
  useEffect(() => {
    if (!enabled || !storageKey) return;
    const sub = form.watch((values) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        try {
          localStorage.setItem(
            storageKey,
            JSON.stringify({ savedAt: Date.now(), values })
          );
        } catch {
          // quota or serialization error; ignore
        }
      }, debounceMs);
    });
    return () => {
      sub.unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [form, storageKey, enabled, debounceMs]);

  // Flush immediately when page is being hidden (iOS Safari may discard the tab)
  useEffect(() => {
    if (!enabled || !storageKey) return;
    const flush = () => {
      try {
        const values = form.getValues();
        localStorage.setItem(
          storageKey,
          JSON.stringify({ savedAt: Date.now(), values })
        );
      } catch {
        // ignore
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [form, storageKey, enabled]);

  const clearDraft = () => {
    if (!storageKey) return;
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  return { clearDraft };
}
