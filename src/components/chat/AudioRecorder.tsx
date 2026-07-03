import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Trash2, Send, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

interface AudioRecorderProps {
  disabled?: boolean;
  onRecorded: (blob: Blob, mime: string) => Promise<void> | void;
}

export function AudioRecorder({ onRecorded, disabled }: AudioRecorderProps) {
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    if (timerRef.current) window.clearInterval(timerRef.current);
  }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus") ? "audio/webm;codecs=opus" : "audio/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setSeconds(0);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (e: any) {
      toast({ title: "Microfone indisponível", description: e?.message, variant: "destructive" });
    }
  };

  const stop = (send: boolean) => {
    const rec = recRef.current;
    if (!rec) return;
    rec.onstop = async () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
      setRecording(false);
      if (!send) { chunksRef.current = []; return; }
      const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
      chunksRef.current = [];
      setSending(true);
      try { await onRecorded(blob, rec.mimeType || "audio/webm"); }
      finally { setSending(false); setSeconds(0); }
    };
    rec.stop();
  };

  if (!recording) {
    return (
      <Button type="button" size="icon" variant="ghost" disabled={disabled || sending} onClick={start} title="Gravar áudio">
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
      </Button>
    );
  }

  const m = Math.floor(seconds / 60), s = seconds % 60;
  return (
    <div className="flex items-center gap-1 bg-destructive/10 rounded-md px-2">
      <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
      <span className="text-xs tabular-nums">{m}:{s.toString().padStart(2, "0")}</span>
      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => stop(false)} title="Cancelar">
        <Trash2 className="h-4 w-4" />
      </Button>
      <Button type="button" size="icon" variant="default" className="h-7 w-7" onClick={() => stop(true)} title="Enviar">
        <Send className="h-4 w-4" />
      </Button>
    </div>
  );
}
