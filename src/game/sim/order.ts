import type { ProductId } from "./catalog";
import { MISSING, MISSING_IDS, type Missing, type MissingId } from "./missing";

export type OrderLine = { id: ProductId; quantity: number };
export type Command =
  | { kind: "order"; lines: OrderLine[]; missing: Missing[] }
  | { kind: "checkout" }
  | { kind: "unknown" };

const MAX_QUANTITY = 20;

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "x",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  ъ: "'",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o'",
  қ: "q",
  ғ: "g'",
  ҳ: "h",
};

const STEMS: [ProductId, string[]][] = [
  ["apple", ["olma"]],
  ["banana", ["banan"]],
  ["grape", ["uzum"]],
  ["bread", ["non"]],
  ["milk", ["sut"]],
  ["coffee", ["qahva", "qaxva", "kofe"]],
  ["tea", ["choy"]],
  ["cereal", ["yorma", "bo'tqa", "botqa"]],
  ["water", ["suv"]],
  ["chocolate", ["shokolad", "shakalad"]],
  ["gita", ["kitob", "gita", "bhagavad"]],
];

const SUFFIX = /^(lar)?(s?i)?(ni|ning|dan|ga|da|cha)?$/;

const NUMBERS: Record<string, number> = {
  bir: 1,
  bit: 1,
  ikki: 2,
  uch: 3,
  "to'rt": 4,
  tort: 4,
  besh: 5,
  olti: 6,
  yetti: 7,
  sakkiz: 8,
  "to'qqiz": 9,
  toqqiz: 9,
  "o'n": 10,
  yigirma: 20,
};

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, (c) => CYRILLIC[c] ?? c)
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .trim();
}

function numberOf(token: string): number | null {
  const digits = /^(\d+)(ta)?$/.exec(token);
  if (digits?.[1]) return Number(digits[1]);
  return NUMBERS[token] ?? NUMBERS[token.replace(/ta$/, "")] ?? null;
}

const matches = (token: string, stem: string) =>
  token.startsWith(stem) && SUFFIX.test(token.slice(stem.length));

function productOf(token: string): ProductId | null {
  for (const [id, stems] of STEMS) {
    if (stems.some((s) => matches(token, s))) return id;
  }
  return null;
}

/** Mahsulot nomi bo‘lmagan so‘zlar: fe’llar, murojaat, sifat va o‘lchovlar. */
const UNITS =
  /^(ta|dona|kg|kilo|kilogramm?|litr|gramm?|paket|quti|shisha|banka|yarim|bo'lak)(ni|cha)?$/;
const CUE =
  /^(olib|oling|olaman|olsam|olsak|olmoqchi(man|miz)?|bering\w*|ber|bervor\w*|kerak\w*|bor(mi)?|istayman|xohlayman)$/;
const FILLER = new RegExp(
  "^(" +
    [
      "men(ga)?|biz(ga|da)?|siz(da|lar|larda)?|do'kon(da|ingizda)?|sotuvchi|aka|opa|jon",
      "jasur|dilnoza|malika|salom|assalomu|alaykum|rahmat|iltimos|kechirasiz|xo'p|mayli|qani",
      "va|ham|yana|bilan|uchun|chi|mi|emas|yo'q(mi)?|endi|hozir|tez|tezroq|ozgina|biroz|bitta?dan",
      "bu|shu|o'sha|uni|unga|buni|shuni|o'shani|narsa\\w*|mahsulot\\w*",
      "kel\\w*|ber\\w*|bor\\w*|kerak\\w*|olib|ol|oling|olaman|olsam|olsak|olmoqchi\\w*|sotib",
      "bo'l\\w*|istayman|xohlayman|yaxshi|yangi|issiq|sovuq|muzdek|muzli|shirin|mazali|toza",
      "qizil|yashil|ko'k|qora|oq|sariq|katta|kichik|gazsiz|gazli|koka|coca",
      "nima\\w*|qanday|qancha|necha|pul|havo|bugun|ayting|ayt",
    ].join("|") +
    ")$",
);

function missingOf(token: string): MissingId | null {
  return MISSING_IDS.find((id) => MISSING[id].some((stem) => matches(token, stem))) ?? null;
}

type Word =
  | { type: "number"; value: number }
  | { type: "product"; id: ProductId; text: string }
  | { type: "missing"; item: Missing }
  | { type: "other"; text: string };

function classify(tokens: string[]): Word[] {
  return tokens.map((token, at): Word => {
    const next = tokens[at + 1] ?? "";
    // «tort» — son («to'rt») yoki shirinlik: keyingi so‘zga qarab.
    const cake = token === "tort" && !UNITS.test(next) && !productOf(next);
    const value = cake ? null : numberOf(token);
    if (value !== null) return { type: "number", value };
    const id = productOf(token);
    if (id) return { type: "product", id, text: token };
    if (FILLER.test(token) || UNITS.test(token)) return { type: "other", text: token };
    const missing = missingOf(token);
    if (missing) return { type: "missing", item: { id: missing, name: MISSING[missing][0] } };
    return { type: "other", text: token };
  });
}

/**
 * Ro‘yxatda yo‘q notanish so‘zlar. Faqat buyurtmaga o‘xshasa mahsulot nomi deb olinadi,
 * aks holda «tushunmadim» javobi qoladi.
 */
function markUnlisted(words: Word[], tokens: string[]): Word[] {
  const unknown = (w: Word | undefined) =>
    w?.type === "other" && !FILLER.test(w.text) && !UNITS.test(w.text) && w.text.length > 2;
  const hasItem = words.some((w) => w.type === "product" || w.type === "missing");
  const ordering = tokens.some((t) => CUE.test(t) || UNITS.test(t) || numberOf(t) !== null);
  const strangers = words.filter(unknown).length;

  const result: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i] as Word;
    if (!unknown(word)) {
      result.push(word);
      continue;
    }
    let end = i;
    while (unknown(words[end + 1])) end += 1;
    const run = tokens.slice(i, end + 1);
    const before = words[i - 1];
    const after = words[end + 1];
    const listed =
      before?.type === "number" ||
      ["va", "ham", "yana"].includes(tokens[i - 1] ?? "") ||
      ["va", "ham"].includes(tokens[end + 1] ?? "") ||
      UNITS.test(tokens[i - 1] ?? "");
    // «sutli shokolad» — bu sifat, alohida mahsulot emas.
    const modifier = after?.type === "product";
    const wanted = hasItem ? listed : ordering || strangers <= 2;
    if (!modifier && wanted && run.length <= 2) {
      const name = run.join(" ").replace(/(?<=.{3})(lar)?(ni|dan)$|(?<=.{3})lar$/, "");
      result.push({ type: "missing", item: { id: null, name } });
    }
    i = end;
  }
  return result;
}

