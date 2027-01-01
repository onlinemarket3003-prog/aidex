import type { AdminState } from "./admin";
import { formatSum } from "./catalog";

export type RadioStationId = "mars" | "qalbim" | "temp" | "oriat";

export type RadioStation = {
  id: RadioStationId;
  name: string;
  tagline: string;
  quality: string;
  /** Brauzer to‘g‘ridan-to‘g‘ri ijro eta oladigan HTTPS oqim (yoki server proxy yo‘li). */
  streamUrl: string;
  /** Server tarafda ICY StreamTitle metama’lumotlarini o‘qish uchun asosiy manzil. */
  hasIcyMetadata: boolean;
};

/** O‘zbekistonning haqiqiy, jonli, yuqori sifatli onlayn radio stansiyalari. */
export const UZBEK_RADIO_STATIONS: RadioStation[] = [
  {
    id: "qalbim",
    name: "Qalbim Navosi",
    tagline: "O‘zbek estrada va pop xitlar · Jonli",
    quality: "AAC+ · 96 kbps",
    streamUrl: "https://live.qalbimnavosi.uz/qalbimnavosi",
    hasIcyMetadata: true,
  },
  {
    id: "oriat",
    name: "Oriat FM 100.5",
    tagline: "Toshkent FM · Jonli xitlar",
    quality: "MP3 · 320 kbps",
    streamUrl: "/api/radio-stream?station=oriat",
    hasIcyMetadata: false,
  },
  {
    id: "temp",
    name: "Temp FM",
    tagline: "Yoshlar va zamonaviy ritmlar",
    quality: "AAC · 192 kbps",
    streamUrl: "https://tempradio-live.uz/streamaac",
    hasIcyMetadata: false,
  },
  {
    id: "mars",
    name: "Mars FM Uzbekistan",
    tagline: "Zamonaviy o‘zbek xitlari · 24/7",
    quality: "MP3 · 192 kbps",
    streamUrl: "/api/radio-stream?station=mars",
    hasIcyMetadata: true,
  },
];

export const RADIO_STATION_IDS = ["qalbim", "oriat", "temp", "mars"] as const;

export const ANNOUNCER_DURATION_SECONDS = 30;

export type RadioAnnouncementKind = "yangilik" | "aksiya" | "set";

/** Serverga yuboriladigan tekshirilgan e’lon tuzilmasi (oddiy erkin matn emas). */
export type RadioAnnouncementPayload =
  | { kind: "welcome" }
  | { kind: "voice_tip" }
  | { kind: "default_promo" }
  | { kind: "product_promo"; name: string; badge: string; price: number }
  | { kind: "banner_promo"; title: string; badge: string; subtitle: string }
  | { kind: "set_promo"; name: string; items: string; price: number; oldPrice?: number }
  | {
      kind: "news_segment";
      slot: number;
      totalProducts: number;
      prevSong?: string;
      promoTitle?: string;
      promoBadge?: string;
      promoSubtitle?: string;
      productPromoName?: string;
      productPromoBadge?: string;
      productPromoPrice?: number;
      setName?: string;
      setItems?: string;
      setPrice?: number;
      setOldPrice?: number;
    };

export type RadioAnnouncement = {
  id: string;
  kind: RadioAnnouncementKind;
  badge: string;
  text: string;
  payload: RadioAnnouncementPayload;
};

export const ANNOUNCEMENT_KIND_LABELS: Record<RadioAnnouncementKind, string> = {
  yangilik: "YANGILIK",
  aksiya: "AKSIYA",
  set: "SET",
};

const clean = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Har bir qo‘shiq tugaganidan keyin VoiceLab.uz suxandoni taxminan 30 soniya
 * davomida sof o‘zbek tilida o‘qiydigan do‘kon yangiliklari va aksiya matni.
 * (O‘zbekcha tabiiy radio sur’atida ~0.95x tezlikda ~430–560 belgi ≈ 30 soniya.)
 */
