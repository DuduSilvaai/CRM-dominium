import { supabase } from "@/integrations/supabase/client";

// media_url format: "storage://bucket/path|mime|filename" OR a plain URL
export interface ResolvedMedia {
  url: string;
  mime?: string;
  filename?: string;
}

const cache = new Map<string, { url: string; exp: number }>();

export function parseMediaUrl(media_url?: string | null): { bucket?: string; path?: string; mime?: string; filename?: string; directUrl?: string } {
  if (!media_url) return {};
  if (!media_url.startsWith("storage://")) return { directUrl: media_url };
  const [loc, mime, filename] = media_url.replace("storage://", "").split("|");
  const slash = loc.indexOf("/");
  if (slash < 0) return {};
  return { bucket: loc.slice(0, slash), path: loc.slice(slash + 1), mime, filename };
}

export async function resolveMediaUrl(media_url?: string | null): Promise<ResolvedMedia | null> {
  if (!media_url) return null;
  const parsed = parseMediaUrl(media_url);
  if (parsed.directUrl) return { url: parsed.directUrl };
  if (!parsed.bucket || !parsed.path) return null;
  const key = `${parsed.bucket}/${parsed.path}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.exp > now + 30_000) return { url: hit.url, mime: parsed.mime, filename: parsed.filename };
  const { data, error } = await supabase.storage.from(parsed.bucket).createSignedUrl(parsed.path, 60 * 60);
  if (error || !data?.signedUrl) return null;
  cache.set(key, { url: data.signedUrl, exp: now + 60 * 60 * 1000 });
  return { url: data.signedUrl, mime: parsed.mime, filename: parsed.filename };
}
