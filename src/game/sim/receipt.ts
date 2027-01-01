const ONES = ["", "bir", "ikki", "uch", "to‘rt", "besh", "olti", "yetti", "sakkiz", "to‘qqiz"];
const TENS = [
  "",
  "o‘n",
  "yigirma",
  "o‘ttiz",
  "qirq",
  "ellik",
  "oltmish",
  "yetmish",
  "sakson",
  "to‘qson",
];

function underThousand(n: number): string[] {
  const hundreds = Math.floor(n / 100);
  return [
    hundreds ? `${ONES[hundreds] ?? ""} yuz` : "",
    TENS[Math.floor((n % 100) / 10)] ?? "",
    ONES[n % 10] ?? "",
  ].filter(Boolean);
}

/** Sonni o‘zbekcha so‘z bilan yozadi, ovoz to‘g‘ri o‘qishi uchun. */
export function uzbekNumber(value: number): string {
  if (value === 0) return "nol";
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const rest = value % 1000;
  return [
    ...(millions ? [...underThousand(millions), "million"] : []),
    ...(thousands ? [...underThousand(thousands), "ming"] : []),
    ...underThousand(rest),
  ].join(" ");
}

export function politeTotal(total: number): string {
  return `Xaridingiz uchun katta rahmat! Jami ${uzbekNumber(total)} so‘m bo‘ldi. Sizni yana kutib qolamiz.`;
}