export function buildThirtySecondBroadcast(
  payload: Extract<RadioAnnouncementPayload, { kind: "news_segment" }>,
): string {
  const slot = Math.abs(Math.floor(payload.slot)) % 3;
  const prevSong = payload.prevSong ? clean(payload.prevSong, 90) : "";
  const intro = prevSong
    ? `Hozirgina efirimizda «${prevSong}» tarona yangradi. Aziz xaridorlar, qisqa tanaffusda Aidex do‘konidagi eng so‘nggi yangiliklar bilan tanishing.`
    : "Aziz xaridorlar, Aidex radiosining maxsus yangiliklar daqiqasiga xush kelibsiz! Do‘konimizdagi eng foydali takliflar haqida qisqacha ma’lumot beramiz.";

  const totalText =
    payload.totalProducts > 0
      ? `Hozirda rastalarimizda ${payload.totalProducts} xil yangi qo‘shilgan mahsulotlar ham sizni kutmoqda.`
      : "Bugun rastalarimizga yangi uzilgan mevalar, issiq non va sarxil sut mahsulotlari keltirildi.";

  let promoPart: string;
  if (payload.productPromoName && payload.productPromoBadge && payload.productPromoPrice != null) {
    promoPart = `Bugungi eng qaynoq aksiya: ${clean(payload.productPromoName, 70)} mahsulotiga ${clean(payload.productPromoBadge, 24)} chegirma e’lon qilindi, yangi narxi atigi ${formatSum(Math.max(0, Math.round(payload.productPromoPrice)))}.`;
  } else if (payload.promoTitle) {
    const badge = clean(payload.promoBadge ?? "AKSIYA", 24) || "AKSIYA";
    const sub = payload.promoSubtitle ? ` — ${clean(payload.promoSubtitle, 80)}` : "";
    promoPart = `Do‘konimizda ${clean(payload.promoTitle, 70)} boshlandi! ${badge} taklif${sub}. Ulgurib qoling, mahsulotlar soni cheklangan.`;
  } else {
    promoPart =
      "Bugungi maxsus chegirmalarimiz: qizil olma, banan va sutli shokoladga yigirma foizgacha foydali takliflar amal qilmoqda.";
  }

  let setPart: string;
  if (payload.setName && payload.setItems && payload.setPrice != null) {
    const oldText =
      payload.setOldPrice && payload.setOldPrice > payload.setPrice
        ? ` Avvalgi narxi ${formatSum(Math.round(payload.setOldPrice))} edi.`
        : "";
    setPart = `Shuningdek, foydali «${clean(payload.setName, 60)}» to‘plamini tavsiya qilamiz: tarkibida ${clean(payload.setItems, 110)}. Narxi atigi ${formatSum(Math.max(0, Math.round(payload.setPrice)))}.${oldText}`;
  } else {
    setPart =
      "Tejamkor xaridorlar uchun esa nonushta va oilaviy tayyor setlarimiz doimiy chegirmada taqdim etilmoqda.";
  }

  const tipPart =
    "Eslatib o‘tamiz, V tugmasini bosib sotuvchilarimiz Jasur va Dilnozadan ovozda mahsulot so‘rashingiz mumkin — ular darhol savatingizga olib kelishadi.";

  const outro =
    "Aidex bilan xaridingiz barakali va maroqli bo‘lsin! Endi esa sevimli o‘zbek xitlarini tinglashda davom etamiz.";

  if (slot === 1) {
    return `${intro} ${promoPart} ${setPart} ${outro}`;
  }
  if (slot === 2) {
    return `${intro} ${totalText} ${setPart} ${tipPart} ${outro}`;
  }
  return `${intro} ${totalText} ${promoPart} ${tipPart} ${outro}`;
}

