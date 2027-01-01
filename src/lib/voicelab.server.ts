import {
  buildAnnouncementScript,
  cleanIcyTitle,
  type RadioAnnouncementPayload,
  type RadioStationId,
} from "@/game/sim/radio";

const VOICELAB_BASE = "https://api.voicelab.uz";
const ALLOWED_VOICELAB_HOSTS = new Set([
  "api.voicelab.uz",
  "cdn.voicelab.uz",
  "storage.voicelab.uz",
]);
const DEFAULT_POLL_MS = 90_000;
const AUDIO_CACHE_TTL_MS = 60 * 60 * 1000; // 1 soat
const AUDIO_CACHE_MAX = 40;
const META_CACHE_TTL_MS = 10_000;

/** Faqat tasdiqlangan o‘zbek radio oqimlari — foydalanuvchidan URL olinmaydi. */
export const RADIO_UPSTREAM_URLS: Record<RadioStationId, string> = {
  mars: "https://marsfm.uz/stream.php",
  qalbim: "https://live.qalbimnavosi.uz/qalbimnavosi",
  temp: "https://tempradio-live.uz/streamaac",
  oriat: "http://194.5.152.248:8000/fm",
};

type CachedAudio = { audio: string; mimeType: "audio/wav"; ts: number };
type CachedVoice = { voiceId: string; modelId: string; ts: number };
type CachedMeta = { title: string | null; ts: number };

const audioCache = new Map<string, CachedAudio>();
let cachedVoice: CachedVoice | null = null;
const metaCache = new Map<RadioStationId, CachedMeta>();

function getApiKey(): string {
  return process.env["VOICELAB_API_KEY"]?.trim() ?? "";
}

export function isVoiceLabConfigured(): boolean {
  return Boolean(getApiKey());
}

