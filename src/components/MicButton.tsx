"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { Button } from "./ui/button";

type Props = {
  onTranscript: (text: string) => void;
  onError?: (error: string) => void;
  disabled?: boolean;
};

export function MicButton({ onTranscript, onError, disabled }: Props) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      timerRef.current && clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        void handleStop(recorder.mimeType || mime || "audio/webm");
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      setElapsed(0);
      timerRef.current = setInterval(() => setElapsed((e) => e + 1), 1000);
    } catch (e) {
      onError?.(
        "Impossible d'accéder au micro. Vérifie l'autorisation du navigateur.",
      );
      console.error(e);
    }
  }

  async function handleStop(mime: string) {
    timerRef.current && clearInterval(timerRef.current);
    setRecording(false);
    setProcessing(true);
    try {
      const blob = new Blob(chunksRef.current, { type: mime });
      const ext = mime.includes("mp4") ? "m4a" : "webm";
      const fd = new FormData();
      fd.append("audio", blob, `rec.${ext}`);
      const r = await fetch("/api/transcribe", { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Échec transcription");
      if (data.transcript) onTranscript(data.transcript);
      else onError?.("Transcription vide.");
    } catch (e) {
      onError?.(e instanceof Error ? e.message : String(e));
    } finally {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setProcessing(false);
    }
  }

  function stop() {
    recorderRef.current?.stop();
  }

  if (processing) {
    return (
      <Button
        type="button"
        variant="outline"
        size="icon"
        disabled
        title="Transcription en cours…"
      >
        <Loader2 className="h-4 w-4 animate-spin" />
      </Button>
    );
  }

  if (recording) {
    return (
      <Button
        type="button"
        variant="destructive"
        size="default"
        onClick={stop}
        className="gap-2"
        title="Cliquer pour arrêter"
      >
        <span className="relative inline-flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 animate-ping" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
        </span>
        <span className="font-mono tabular-nums text-xs">
          {String(Math.floor(elapsed / 60)).padStart(2, "0")}:
          {String(elapsed % 60).padStart(2, "0")}
        </span>
        <Square className="h-3.5 w-3.5" fill="currentColor" />
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={start}
      disabled={disabled}
      title="Dicter (whisper.cpp local)"
    >
      <Mic className="h-4 w-4" />
    </Button>
  );
}