/** Server va mijozda bir xil, sof o‘zbekcha suxandon matnini shakllantiradi. */
export function buildAnnouncementScript(payload: RadioAnnouncementPayload): string {
  switch (payload.kind) {
    case "news_segment":
      return buildThirtySecondBroadcast(payload);
    case "welcome":
      return (
        "Assalomu alaykum, aziz xaridorlar! Aidex do‘koniga xush kelibsiz. " +
        "Bugun do‘konimizga yangi mevalar, issiq non va sarxil sut mahsulotlari keltirildi. Yoqimli xaridlar tilaymiz!"
      );
    case "voice_tip":
      return (
        "Eslatib o‘tamiz: istalgan mahsulotni qidirish uchun V tugmasini bosib, " +
        "sotuvchilarimizga ovozda aytishingiz mumkin. Ular buyurtmangizni darhol olib kelishadi!"
      );
    case "default_promo":
      return (
        "Diqqat, bugungi maxsus aksiya! Qizil olma, banan va sutli shokoladga " +
        "yigirma foizgacha chegirmalar amal qilmoqda. Foydali narxlardan ulgurib qoling!"
      );
    case "product_promo": {
      const name = clean(payload.name, 80);
      const badge = clean(payload.badge, 24);
      const price = Math.max(0, Math.round(payload.price));
      return `Diqqat, aksiya! ${name} mahsulotiga ${badge} chegirma! Narxi atigi ${formatSum(price)}.`;
    }
    case "banner_promo": {
      const title = clean(payload.title, 80);
      const badge = clean(payload.badge, 24) || "AKSIYA";
      const sub = clean(payload.subtitle, 100);
      return sub
        ? `Do‘konimizda ${title}! ${badge} taklif — ${sub}. Shoshiling, aksiyalar soni cheklangan!`
        : `Do‘konimizda ${title}! ${badge} taklif amal qilmoqda. Yoqimli xaridlar!`;
    }
    case "set_promo": {
      const name = clean(payload.name, 80);
      const items = clean(payload.items, 140);
      const price = Math.max(0, Math.round(payload.price));
      const oldPart =
        payload.oldPrice && payload.oldPrice > price
          ? ` Avvalgi narxi ${formatSum(Math.round(payload.oldPrice))}.`
          : "";
      return `Foydali to‘plam — ${name}! Tarkibida: ${items}. Set narxi atigi ${formatSum(price)}.${oldPart}`;
    }
  }
}

/** Qo‘shiq tugaganda efirga chiqadigan 30 soniyalik to‘liq do‘kon yangiliklari eshittirishini tuzadi. */
export function buildRadioNewsBroadcast(
  admin: AdminState,
  slot: number,
  prevSong?: string | null,
): RadioAnnouncement {
  const promoProducts = admin.products.filter((p) => Boolean(p.promoBadge?.trim()));
  const banners = admin.banners.filter((b) => Boolean(b.title.trim()));
  const pickedProduct = promoProducts.length ? promoProducts[slot % promoProducts.length] : null;
  const pickedBanner = banners.length ? banners[slot % banners.length] : null;
  const pickedSet = admin.sets.length ? admin.sets[slot % admin.sets.length] : null;

  const payload: Extract<RadioAnnouncementPayload, { kind: "news_segment" }> = {
    kind: "news_segment",
    slot,
    totalProducts: admin.products.length,
    ...(prevSong ? { prevSong: clean(prevSong, 90) } : {}),
    ...(pickedBanner
      ? {
          promoTitle: clean(pickedBanner.title, 70),
          promoBadge: clean(pickedBanner.badge, 24) || "AKSIYA",
          ...(pickedBanner.subtitle.trim()
            ? { promoSubtitle: clean(pickedBanner.subtitle, 80) }
            : {}),
        }
      : {}),
    ...(pickedProduct
      ? {
          productPromoName: clean(pickedProduct.name, 70),
          productPromoBadge: clean(pickedProduct.promoBadge ?? "AKSIYA", 24) || "AKSIYA",
          productPromoPrice: pickedProduct.price,
        }
      : {}),
    ...(pickedSet
      ? {
          setName: clean(pickedSet.name, 60),
          setItems: clean(pickedSet.items, 110),
          setPrice: pickedSet.price,
          ...(pickedSet.oldPrice && pickedSet.oldPrice > pickedSet.price
            ? { setOldPrice: pickedSet.oldPrice }
            : {}),
        }
      : {}),
  };

  return {
    id: `news_seg_${slot}_${pickedProduct?.id ?? pickedBanner?.id ?? "std"}`,
    kind: "yangilik",
    badge: "EFIR · 30s",
    payload,
    text: buildThirtySecondBroadcast(payload),
  };
}

