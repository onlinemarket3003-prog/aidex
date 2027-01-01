import { useServerFn } from "@tanstack/react-start";
import { Loader2, Mic, Send, Square, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { transcribeOrder } from "@/lib/voice.functions";

import { stopSpeech } from "./sound";

const MAX_RECORDING_MS = 10_000;

type Status = "idle" | "starting" | "recording" | "thinking";

export function OrderPanel({
  touch,
  onCommand,
  onClose,
}: {
  touch: boolean;
  /** Buyruqni bajaradi va ekranda ko‘rsatiladigan javobni qaytaradi */
  onCommand: (text: string) => string;
  onClose: () => void;
}) {
  const transcribe = useServerFn(transcribeOrder);
  const [status, setStatus] = useState<Status>("idle");
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [typed, setTyped] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);

  const run = useCallback(
    (text: string) => {
      setHeard(text);
      setReply(onCommand(text));
    },
    [onCommand],
  );
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = useCallback(async () => {
    setHeard("");
    setReply("");
    setStatus("starting");
    stopSpeech();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setStatus("idle");
      setReply("Mikrofonga ruxsat berilmadi. Buyurtmani pastga yozib yuboring.");
      return;
    }
    if (!alive.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const media = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const timer = window.setTimeout(
      () => media.state === "recording" && media.stop(),
      MAX_RECORDING_MS,
    );
    media.ondataavailable = (e) => chunks.push(e.data);
    media.onstop = async () => {
      window.clearTimeout(timer);
      stream.getTracks().forEach((t) => t.stop());
      if (!alive.current) return;
      const type = media.mimeType.split(";")[0] || "audio/webm";
      const file = new File(chunks, `buyurtma.${type.includes("mp4") ? "mp4" : "webm"}`, { type });
      if (file.size < 1024) {
        setStatus("idle");
        setReply("Juda qisqa bo‘ldi, yana bir bor ayting.");
        return;
      }
      setStatus("thinking");
      const form = new FormData();
      form.set("audio", file);
      try {
        const result = await transcribe({ data: form });
        if (!alive.current) return;
        if (result.error) setReply(result.error);
        else runRef.current(result.text);
      } catch {
        setReply("Ovoz yuborilmadi. Internetni tekshirib, qayta urinib ko‘ring.");
      }
      setStatus("idle");
    };
    recorder.current = media;
    media.start();
    setStatus("recording");
  }, [transcribe]);

  // Panel ochilishi bilan tinglay boshlaydi.
  useEffect(() => {
    alive.current = true;
    const timer = window.setTimeout(() => void start(), 0);
    return () => {
      alive.current = false;
      window.clearTimeout(timer);
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, [start]);

  const message = {
    idle: "Mikrofonni bosib ayting: «Ikkita olma va bitta non olib keling»",
    starting: "Mikrofon yoqilyapti…",
    recording: "Eshityapman… tugatgach to‘xtating",
    thinking: "Tushunyapman…",
  }[status];

  return (
    <section
      aria-label="Sotuvchiga buyurtma"
      className={`pointer-events-auto absolute left-1/2 w-[min(94vw,26rem)] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 rounded-3xl bg-card p-4 shadow-2xl ${touch ? "bottom-[calc(9.5rem_+_env(safe-area-inset-bottom))]" : "bottom-24"}`}
    >
      <div className="flex items-start gap-3">
        <Button
          size="icon"
          className={`size-14 shrink-0 rounded-full ${status === "recording" ? "animate-pulse bg-tomato text-tomato-foreground hover:bg-tomato/90" : ""}`}
          aria-label={status === "recording" ? "Yozishni to‘xtatish" : "Gapirish"}
          disabled={status === "thinking" || status === "starting"}
          onClick={status === "recording" ? stop : () => void start()}
        >
          {status === "thinking" ? (
            <Loader2 className="size-6! animate-spin" />
          ) : status === "recording" ? (
            <Square className="size-5! fill-current" />
          ) : (
            <Mic className="size-6!" />
          )}
        </Button>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="text-sm text-muted-foreground">{heard ? `«${heard}»` : message}</p>
          {reply && <p className="mt-1 text-sm font-semibold">{reply}</p>}
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="shrink-0 rounded-full"
          aria-label="Buyurtma oynasini yopish"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!typed.trim()) return;
          run(typed.trim());
          setTyped("");
        }}
      >
        <Input
          value={typed}
          maxLength={200}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Yoki yozing: 2 ta sut"
          aria-label="Buyurtma matni"
          className="h-11 select-text rounded-full px-4"
        />
        <Button
          type="submit"
          size="icon"
          className="size-11 shrink-0 rounded-full"
          aria-label="Yuborish"
        >
          <Send />
        </Button>
      </form>
    </section>
  );
}
