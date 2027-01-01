import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { PRODUCTS, type ProductId } from "@/game/sim/catalog";
import { MISSING_IDS } from "@/game/sim/missing";
import { SELLER_NAMES } from "@/game/sim/phrases";
import { RADIO_STATION_IDS, type RadioAnnouncementPayload } from "@/game/sim/radio";

import { sayAnnouncementFallback, saySeller, sayTotal, transcribe } from "./voice.server";
import {
  fetchRadioNowPlaying,
  isVoiceLabConfigured,
  listVoiceLabVoices,
  speakAnnouncementWithVoiceLab,
} from "./voicelab.server";

const audioSchema = z.object({
  audio: z
    .instanceof(File)
    .refine((f) => f.size >= 1024 && f.size <= 1_500_000, "Yozuv juda qisqa yoki uzun")
    .refine((f) => f.type.startsWith("audio/"), "Audio fayl kerak"),
});

const productId = z.enum(Object.keys(PRODUCTS) as [ProductId, ...ProductId[]]);

const receiptSchema = z.object({
  lines: z
    .array(z.object({ id: productId, quantity: z.number().int().min(1).max(999) }))
    .min(1)
    .max(Object.keys(PRODUCTS).length),
});

const orderLine = z.object({ id: productId, quantity: z.number().int().min(1).max(20) });
const seller = z.enum(SELLER_NAMES);

const sellerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("accept"),
    seller,
    lines: z.array(orderLine).max(Object.keys(PRODUCTS).length),
    missing: z.array(z.enum(MISSING_IDS).nullable()).max(6),
  }),
  z.object({ kind: z.literal("deliver"), seller, line: orderLine }),
  z.object({ kind: z.literal("unknown"), seller }),
]);

const announcementPayloadSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("welcome") }),
  z.object({ kind: z.literal("voice_tip") }),
  z.object({ kind: z.literal("default_promo") }),
  z.object({
    kind: z.literal("product_promo"),
    name: z.string().min(1).max(80),
    badge: z.string().min(1).max(24),
    price: z.number().finite().min(0).max(100_000_000),
  }),
  z.object({
    kind: z.literal("banner_promo"),
    title: z.string().min(1).max(80),
    badge: z.string().max(24),
    subtitle: z.string().max(100),
  }),
  z.object({
    kind: z.literal("set_promo"),
    name: z.string().min(1).max(80),
    items: z.string().min(1).max(140),
    price: z.number().finite().min(0).max(100_000_000),
    oldPrice: z.number().finite().min(0).max(100_000_000).optional(),
  }),
  z.object({
    kind: z.literal("news_segment"),
    slot: z.number().int().min(0).max(100_000),
    totalProducts: z.number().int().min(0).max(10_000),
    prevSong: z.string().max(90).optional(),
    promoTitle: z.string().max(70).optional(),
    promoBadge: z.string().max(24).optional(),
    promoSubtitle: z.string().max(80).optional(),
    productPromoName: z.string().max(70).optional(),
    productPromoBadge: z.string().max(24).optional(),
    productPromoPrice: z.number().finite().min(0).max(100_000_000).optional(),
    setName: z.string().max(60).optional(),
    setItems: z.string().max(110).optional(),
    setPrice: z.number().finite().min(0).max(100_000_000).optional(),
    setOldPrice: z.number().finite().min(0).max(100_000_000).optional(),
  }),
]);

const announcementRequestSchema = z.object({
  payload: announcementPayloadSchema,
  voiceId: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{3,80}$/)
    .optional(),
});

const stationSchema = z.object({
  stationId: z.enum(RADIO_STATION_IDS),
});

export const transcribeOrder = createServerFn({ method: "POST" })
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("Audio kerak");
    return audioSchema.parse({ audio: data.get("audio") });
  })
  .handler(async ({ data }) => transcribe(data.audio));

export const speakTotal = createServerFn({ method: "POST" })
  .inputValidator((data) => receiptSchema.parse(data))
  .handler(async ({ data }) => sayTotal(data.lines));

export const speakSeller = createServerFn({ method: "POST" })
  .inputValidator((data) => sellerSchema.parse(data))
  .handler(async ({ data }) => saySeller(data));

export const speakAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((data) => announcementRequestSchema.parse(data))
  .handler(async ({ data }) => {
    const raw = data.payload;
    let payload: RadioAnnouncementPayload;
    if (raw.kind === "set_promo") {
      payload = {
        kind: "set_promo",
        name: raw.name,
        items: raw.items,
        price: raw.price,
        ...(raw.oldPrice !== undefined ? { oldPrice: raw.oldPrice } : {}),
      };
    } else if (raw.kind === "news_segment") {
      payload = {
        kind: "news_segment",
        slot: raw.slot,
        totalProducts: raw.totalProducts,
        ...(raw.prevSong !== undefined ? { prevSong: raw.prevSong } : {}),
        ...(raw.promoTitle !== undefined ? { promoTitle: raw.promoTitle } : {}),
        ...(raw.promoBadge !== undefined ? { promoBadge: raw.promoBadge } : {}),
        ...(raw.promoSubtitle !== undefined ? { promoSubtitle: raw.promoSubtitle } : {}),
        ...(raw.productPromoName !== undefined ? { productPromoName: raw.productPromoName } : {}),
        ...(raw.productPromoBadge !== undefined
          ? { productPromoBadge: raw.productPromoBadge }
          : {}),
        ...(raw.productPromoPrice !== undefined
          ? { productPromoPrice: raw.productPromoPrice }
          : {}),
        ...(raw.setName !== undefined ? { setName: raw.setName } : {}),
        ...(raw.setItems !== undefined ? { setItems: raw.setItems } : {}),
        ...(raw.setPrice !== undefined ? { setPrice: raw.setPrice } : {}),
        ...(raw.setOldPrice !== undefined ? { setOldPrice: raw.setOldPrice } : {}),
      };
    } else {
      payload = raw;
    }
    const result = await speakAnnouncementWithVoiceLab(payload, data.voiceId);
    if (result.audio || result.configured) return result;
    // Zaxira: agar VOICELAB_API_KEY hali kiritilmagan bo‘lsa, mavjud LOVABLE_API_KEY orqali o‘zbekcha o‘qish.
    const backup = await sayAnnouncementFallback(payload);
    if (backup.audio) {
      return {
        audio: backup.audio,
        mimeType: "audio/wav" as const,
        configured: true,
        error: null,
      };
    }
    return result;
  });

export const getRadioNowPlaying = createServerFn({ method: "GET" })
  .inputValidator((data) => stationSchema.parse(data))
  .handler(async ({ data }) => fetchRadioNowPlaying(data.stationId));

export const getRadioVoiceStatus = createServerFn({ method: "GET" }).handler(async () => ({
  configured: isVoiceLabConfigured(),
}));

export const getVoiceLabVoices = createServerFn({ method: "GET" }).handler(async () =>
  listVoiceLabVoices(),
);