/** «Olma sharbati» olma emas: do‘konda yo‘q sharbat. */
function mergeCompounds(words: Word[]): Word[] {
  const result: Word[] = [];
  for (const word of words) {
    const previous = result.at(-1);
    if (
      word.type === "missing" &&
      (word.item.id === "juice" || word.item.id === "jam") &&
      previous?.type === "product"
    ) {
      result.pop();
      const name = `${previous.text} ${word.item.name}i`;
      result.push({ type: "missing", item: { id: word.item.id, name } });
    } else {
      result.push(word);
    }
  }
  return result;
}

/** «Ikkita olma va bitta non» kabi gapni buyurtmaga aylantiradi. */
export function parseCommand(text: string): Command {
  const clean = normalize(text);
  const tokens = clean.split(" ");
  const words = mergeCompounds(markUnlisted(classify(tokens), tokens));
  // «olma ikkita» yoki «ikkita olma»: qaysi biri birinchi kelganiga qaraladi.
  const first = words.find((w) => w.type !== "other");
  const numberAfter = first !== undefined && first.type !== "number";

  const found: { id: ProductId; quantity: number | null; at: number }[] = [];
  const missing: Missing[] = [];
  let lastFound: (typeof found)[number] | null = null;
  let pending: number | null = null;
  let previousNumber = false;

  words.forEach((word, at) => {
    if (word.type === "number") {
      const n = word.value;
      // «o‘n ikki» = 12
      pending = previousNumber && pending !== null && pending % 10 === 0 ? pending + n : n;
      previousNumber = true;
      if (numberAfter && lastFound) lastFound.quantity = pending;
      return;
    }
    previousNumber = false;
    if (word.type === "missing") {
      if (!missing.some((m) => m.name === word.item.name)) missing.push(word.item);
      lastFound = null;
      pending = null;
      return;
    }
    if (word.type !== "product") return;
    // «Bhagavad-gita kitobi» bitta mahsulot
    if (lastFound?.id === word.id && lastFound.at === at - 1) {
      lastFound.at = at;
    } else {
      lastFound = { id: word.id, quantity: numberAfter ? null : pending, at };
      found.push(lastFound);
    }
    pending = null;
  });

  const checkout = /hisob|kassa|to'lov|necha pul|qancha (bo'ldi|turadi)/.test(clean);
  if (!found.length && checkout) return { kind: "checkout" };

  if (found.length || missing.length) {
    const lines: OrderLine[] = [];
    for (const item of found) {
      const quantity = Math.min(MAX_QUANTITY, Math.max(1, item.quantity ?? 1));
      const same = lines.find((l) => l.id === item.id);
      if (same) same.quantity = Math.min(MAX_QUANTITY, same.quantity + quantity);
      else lines.push({ id: item.id, quantity });
    }
    return { kind: "order", lines, missing };
  }
  return { kind: "unknown" };
}
