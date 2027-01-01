/**
 * Do‘konda yo‘q, lekin ko‘p so‘raladigan narsalar. Sotuvchi ularni nomi bilan aytib uzr so‘raydi.
 * Har biri: ko‘rsatiladigan nom va eshitilishi mumkin bo‘lgan o‘zaklar.
 */
export const MISSING = {
  meat: ["go‘sht", "go'sht", "gosht"],
  chicken: ["tovuq"],
  fish: ["baliq"],
  sausage: ["kolbasa", "kalbasa", "sosiska"],
  egg: ["tuxum"],
  rice: ["guruch"],
  pasta: ["makaron"],
  flour: ["un"],
  sugar: ["shakar", "qand"],
  salt: ["tuz"],
  oil: ["yog‘", "yog'", "yog"],
  butter: ["sariyog‘", "sariyog'", "sariyog", "saryog'", "maska"],
  cheese: ["pishloq", "sir"],
  cream: ["qaymoq"],
  yogurt: ["qatiq", "kefir", "yogurt", "yogurd", "tvorog"],
  icecream: ["muzqaymoq"],
  potato: ["kartoshka", "kartoshk"],
  onion: ["piyoz"],
  carrot: ["sabzi"],
  tomato: ["pomidor", "pamidor"],
  cucumber: ["bodring"],
  cabbage: ["karam"],
  garlic: ["sarimsoq"],
  pepper: ["qalampir"],
  lemon: ["limon"],
  orange: ["apelsin"],
  mandarin: ["mandarin"],
  pear: ["nok"],
  pomegranate: ["anor"],
  peach: ["shaftoli"],
  apricot: ["o'rik", "orik"],
  cherry: ["gilos", "olcha"],
  strawberry: ["qulupnay"],
  watermelon: ["tarvuz"],
  melon: ["qovun"],
  pineapple: ["ananas"],
  kiwi: ["kivi"],
  juice: ["sharbat", "sok"],
  jam: ["murabbo"],
  lemonade: ["limonad"],
  cola: ["kola", "pepsi", "fanta"],
  biscuit: ["pechenye", "pecheniy", "pechene"],
  candy: ["konfet"],
  cake: ["tort", "pirojniy"],
  honey: ["asal"],
  beans: ["loviya", "no'xat", "noxat", "mosh"],
  soap: ["sovun"],
  shampoo: ["shampun"],
} as const;

export type MissingId = keyof typeof MISSING;

export const MISSING_IDS = Object.keys(MISSING) as [MissingId, ...MissingId[]];

export const missingName = (id: MissingId): string => MISSING[id][0];

/** So‘ralgan, lekin do‘konda yo‘q narsa. `id` bo‘lmasa, nomi faqat ekranda ko‘rsatiladi. */
export type Missing = { id: MissingId | null; name: string };
