import type { RadioAnnouncement, RadioStation } from "../sim/radio";

export type RadioPlaybackState = "idle" | "loading" | "playing" | "error";

/**
 * Haqiqiy jonli o‘zbek radiolari + VoiceLab.uz o‘zbekcha suxandon audio dvigateli.
 * Web Audio faqat muloyim do‘kon jingli uchun ishlatiladi; musiqa esa HTML5 <audio>
 * orqali to‘g‘ridan-to‘g‘ri yuqori sifatda ijro etiladi (CORS cheklovlarisiz).
 */
class StoreRadioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private announcerEl: HTMLAudioElement | null = null;
  private announcerUrl: string | null = null;
  private chimeCtx: AudioContext | null = null;
  private volume = 0.55;
  private ducked = false;
  private rampTimer: number | null = null;
  private currentStation: RadioStation | null = null;
  private playbackState: RadioPlaybackState = "idle";
  private active = false;
  private speechToken = 0;
  private stateListener: ((state: RadioPlaybackState) => void) | null = null;
  private errorListener: ((station: RadioStation) => void) | null = null;
  private fallbackTimer: number | null = null;
  private watchdogTimer: number | null = null;

  public onStateChange(listener: ((state: RadioPlaybackState) => void) | null) {
    this.stateListener = listener;
  }

  public onStreamError(listener: ((station: RadioStation) => void) | null) {
    this.errorListener = listener;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getState(): RadioPlaybackState {
    return this.playbackState;
  }

  public getStation(): RadioStation | null {
    return this.currentStation;
  }

  private emitState(state: RadioPlaybackState) {
    this.playbackState = state;
    this.stateListener?.(state);
  }

  private clearWatchdog() {
    if (this.watchdogTimer !== null) {
      window.clearTimeout(this.watchdogTimer);
      this.watchdogTimer = null;
    }
  }

  private armWatchdog(station: RadioStation) {
    this.clearWatchdog();
    this.watchdogTimer = window.setTimeout(() => {
      if (!this.active || this.currentStation?.id !== station.id) return;
      if (this.playbackState !== "playing") {
        this.emitState("error");
        this.errorListener?.(station);
      }
    }, 6000);
  }

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = "auto";
      el.volume = this.volume;
      el.addEventListener("playing", () => {
        this.clearWatchdog();
        if (this.active) this.emitState("playing");
      });
      el.addEventListener("waiting", () => {
        if (this.active) this.emitState("loading");
      });
      el.addEventListener("error", () => {
        this.clearWatchdog();
        if (!this.active) return;
        this.emitState("error");
        if (this.currentStation) this.errorListener?.(this.currentStation);
      });
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private targetVolume(): number {
    return this.ducked ? Math.min(this.volume, this.duckLevel) : this.volume;
  }

  private duckLevel = 0.12;

  private rampVolumeTo(target: number, durationMs = 360) {
    const el = this.audioEl;
    if (!el) return;
    if (this.rampTimer !== null) {
      window.clearInterval(this.rampTimer);
      this.rampTimer = null;
    }
    const start = el.volume;
    const clampedTarget = Math.max(0, Math.min(1, target));
    const delta = clampedTarget - start;
    if (Math.abs(delta) < 0.01) {
      el.volume = clampedTarget;
      return;
    }
    const steps = Math.max(1, Math.round(durationMs / 30));
    let i = 0;
    this.rampTimer = window.setInterval(() => {
      i += 1;
      const t = Math.min(1, i / steps);
      if (this.audioEl) {
        this.audioEl.volume = Math.max(0, Math.min(1, start + delta * t));
      }
      if (t >= 1 && this.rampTimer !== null) {
        window.clearInterval(this.rampTimer);
        this.rampTimer = null;
      }
    }, 30);
  }

  public setVolume(next: number) {
    this.volume = Math.max(0, Math.min(1, next));
    this.rampVolumeTo(this.targetVolume(), 120);
    if (this.announcerEl) {
      this.announcerEl.volume = Math.min(1, this.volume * 1.15 + 0.08);
    }
  }

  public setDucked(ducked: boolean, level = 0.12) {
    this.ducked = ducked;
    this.duckLevel = level;
    this.rampVolumeTo(this.targetVolume(), ducked ? 300 : 600);
  }

  public playChime() {
    if (typeof window === "undefined") return;
    if (this.volume <= 0.001) return;
    try {
      if (!this.chimeCtx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        this.chimeCtx = new AudioCtor();
      }
      const ctx = this.chimeCtx;
      void ctx.resume();
      const notes = [659.25, 830.61, 987.77]; // E5 - G#5 - B5 iliq do‘kon jingli
      const start = ctx.currentTime + 0.02;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start + i * 0.12);
        gain.gain.setValueAtTime(0.0001, start + i * 0.12);
        gain.gain.linearRampToValueAtTime(0.14 * this.volume, start + i * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.12 + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start + i * 0.12);
        osc.stop(start + i * 0.12 + 0.5);
      });
    } catch {
      // Jingl ixtiyoriy
    }
  }

  public start(station: RadioStation): Promise<boolean> {
    const el = this.ensureAudio();
    if (!el) return Promise.resolve(false);
    const sameSrc = this.currentStation?.id === station.id && Boolean(el.getAttribute("src"));
    this.currentStation = station;
    this.active = true;
    if (sameSrc && !el.paused) {
      el.volume = this.targetVolume();
      this.emitState("playing");
      return Promise.resolve(true);
    }
    this.emitState("loading");
    if (!sameSrc) {
      el.src = station.streamUrl;
    }
    el.volume = this.targetVolume();
    this.armWatchdog(station);
    return el.play().then(
      () => {
        this.clearWatchdog();
        if (this.active && this.currentStation?.id === station.id) {
          this.emitState("playing");
        }
        return true;
      },
      (err: unknown) => {
        this.clearWatchdog();
        if (!this.active || this.currentStation?.id !== station.id) return false;
        const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
        if (name === "NotAllowedError") {
          this.emitState("idle");
          return false;
        }
        if (name === "AbortError") {
          return false;
        }
        // Kodek yoki tarmoq xatosi (masalan, AAC+ qo‘llab-quvvatlanmasa) — keyingi stansiyaga o‘tamiz.
        this.emitState("error");
        this.errorListener?.(station);
        return false;
      },
    );
  }

  public setStation(station: RadioStation): Promise<boolean> {
    this.currentStation = station;
    if (!this.active) return Promise.resolve(false);
    const el = this.ensureAudio();
    if (!el) return Promise.resolve(false);
    this.emitState("loading");
    el.src = station.streamUrl;
    el.volume = this.targetVolume();
    this.armWatchdog(station);
    return el.play().then(
      () => {
        this.clearWatchdog();
        if (this.active && this.currentStation?.id === station.id) {
          this.emitState("playing");
        }
        return true;
      },
      (err: unknown) => {
        this.clearWatchdog();
        if (!this.active || this.currentStation?.id !== station.id) return false;
        const name = err && typeof err === "object" && "name" in err ? String(err.name) : "";
        if (name === "AbortError") return false;
        this.emitState("error");
        this.errorListener?.(station);
        return false;
      },
    );
  }

  public stop() {
    this.active = false;
    this.clearWatchdog();
    if (this.rampTimer !== null) {
      window.clearInterval(this.rampTimer);
      this.rampTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute("src");
      this.audioEl.load();
    }
    this.stopSpeech();
    this.emitState("idle");
  }

  private clearAnnouncerUrl() {
    if (this.announcerUrl) {
      URL.revokeObjectURL(this.announcerUrl);
      this.announcerUrl = null;
    }
  }

  public stopSpeech() {
    this.speechToken += 1;
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.announcerEl) {
      this.announcerEl.pause();
      this.announcerEl.removeAttribute("src");
      this.announcerEl = null;
    }
    this.clearAnnouncerUrl();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech errors
      }
    }
    this.setDucked(false);
  }

  private tickTimer: number | null = null;

  private playBase64Wav(base64: string, token: number, onEnded: () => void) {
    try {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: "audio/wav" });
      this.clearAnnouncerUrl();
      const url = URL.createObjectURL(blob);
      this.announcerUrl = url;

      const el = new Audio(url);
      el.volume = Math.min(1, Math.max(0.28, this.volume * 1.15 + 0.1));
      this.announcerEl = el;

      const finish = () => {
        if (this.speechToken !== token) return;
        this.announcerEl = null;
        this.clearAnnouncerUrl();
        onEnded();
      };

      el.addEventListener("ended", finish, { once: true });
      el.addEventListener("error", finish, { once: true });

      void el.play().catch(finish);
    } catch {
      if (this.speechToken === token) onEnded();
    }
  }

  /**
   * Do‘kon suxandonini kamida 30 soniya efirga chiqaradi: musiqa ovozini muloyim
   * pasaytiradi, jingl chaladi, VoiceLab.uz WAV ovozini (yoki zaxira o‘zbek ovozini)
   * o‘qiydi va vaqt ham, ovoz ham tugagach musiqani yana ko‘taradi.
   */
  public async announce(
    announcement: RadioAnnouncement,
    speakEnabled: boolean,
    fetchVoiceAudio: () => Promise<string | null>,
    onDone: () => void,
    options?: { minDurationMs?: number; onTick?: (secondsLeft: number) => void },
  ) {
    this.stopSpeech();
    const token = this.speechToken;
    const minDurationMs = options?.minDurationMs ?? 30_000;
    const startedAt = Date.now();
    let timerDone = minDurationMs <= 0;
    let voiceDone = !speakEnabled;
    let finalized = false;

    const tryFinish = () => {
      if (finalized || this.speechToken !== token) return;
      if (timerDone && voiceDone) {
        finalized = true;
        if (this.tickTimer !== null) {
          window.clearInterval(this.tickTimer);
          this.tickTimer = null;
        }
        options?.onTick?.(0);
        this.setDucked(false);
        onDone();
      }
    };

    this.setDucked(true, 0.38);
    this.playChime();

    if (!timerDone) {
      options?.onTick?.(Math.ceil(minDurationMs / 1000));
      this.tickTimer = window.setInterval(() => {
        if (this.speechToken !== token) return;
        const left = Math.max(0, Math.ceil((minDurationMs - (Date.now() - startedAt)) / 1000));
        options?.onTick?.(left);
        if (left <= 0 && this.tickTimer !== null) {
          window.clearInterval(this.tickTimer);
          this.tickTimer = null;
          timerDone = true;
          tryFinish();
        }
      }, 500);
      this.fallbackTimer = window.setTimeout(() => {
        timerDone = true;
        tryFinish();
      }, minDurationMs + 100);
    }

    if (speakEnabled) {
      const audioBase64 = await fetchVoiceAudio().catch(() => null);
      if (this.speechToken !== token) return;
      if (audioBase64) {
        this.setDucked(true, 0.12);
        this.playBase64Wav(audioBase64, token, () => {
          voiceDone = true;
          tryFinish();
        });
        return;
      }

      // Zaxira: brauzerda sof o‘zbek ovozi o‘rnatilgan bo‘lsa undan foydalanamiz.
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          const voices = window.speechSynthesis.getVoices();
          const uzVoice = voices.find((v) => v.lang.toLowerCase().startsWith("uz"));
          if (uzVoice) {
            this.setDucked(true, 0.12);
            const utter = new SpeechSynthesisUtterance(announcement.text);
            utter.voice = uzVoice;
            utter.lang = uzVoice.lang;
            utter.rate = 0.94;
            const onSpeechEnd = () => {
              if (this.speechToken !== token) return;
              voiceDone = true;
              tryFinish();
            };
            utter.onend = onSpeechEnd;
            utter.onerror = onSpeechEnd;
            window.speechSynthesis.speak(utter);
            return;
          }
        } catch {
          // Matn + jingl bilan 30 soniyalik efirni davom ettiramiz
        }
      }

      voiceDone = true;
      tryFinish();
    }
  }
}

export const radioEngine = new StoreRadioEngine();
