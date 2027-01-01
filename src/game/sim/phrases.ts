import { PRODUCTS } from "./catalog";
import { missingName, type Missing, type MissingId } from "./missing";
import type { OrderLine } from "./order";
import { uzbekNumber } from "./receipt";

export const SELLER_NAMES = ["Jasur", "Dilnoza"] as const;
export type SellerName = (typeof SELLER_NAMES)[number];

/** Sotuvchining gapi. Faqat ma’lum id va sonlardan tuziladi: erkin matn ovozlashtirilmaydi. */
export type SellerSpeech =
  | { kind: "accept"; seller: SellerName; lines: OrderLine[]; missing: (MissingId | null)[] }
  | { kind: "deliver"; seller: SellerName; line: OrderLine }
  | { kind: "unknown"; seller: SellerName };

function joined(items: string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} va ${items.at(-1)}`;
}

/** «ikkita qizil olma» */
function counted({ id, quantity }: OrderLine): string {
  const number = quantity === 1 ? "bit" : uzbekNumber(quantity);
  return `${number}ta ${PRODUCTS[id].name.toLowerCase()}`;
}

/** Yozuvda ko‘rsatiladigan «bizda yo‘q» javobi. */
export function sorry(missing: Missing[]): string {
  const names = missing.map((m) => m.name.replace(/'/g, "‘"));
  return `Kechirasiz, bizda ${joined(names)} yo‘q.`;
}

export function sellerSentence(speech: SellerSpeech): string {
  if (speech.kind === "unknown") return "Uzr, tushunmadim. Yana bir marta ayta olasizmi?";
  if (speech.kind === "deliver") return `Marhamat, ${counted(speech.line)}!`;

  const parts: string[] = [];
  if (speech.lines.length) {
    parts.push(`Xo‘p bo‘ladi! ${joined(speech.lines.map(counted))}. Hozir olib kelamiz.`);
  }
  if (speech.missing.length) {
    const names = speech.missing.flatMap((id) => (id ? [missingName(id)] : []));
    if (names.length < speech.missing.length) names.push("bunday mahsulot");
    parts.push(`Kechirasiz, bizda ${joined(names)} yo‘q.`);
  }
  if (!speech.lines.length) parts.push("Boshqa narsa olib kelaymi?");
  return parts.join(" ");
}