function isAllowedVoiceLabUrl(rawUrl: string): URL | null {
  try {
    const parsed = rawUrl.startsWith("/") ? new URL(rawUrl, VOICELAB_BASE) : new URL(rawUrl);
    if (parsed.protocol !== "https:") return null;
    if (ALLOWED_VOICELAB_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith(".voicelab.uz")) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export type VoiceLabVoiceOption = {
  id: string;
  name: string;
};

type CachedVoicesList = {
  modelId: string;
  voices: VoiceLabVoiceOption[];
  ts: number;
};

const VOICE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;
const VOICES_CACHE_TTL_MS = 10 * 60 * 1000;
let cachedVoicesList: CachedVoicesList | null = null;

async function resolveModelId(apiKey: string): Promise<string> {
  const envModel = process.env["VOICELAB_MODEL_ID"]?.trim();
  if (envModel) return envModel;
  const langRes = await fetch(`${VOICELAB_BASE}/v1/tts/languages`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!langRes.ok) {
    console.error("voicelab languages error", langRes.status);
    return "lison-v2";
  }
  const langData = (await langRes.json()) as {
    models?: Array<{ id?: string; languages?: Array<string | { code?: string }> }>;
  };
  const models = langData.models ?? [];
  const supportsUz = (m: { languages?: Array<string | { code?: string }> }) =>
    (m.languages ?? []).some((l) => (typeof l === "string" ? l === "uz" : l?.code === "uz"));
  const preferred =
    models.find((m) => m.id === "lison-v2" && supportsUz(m)) ??
    models.find((m) => supportsUz(m)) ??
    models.find((m) => m.id === "lison-v2") ??
    models[0];
  return preferred?.id?.trim() || "lison-v2";
}

/** VoiceLab.uz hisobida mavjud sof o‘zbekcha AI ovozlar ro‘yxatini qaytaradi. */
export async function listVoiceLabVoices(): Promise<{
  configured: boolean;
  modelId: string | null;
  voices: VoiceLabVoiceOption[];
}> {
  const apiKey = getApiKey();
  if (!apiKey) return { configured: false, modelId: null, voices: [] };
  if (cachedVoicesList && Date.now() - cachedVoicesList.ts < VOICES_CACHE_TTL_MS) {
    return {
      configured: true,
      modelId: cachedVoicesList.modelId,
      voices: cachedVoicesList.voices,
    };
  }
  try {
    const modelId = await resolveModelId(apiKey);
    const voicesUrl = new URL(`${VOICELAB_BASE}/v1/voices`);
    voicesUrl.searchParams.set("language", "uz");
    voicesUrl.searchParams.set("model_id", modelId);
    const voicesRes = await fetch(voicesUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!voicesRes.ok) {
      console.error("voicelab voices error", voicesRes.status);
      return { configured: true, modelId, voices: [] };
    }
    const voicesData = (await voicesRes.json()) as {
      data?: Array<{ id?: string; name?: string; display_name?: string; label?: string }>;
    };
    const voices: VoiceLabVoiceOption[] = (voicesData.data ?? [])
      .filter((v): v is { id: string; name?: string; display_name?: string; label?: string } =>
        Boolean(typeof v.id === "string" && VOICE_ID_RE.test(v.id.trim())),
      )
      .slice(0, 24)
      .map((v) => ({
        id: v.id.trim(),
        name: (v.display_name ?? v.name ?? v.label ?? v.id).trim().slice(0, 48),
      }));
    cachedVoicesList = { modelId, voices, ts: Date.now() };
    if (voices[0] && !cachedVoice) {
      cachedVoice = { voiceId: voices[0].id, modelId, ts: Date.now() };
    }
    return { configured: true, modelId, voices };
  } catch (error) {
    console.error("voicelab list voices error", error);
    return { configured: true, modelId: null, voices: [] };
  }
}

async function resolveVoiceAndModel(
  apiKey: string,
  preferredVoiceId?: string,
): Promise<{ voiceId: string; modelId: string } | null> {
  const safePreferred =
    preferredVoiceId && VOICE_ID_RE.test(preferredVoiceId.trim())
      ? preferredVoiceId.trim()
      : undefined;
  const envVoice = process.env["VOICELAB_VOICE_ID"]?.trim();
  const envModel = process.env["VOICELAB_MODEL_ID"]?.trim();

  if (safePreferred) {
    return {
      voiceId: safePreferred,
      modelId: envModel || cachedVoice?.modelId || cachedVoicesList?.modelId || "lison-v2",
    };
  }
  if (envVoice) {
    return { voiceId: envVoice, modelId: envModel || "lison-v2" };
  }
  if (cachedVoice && Date.now() - cachedVoice.ts < AUDIO_CACHE_TTL_MS) {
    return { voiceId: cachedVoice.voiceId, modelId: cachedVoice.modelId };
  }

  const list = await listVoiceLabVoices();
  const first = list.voices[0];
  if (!first) return null;
  const modelId = list.modelId || envModel || "lison-v2";
  cachedVoice = { voiceId: first.id, modelId, ts: Date.now() };
  return { voiceId: first.id, modelId };
}

async function pollVoiceLabJob(statusPathOrUrl: string, apiKey: string): Promise<string | null> {
  const safeStatusUrl = isAllowedVoiceLabUrl(statusPathOrUrl);
  if (!safeStatusUrl || safeStatusUrl.hostname !== "api.voicelab.uz") {
    console.error("voicelab rejected unexpected status_url host");
    return null;
  }

  const deadline = Date.now() + DEFAULT_POLL_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    const res = await fetch(safeStatusUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const job = (await res.json()) as { status?: string; audio_url?: string };
    if (job.status === "failed") return null;
    if (job.status === "completed" && typeof job.audio_url === "string") {
      const safeAudioUrl = isAllowedVoiceLabUrl(job.audio_url);
      if (!safeAudioUrl) {
        console.error("voicelab rejected unexpected audio_url host");
        return null;
      }
      const audioRes = await fetch(safeAudioUrl, { signal: AbortSignal.timeout(15_000) });
      if (!audioRes.ok) return null;
      const buf = Buffer.from(await audioRes.arrayBuffer());
      return buf.toString("base64");
    }
  }
  return null;
}

export type VoiceLabResult = {
  audio: string | null;
  mimeType: "audio/wav";
  configured: boolean;
  error: string | null;
};

/** VoiceLab.uz (Lison TTS) orqali sof o‘zbekcha do‘kon suxandoni ovozini yaratadi (~30s eshittirish). */
export async function speakAnnouncementWithVoiceLab(
  payload: RadioAnnouncementPayload,
  preferredVoiceId?: string,
): Promise<VoiceLabResult> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      audio: null,
      mimeType: "audio/wav",
      configured: false,
      error: "VOICELAB_API_KEY sozlanmagan.",
    };
  }

  const target = await resolveVoiceAndModel(apiKey, preferredVoiceId);
  if (!target) {
    return {
      audio: null,
      mimeType: "audio/wav",
      configured: true,
      error: "VoiceLab o‘zbekcha ovoz modeli topilmadi.",
    };
  }

  const text = buildAnnouncementScript(payload);
  const cacheKey = `${target.voiceId}:${text}`;
  const now = Date.now();
  const cached = audioCache.get(cacheKey);
  if (cached && now - cached.ts < AUDIO_CACHE_TTL_MS) {
    return { audio: cached.audio, mimeType: cached.mimeType, configured: true, error: null };
  }

  try {
    const res = await fetch(`${VOICELAB_BASE}/v1/tts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        text,
        language: "uz",
        voice_id: target.voiceId,
        model_id: target.modelId,
        speed: 0.95,
        use_cache: true,
      }),
      signal: AbortSignal.timeout(60_000),
    });

    let base64: string | null = null;
    if (res.status === 200) {
      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("audio/")) {
        base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
      }
    } else if (res.status === 202) {
      const accepted = (await res.json()) as { status_url?: string };
      if (typeof accepted.status_url === "string") {
        base64 = await pollVoiceLabJob(accepted.status_url, apiKey);
      }
    } else {
      console.error("voicelab tts error", res.status);
      return {
        audio: null,
        mimeType: "audio/wav",
        configured: true,
        error: "VoiceLab xizmatidan ovoz olib bo‘lmadi.",
      };
    }

    if (!base64) {
      return {
        audio: null,
        mimeType: "audio/wav",
        configured: true,
        error: "VoiceLab audio ma’lumotini qaytarmadi.",
      };
    }

    if (audioCache.size >= AUDIO_CACHE_MAX) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }
    audioCache.set(cacheKey, { audio: base64, mimeType: "audio/wav", ts: Date.now() });

    return { audio: base64, mimeType: "audio/wav", configured: true, error: null };
  } catch (error) {
    console.error("voicelab request failed", error);
    return {
      audio: null,
      mimeType: "audio/wav",
      configured: true,
      error: "VoiceLab bilan aloqa uzildi.",
    };
  }
}

/** Ruxsat etilgan o‘zbek radio oqimidan hozir ijro etilayotgan qo‘shiq nomini (ICY) o‘qiydi. */
export async function fetchRadioNowPlaying(
  stationId: RadioStationId,
): Promise<{ title: string | null }> {
  const cached = metaCache.get(stationId);
  if (cached && Date.now() - cached.ts < META_CACHE_TTL_MS) {
    return { title: cached.title };
  }

  const upstream = RADIO_UPSTREAM_URLS[stationId];
  try {
    const res = await fetch(upstream, {
      headers: { "Icy-MetaData": "1" },
      signal: AbortSignal.timeout(8000),
    });
    const metaint = Number(res.headers.get("icy-metaint") ?? 0);
    if (!metaint || metaint > 65_536 || !res.body) {
      await res.body?.cancel().catch(() => undefined);
      metaCache.set(stationId, { title: null, ts: Date.now() });
      return { title: null };
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    const needed = metaint + 512;
    while (total < needed) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      total += value.length;
    }
    await reader.cancel().catch(() => undefined);

    const buf = Buffer.concat(chunks);
    if (buf.length <= metaint) {
      metaCache.set(stationId, { title: null, ts: Date.now() });
      return { title: null };
    }
    const metaLen = (buf[metaint] ?? 0) * 16;
    if (metaLen <= 0 || buf.length < metaint + 1 + metaLen) {
      metaCache.set(stationId, { title: null, ts: Date.now() });
      return { title: null };
    }

    const metaStr = buf
      .subarray(metaint + 1, metaint + 1 + metaLen)
      .toString("utf8")
      .replace(/\0+$/, "");
    const match = metaStr.match(/StreamTitle='([^']*)'/);
    const title = match?.[1] ? cleanIcyTitle(match[1]) : null;
    metaCache.set(stationId, { title, ts: Date.now() });
    return { title };
  } catch {
    metaCache.set(stationId, { title: cached?.title ?? null, ts: Date.now() });
    return { title: cached?.title ?? null };
  }
}