/** Do‘kondagi jonli aksiya, yangilik va setlardan radio e’lonlar ro‘yxatini tuzadi. */
export function buildRadioAnnouncements(admin: AdminState): RadioAnnouncement[] {
  const list: RadioAnnouncement[] = [
    {
      id: "news_welcome",
      kind: "yangilik",
      badge: "YANGILIK",
      payload: { kind: "welcome" },
      text: buildAnnouncementScript({ kind: "welcome" }),
    },
  ];

  // Dynamic announcements from promo-badged custom products
  admin.products
    .filter((p) => Boolean(p.promoBadge?.trim()))
    .forEach((p) => {
      const badge = clean(p.promoBadge ?? "AKSIYA", 24) || "AKSIYA";
      const payload: RadioAnnouncementPayload = {
        kind: "product_promo",
        name: clean(p.name, 80),
        badge,
        price: p.price,
      };
      list.push({
        id: `prod_promo_${p.id}`,
        kind: "aksiya",
        badge,
        payload,
        text: buildAnnouncementScript(payload),
      });
    });

  // Dynamic announcements from placed store banners
  admin.banners
    .filter((b) => Boolean(b.title.trim()))
    .forEach((b) => {
      const badge = clean(b.badge, 24) || "AKSIYA";
      const payload: RadioAnnouncementPayload = {
        kind: "banner_promo",
        title: clean(b.title, 80),
        badge,
        subtitle: clean(b.subtitle, 100),
      };
      list.push({
        id: `banner_promo_${b.id}`,
        kind: "aksiya",
        badge,
        payload,
        text: buildAnnouncementScript(payload),
      });
    });

  // Fallback promo when admin hasn't placed banners yet
  if (!admin.banners.length && !admin.products.some((p) => p.promoBadge?.trim())) {
    const payload: RadioAnnouncementPayload = { kind: "default_promo" };
    list.push({
      id: "aksiya_default",
      kind: "aksiya",
      badge: "-20%",
      payload,
      text: buildAnnouncementScript(payload),
    });
  }

  // Dynamic announcements from store combo sets
  admin.sets.forEach((set) => {
    const payload: RadioAnnouncementPayload = {
      kind: "set_promo",
      name: clean(set.name, 80),
      items: clean(set.items, 140),
      price: set.price,
      ...(set.oldPrice && set.oldPrice > set.price ? { oldPrice: set.oldPrice } : {}),
    };
    list.push({
      id: `set_${set.id}`,
      kind: "set",
      badge: "SET",
      payload,
      text: buildAnnouncementScript(payload),
    });
  });

  const tipPayload: RadioAnnouncementPayload = { kind: "voice_tip" };
  list.push({
    id: "news_voice",
    kind: "yangilik",
    badge: "MASLAHAT",
    payload: tipPayload,
    text: buildAnnouncementScript(tipPayload),
  });

  return list;
}

/** Radio ICY StreamTitle satridan sayt qo‘shimchalarini tozalab, chiroyli qo‘shiq nomini qaytaradi. */
export function cleanIcyTitle(raw: string): string | null {
  const cleaned = raw
    .replace(/\s*[-–|•]\s*mars\s*fm\.?\s*uz\s*$/i, "")
    .replace(/\s*[-–|•]\s*qalbim\s*navosi\s*$/i, "")
    .replace(/\s*[-–|•]\s*oriat\s*fm\s*$/i, "")
    .replace(/\s*-\s+/g, " — ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned.length >= 2 ? cleaned : null;
}
