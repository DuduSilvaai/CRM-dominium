import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Pause, Play, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface AudioMessageProps {
  url: string;
  variant: "in" | "out";
}

export function AudioMessage({ url, variant }: AudioMessageProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const a = new Audio(url);
    audioRef.current = a;
    a.preload = "metadata";
    a.addEventListener("loadedmetadata", () => setDuration(a.duration || 0));
    a.addEventListener("timeupdate", () => {
      setCurrent(a.currentTime);
      setProgress(a.duration ? (a.currentTime / a.duration) * 100 : 0);
    });
    a.addEventListener("ended", () => { setPlaying(false); setProgress(0); setCurrent(0); });
    a.addEventListener("waiting", () => setLoading(true));
    a.addEventListener("playing", () => setLoading(false));
    return () => { a.pause(); audioRef.current = null; };
  }, [url]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { setLoading(true); a.play().then(() => { setPlaying(true); setLoading(false); }).catch(() => setLoading(false)); }
  };

  const fmt = (s: number) => {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60), ss = Math.floor(s % 60);
    return `${m}:${ss.toString().padStart(2, "0")}`;
  };

  return (
    <div className={cn("flex items-center gap-2 min-w-[200px]")}>
      <Button
        type="button" size="icon" variant={variant === "out" ? "secondary" : "default"}
        className="h-8 w-8 shrink-0 rounded-full" onClick={toggle}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <div className="flex-1 min-w-0">
        <div className={cn("h-1.5 rounded-full overflow-hidden", variant === "out" ? "bg-primary-foreground/30" : "bg-muted")}>
          <div
            className={cn("h-full transition-all", variant === "out" ? "bg-primary-foreground" : "bg-primary")}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="text-[10px] mt-0.5 opacity-70">{fmt(current)} / {fmt(duration)}</div>
      </div>
    </div>
  );
}
