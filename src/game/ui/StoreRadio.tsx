import { useServerFn } from "@tanstack/react-start";
import {
  ChevronDown,
  ChevronUp,
  Loader2,
  Megaphone,
  Pause,
  Play,
  Radio,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { getRadioNowPlaying, getVoiceLabVoices, speakAnnouncement } from "@/lib/voice.functions";

import type { AdminState } from "../sim/admin";
import { formatSum } from "../sim/catalog";
import {
  ANNOUNCER_DURATION_SECONDS,
  UZBEK_RADIO_STATIONS,
  buildRadioAnnouncements,
  buildRadioNewsBroadcast,
  type RadioAnnouncement,
} from "../sim/radio";
import { radioEngine, type RadioPlaybackState } from "./radioAudio";

const SONG_CHECK_INTERVAL_MS = 8_000;
const FALLBACK_BREAK_INTERVAL_MS = 165_000;
const MIN_ANNOUNCE_GAP_MS = 35_000;

type VoiceOption = { id: string; name: string };

export function StoreRadio({
  admin,
  hidden = false,
  autoStartSignal = 0,
}: {
  admin: AdminState;
  hidden?: boolean;
  /** Foydalanuvchi «Do‘konga kirish» ni bosganda oshiriladi — radio darhol ishga tushadi. */
  autoStartSignal?: number;
}) {
  const [playing, setPlaying] = useState(false);
  const [playbackState, setPlaybackState] = useState<RadioPlaybackState>("idle");
  const [expanded, setExpanded] = useState(false);
  const [stationIndex, setStationIndex] = useState(0);
  const [volume, setVolume] = useState(0.55);
  const [muted, setMuted] = useState(false);
  const [speakVoice, setSpeakVoice] = useState(true);
  const [activeTab, setActiveTab] = useState<"stations" | "promos" | "sets">("stations");
  const [currentAnnouncement, setCurrentAnnouncement] = useState<RadioAnnouncement | null>(null);
  const [announceSecondsLeft, setAnnounceSecondsLeft] = useState(0);
  const [nowPlaying, setNowPlaying] = useState<string | null>(null);
  const [voiceLabConfigured, setVoiceLabConfigured] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>("");

  const broadcastSlotRef = useRef(0);
  const lastTitleRef = useRef<string | null>(null);
  const lastAnnounceAtRef = useRef(0);
  const errorStreakRef = useRef(0);
  const handledAutoStartRef = useRef(0);
  const clipCacheRef = useRef(new Map<string, Promise<string | null>>());

  const speakFn = useServerFn(speakAnnouncement);
  const nowPlayingFn = useServerFn(getRadioNowPlaying);
  const voiceListFn = useServerFn(getVoiceLabVoices);

  const station = UZBEK_RADIO_STATIONS[stationIndex] ?? UZBEK_RADIO_STATIONS[0]!;
  const announcements = useMemo(() => buildRadioAnnouncements(admin), [admin]);

  useEffect(() => {
    let alive = true;
    void voiceListFn().then(
      (res) => {
        if (!alive) return;
        setVoiceLabConfigured(res.configured);
        setVoices(res.voices);
        if (res.voices[0]) setSelectedVoiceId((prev) => prev || res.voices[0]!.id);
      },
      () => {
        if (alive) setVoiceLabConfigured(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [voiceListFn]);

  const fetchClip = useCallback(
    (item: RadioAnnouncement): Promise<string | null> => {
      const voiceKey = selectedVoiceId || "default";
      const cacheKey = `${voiceKey}:${item.text}`;
      const cached = clipCacheRef.current.get(cacheKey);
      if (cached) return cached;
      const promise = speakFn({
        data: {
          payload: item.payload,
          ...(selectedVoiceId ? { voiceId: selectedVoiceId } : {}),
        },
      }).then(
        (res) => {
          setVoiceLabConfigured(res.configured);
          return res.audio;
        },
        () => null,
      );
      clipCacheRef.current.set(cacheKey, promise);
      void promise.then((data) => {
        if (!data) clipCacheRef.current.delete(cacheKey);
      });
      return promise;
    },
    [selectedVoiceId, speakFn],
  );

  const triggerNewsBroadcast = useCallback(
    (force = false, prevSong?: string | null) => {
      const now = Date.now();
      if (!force && now - lastAnnounceAtRef.current < MIN_ANNOUNCE_GAP_MS) return;
      lastAnnounceAtRef.current = now;

      const slot = broadcastSlotRef.current;
      broadcastSlotRef.current += 1;
      const item = buildRadioNewsBroadcast(admin, slot, prevSong);

      setCurrentAnnouncement(item);
      setAnnounceSecondsLeft(ANNOUNCER_DURATION_SECONDS);
      void radioEngine.announce(
        item,
        speakVoice,
        () => fetchClip(item),
        () => {
          setAnnounceSecondsLeft(0);
          setCurrentAnnouncement((prev) => (prev?.id === item.id ? null : prev));
        },
        {
          minDurationMs: ANNOUNCER_DURATION_SECONDS * 1000,
          onTick: (left) => setAnnounceSecondsLeft(left),
        },
      );
    },
    [admin, fetchClip, speakVoice],
  );

  const startStation = useCallback(
    (idx: number) => {
      const target = UZBEK_RADIO_STATIONS[idx];
      if (!target) return;
      setStationIndex(idx);
      setNowPlaying(null);
      lastTitleRef.current = null;
      radioEngine.setVolume(muted ? 0 : volume);
      setPlaying(true);
      void radioEngine.start(target).then((ok) => {
        if (!ok && radioEngine.getState() === "idle") setPlaying(false);
      });
    },
    [muted, volume],
  );

  const togglePlay = () => {
    if (playing) {
      radioEngine.stop();
      setPlaying(false);
      setCurrentAnnouncement(null);
      setAnnounceSecondsLeft(0);
      return;
    }
    errorStreakRef.current = 0;
    startStation(stationIndex);
  };

  const nextStation = useCallback(() => {
    const nextIdx = (stationIndex + 1) % UZBEK_RADIO_STATIONS.length;
    setStationIndex(nextIdx);
    setNowPlaying(null);
    lastTitleRef.current = null;
    errorStreakRef.current = 0;
    const next = UZBEK_RADIO_STATIONS[nextIdx];
    if (!next) return;
    if (playing) {
      void radioEngine.setStation(next);
    } else {
      startStation(nextIdx);
    }
  }, [playing, startStation, stationIndex]);

  const selectStation = (idx: number) => {
    errorStreakRef.current = 0;
    if (idx === stationIndex && playing) return;
    setStationIndex(idx);
    setNowPlaying(null);
    lastTitleRef.current = null;
    const next = UZBEK_RADIO_STATIONS[idx];
    if (!next) return;
    if (playing) {
      void radioEngine.setStation(next);
    } else {
      startStation(idx);
    }
  };

  // Radioning jonli holati va xatolikda avtomatik keyingi stansiyaga o‘tish.
  const stationIndexRef = useRef(stationIndex);
  useEffect(() => {
    stationIndexRef.current = stationIndex;
  }, [stationIndex]);

  const failoverToNext = useCallback(() => {
    if (errorStreakRef.current >= UZBEK_RADIO_STATIONS.length - 1) {
      radioEngine.stop();
      setPlaying(false);
      return;
    }
    errorStreakRef.current += 1;
    const nextIdx = (stationIndexRef.current + 1) % UZBEK_RADIO_STATIONS.length;
    stationIndexRef.current = nextIdx;
    setStationIndex(nextIdx);
    setNowPlaying(null);
    lastTitleRef.current = null;
    const fallback = UZBEK_RADIO_STATIONS[nextIdx];
    if (fallback) void radioEngine.setStation(fallback);
  }, []);

  useEffect(() => {
    radioEngine.onStateChange((state) => {
      setPlaybackState(state);
      if (state === "playing") errorStreakRef.current = 0;
    });
    radioEngine.onStreamError(() => failoverToNext());
    const currentState = radioEngine.getState();
    const currentStation = radioEngine.getStation();
    if (currentStation) {
      const idx = UZBEK_RADIO_STATIONS.findIndex((s) => s.id === currentStation.id);
      if (idx >= 0) {
        stationIndexRef.current = idx;
        setStationIndex(idx);
      }
    }
    if (radioEngine.isActive()) {
      setPlaying(true);
      setPlaybackState(currentState);
      if (currentState === "error") failoverToNext();
    }
    return () => {
      radioEngine.onStateChange(null);
      radioEngine.onStreamError(null);
    };
  }, [failoverToNext]);

  // «Do‘konga kirish» bosilishi bilan avtomatik haqiqiy o‘zbek xit radiosini yoqish.
  useEffect(() => {
    if (autoStartSignal > 0 && autoStartSignal !== handledAutoStartRef.current) {
      handledAutoStartRef.current = autoStartSignal;
      errorStreakRef.current = 0;
      if (radioEngine.isActive()) {
        const currentState = radioEngine.getState();
        setPlaying(true);
        setPlaybackState(currentState);
        radioEngine.setVolume(muted ? 0 : volume);
        if (currentState === "error") failoverToNext();
      } else {
        startStation(0);
      }
    }
  }, [autoStartSignal, failoverToNext, muted, startStation, volume]);

  useEffect(() => {
    radioEngine.setVolume(muted ? 0 : volume);
  }, [muted, volume]);

  const triggerRef = useRef(triggerNewsBroadcast);
  useEffect(() => {
    triggerRef.current = triggerNewsBroadcast;
  }, [triggerNewsBroadcast]);

  // Har bir qo‘shiq tugaganda (ICY StreamTitle o‘zgarganda) VoiceLab.uz suxandoni
  // do‘kon yangiliklari haqida 30 soniya sof o‘zbek tilida gapiradi.
  useEffect(() => {
    if (!playing) return;
    if (station.hasIcyMetadata) {
      let alive = true;
      const poll = () => {
        void nowPlayingFn({ data: { stationId: station.id } }).then(
          (res) => {
            if (!alive || !res.title) return;
            const prev = lastTitleRef.current;
            if (prev === res.title) return;
            lastTitleRef.current = res.title;
            setNowPlaying(res.title);
            if (prev) {
              triggerRef.current(false, prev);
            }
          },
          () => undefined,
        );
      };
      poll();
      const id = window.setInterval(poll, SONG_CHECK_INTERVAL_MS);
      return () => {
        alive = false;
        window.clearInterval(id);
      };
    }

    // ICY metama’lumoti bermaydigan stansiyalar uchun qo‘shiq davomiyligi bo‘yicha 30s tanaffus.
    const id = window.setInterval(() => triggerRef.current(false), FALLBACK_BREAK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [nowPlayingFn, playing, station.hasIcyMetadata, station.id]);

  const promoAnnouncements = announcements.filter((a) => a.kind === "aksiya");
  const subtitle = currentAnnouncement
    ? `Suxandon efirda · ${announceSecondsLeft > 0 ? `${announceSecondsLeft}s qoldi` : "Yakunlanmoqda"}`
    : playing
      ? playbackState === "loading"
        ? `${station.name} · Ulanmoqda…`
        : playbackState === "error"
          ? "Boshqa stansiyaga o‘tilmoqda…"
          : nowPlaying
            ? station.name
            : `${station.name} · ${station.quality}`
      : station.tagline;

  return (
    <aside
      aria-label="Aidex Radio"
      className={`pointer-events-auto fixed bottom-[calc(1rem_+_env(safe-area-inset-bottom))] left-3 z-20 w-[min(92vw,21rem)] overflow-hidden rounded-2xl border border-border/80 bg-card/94 shadow-xl backdrop-blur sm:bottom-5 sm:left-5 ${
        hidden ? "hidden" : ""
      }`}
    >
      {/* Live 30-second VoiceLab announcer ticker */}
      {currentAnnouncement && (
        <div className="flex items-start gap-2 border-b border-border/70 bg-primary px-3 py-2 text-primary-foreground">
          <Megaphone className="mt-0.5 size-3.5 shrink-0" />
          <div className="min-w-0 flex-1 text-[11px] leading-snug">
            <div className="mb-0.5 flex items-center justify-between gap-2">
              <span className="inline-block rounded bg-[#e9c98a] px-1.5 py-0.2 text-[9px] font-bold text-[#1b2622]">
                SUXANDON · {announceSecondsLeft > 0 ? `${announceSecondsLeft}s` : "30s"}
              </span>
              <span className="text-[9px] opacity-80">VoiceLab UZ</span>
            </div>
            <p className="max-h-20 overflow-y-auto font-medium">{currentAnnouncement.text}</p>
            {voiceLabConfigured === false && (
              <p className="mt-1 rounded bg-black/20 px-1.5 py-0.5 text-[9px] text-primary-foreground/95">
                Ovozli suxandon uchun Settings → Secrets ga VOICELAB_API_KEY qo‘shing.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Compact main control bar */}
      <div className="flex items-center gap-2 px-2.5 py-2">
        <Button
          size="icon"
          className={`size-9 shrink-0 rounded-full ${
            playing
              ? "bg-tomato text-tomato-foreground hover:bg-tomato/90"
              : "bg-primary text-primary-foreground hover:bg-primary/90"
          }`}
          aria-label={playing ? "Radioni to‘xtatish" : "Radioni yoqish"}
          onClick={togglePlay}
        >
          {playing && playbackState === "loading" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : playing ? (
            <Pause className="size-4" />
          ) : (
            <Play className="ml-0.5 size-4" />
          )}
        </Button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Radio className="size-3 shrink-0 text-primary" />
            <span className="truncate text-xs font-bold leading-tight">
              {nowPlaying && playing ? nowPlaying : station.name}
            </span>
          </div>
          <p className="truncate text-[10px] text-muted-foreground">{subtitle}</p>
        </div>

        {/* Live equalizer bars */}
        {playing && playbackState === "playing" && (
          <div aria-hidden className="flex h-4 items-end gap-0.5 pr-0.5">
            <span className="h-3 w-0.5 animate-pulse rounded-full bg-tomato" />
            <span className="h-4 w-0.5 animate-pulse rounded-full bg-primary [animation-delay:150ms]" />
            <span className="h-2.5 w-0.5 animate-pulse rounded-full bg-tomato [animation-delay:300ms]" />
          </div>
        )}

        <Button
          size="icon"
          variant="ghost"
          className="size-8 shrink-0 rounded-full"
          aria-label="Keyingi stansiya"
          onClick={nextStation}
        >
          <SkipForward className="size-3.5" />
        </Button>

        <Button
          size="icon"
          variant="ghost"
          className="size-8 shrink-0 rounded-full"
          aria-label={expanded ? "Radioni yig‘ish" : "Radioni ochish"}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
        </Button>
      </div>

      {/* Expanded panel */}
      {expanded && (
        <div className="space-y-2.5 border-t border-border/70 px-3 py-2.5 text-xs">
          {/* Volume + instant 30s news broadcast button */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={muted ? "Ovozni yoqish" : "Ovozni o‘chirish"}
            >
              {muted || volume === 0 ? (
                <VolumeX className="size-4" />
              ) : (
                <Volume2 className="size-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              aria-label="Radio ovozi"
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="h-1.5 flex-1 cursor-pointer accent-primary"
            />
            <Button
              size="sm"
              variant="secondary"
              className="h-7 shrink-0 rounded-full px-2.5 text-[10px] font-semibold"
              onClick={() => triggerNewsBroadcast(true, lastTitleRef.current)}
            >
              <Megaphone className="size-3" /> 30s Efir
            </Button>
          </div>

          {/* Voice announcement toggle + VoiceLab AI voice selector */}
          <div className="space-y-1.5">
            <label className="flex cursor-pointer items-center justify-between text-[11px] text-muted-foreground">
              <span>Har qo‘shiqdan keyin 30s suxandon</span>
              <input
                type="checkbox"
                checked={speakVoice}
                onChange={(e) => setSpeakVoice(e.target.checked)}
                className="size-3.5 accent-primary"
              />
            </label>
            {voices.length > 0 && (
              <label className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="shrink-0">VoiceLab AI ovozi</span>
                <select
                  value={selectedVoiceId}
                  onChange={(e) => setSelectedVoiceId(e.target.value)}
                  className="max-w-40 rounded-lg border border-border bg-secondary px-2 py-1 text-[10px] font-medium text-foreground"
                >
                  {voices.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {voiceLabConfigured === false && (
              <p className="rounded-lg bg-secondary/70 px-2 py-1 text-[10px] leading-snug text-muted-foreground">
                Jonli VoiceLab ovozli suxandon uchun serverda VOICELAB_API_KEY kiritilishi kerak.
                Hozircha 30 soniyalik yangiliklar matn va jingl bilan chiqadi.
              </p>
            )}
          </div>

          {/* Sub-tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-0.5">
            {(
              [
                ["stations", "Xitlar"],
                ["promos", "Aksiya"],
                ["sets", "Setlar"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded-lg py-1 text-[10px] font-semibold transition-colors ${
                  activeTab === key
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === "stations" && (
            <ul className="max-h-40 space-y-1 overflow-y-auto">
              {UZBEK_RADIO_STATIONS.map((s, idx) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => selectStation(idx)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors ${
                      idx === stationIndex
                        ? "bg-primary/12 font-semibold text-primary"
                        : "hover:bg-accent"
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      <span className="block truncate">{s.name}</span>
                      <span className="block truncate text-[10px] font-normal text-muted-foreground">
                        {s.tagline}
                      </span>
                    </span>
                    <span className="shrink-0 text-[9px] text-muted-foreground">{s.quality}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {activeTab === "promos" && (
            <ul className="max-h-36 space-y-1.5 overflow-y-auto">
              {promoAnnouncements.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border/70 bg-secondary/40 px-2 py-1.5 text-[11px] leading-snug"
                >
                  <span className="mr-1.5 rounded bg-tomato px-1.5 py-0.2 text-[9px] font-bold text-tomato-foreground">
                    {item.badge}
                  </span>
                  {item.text}
                </li>
              ))}
            </ul>
          )}

          {activeTab === "sets" && (
            <ul className="max-h-36 space-y-1.5 overflow-y-auto">
              {admin.sets.map((s) => (
                <li
                  key={s.id}
                  className="rounded-lg border border-border/70 bg-secondary/40 px-2 py-1.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11px] font-bold">{s.name}</span>
                    <span className="shrink-0 text-[11px] font-bold text-tomato tabular-nums">
                      {formatSum(s.price)}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{s.items}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
