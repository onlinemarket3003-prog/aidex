import type { CustomStaffMember } from "./admin";
import { PRODUCTS, type ProductId } from "./catalog";
import { ISLAND, SHELF, SHELVES, STAND } from "./layout";
import type { Point } from "./movement";
import type { OrderLine } from "./order";
import { facing, findPath, follow, isFree } from "./path";

const SPEED = 2.8;
const PATROL_SPEED = 1.35;
const TAKE_TIME = 0.9;
const GIVE_TIME = 1.6;
const WORK_DURATION = 4.8;
const TALK_DURATION = 6.0;
const IDLE_PAUSE = 0.6;
const TALK_COOLDOWN = 16;

export type Customer = Point & { yaw: number };

export type SellerActivity = "none" | "pricing" | "arranging" | "checking" | "talking";

export type WorkSpot = {
  stand: Point;
  look: Point;
  activity: Exclude<SellerActivity, "none" | "talking">;
  label: string;
  productId: string | null;
};

export type CustomShelfInput = {
  x: number;
  z: number;
  rot: number;
  levels?: string[];
};

export type Seller = {
  id: string;
  name: string;
  role: string;
  home: Point;
  position: Point;
  heading: number;
  state:
    | "idle"
    | "toWork"
    | "working"
    | "toTalk"
    | "talking"
    | "toShelf"
    | "taking"
    | "toCustomer"
    | "giving"
    | "returning";
  activity: SellerActivity;
  heldProduct: string | null;
  path: Point[];
  job: OrderLine | null;
  shelf: Point;
  timer: number;
  workDuration: number;
  workIndex: number;
  workCount: number;
  talkPartnerId: string | null;
  talkSpot: Point | null;
  talkLineIndex: number;
  talkCooldown: number;
  walking: boolean;
  bubble: string;
  /** Vaqtinchalik gap (masalan, «bizda yo‘q»), ish pufakchasidan ustun turadi. */
  notice: string;
  noticeTime: number;
};

export type Staff = { sellers: Seller[]; queue: OrderLine[] };
export type Delivery = { seller: string; line: OrderLine };

const ACTIVITY_LABELS: Record<Exclude<SellerActivity, "none" | "talking">, string> = {
  pricing: "Narx qo‘yyapman",
  arranging: "Joyini to‘g‘rilayapman",
  checking: "Javonni tekshiryapman",
};

const ACTIVITY_ORDER: Exclude<SellerActivity, "none" | "talking">[] = [
  "arranging",
  "pricing",
  "checking",
];

/** Ikki xodim uchrashganda aytadigan tabiiy maslahatlashuv dialoglari. */
export const STAFF_DIALOGUES: [string, string][] = [
  [
    "Sut va nonni yangiladik, narxlar joyidami?",
    "Ha, tekshirdim! Yangi mahsulotlarni oldinga qo‘ydim.",
  ],
  ["Bugungi aksiyalar yaxshi ketayapti!", "Nonushta setini ham xaridorlarga taklif qilaylik."],
  ["Chap javonda shokolad kam qolibdi.", "Hozir olib borib chiroyli terib qo‘yaman."],
  ["Yangi kelgan ichimliklarga narx qo‘yildimi?", "Ha, hammasini birma-bir tekshirib chiqdim."],
  [
    "Mevalar bo‘limini yana bir ko‘rib chiqaylik.",
    "Xo‘p, men olma va bananlarni tartiblab qo‘yaman.",
  ],
  ["Bugun oila setiga talab katta ekan!", "Ajoyib, radioda ham e’lon berib turishibdi."],
];

const BUILTIN_SELLER_IDS = new Set(["builtin_jasur", "builtin_dilnoza"]);

const EXTRA_HOMES: Point[] = [
  { x: -4.2, z: 3.8 },
  { x: 4.2, z: 3.8 },
  { x: -1.4, z: 4.2 },
  { x: 1.4, z: 4.2 },
  { x: -3.2, z: -4.6 },
  { x: 3.2, z: -4.6 },
];

function isAvailable(s: Seller): boolean {
  return (
    s.state === "idle" ||
    s.state === "returning" ||
    s.state === "toWork" ||
    s.state === "working" ||
    s.state === "toTalk" ||
    s.state === "talking"
  );
}

function makeSeller(
  id: string,
  name: string,
  role: string,
  x: number,
  z: number,
  startWorkIndex: number,
  talkCooldown = TALK_COOLDOWN * 0.5,
): Seller {
  return {
    id,
    name,
    role,
    home: { x, z },
    position: { x, z },
    heading: 0,
    state: "idle",
    activity: "none",
    heldProduct: null,
    path: [],
    job: null,
    shelf: { x: 0, z: 0 },
    timer: 0,
    workDuration: WORK_DURATION,
    workIndex: startWorkIndex,
    workCount: 0,
    talkPartnerId: null,
    talkSpot: null,
    talkLineIndex: 0,
    talkCooldown,
    walking: false,
    bubble: "",
    notice: "",
    noticeTime: 0,
  };
}

export function createStaff(): Staff {
  return {
    sellers: [
      makeSeller("builtin_jasur", "Jasur", "Sotuvchi", -2.8, 2.6, -1, 7),
      makeSeller("builtin_dilnoza", "Dilnoza", "Sotuvchi", 2.8, 2.6, 3, 9),
    ],
    queue: [],
  };
}

/** Admin panelidan qo‘shilgan xodimlarni jonli jamoa bilan sinxronlaydi (faol buyurtmalarni buzmaydi). */
export function syncStaffRoster(staff: Staff, customMembers: CustomStaffMember[]) {
  // Only non-cashier staff patrol the aisles; cashiers stay rendered by the counter in Crew.tsx.
  const activeCustom = customMembers.filter((m) => m.role !== "Kassir");
  const validIds = new Set([...BUILTIN_SELLER_IDS, ...activeCustom.map((m) => m.id)]);

  staff.sellers = staff.sellers.filter((s) => validIds.has(s.id));

  activeCustom.forEach((member, idx) => {
    const existing = staff.sellers.find((s) => s.id === member.id);
    if (existing) {
      existing.name = member.name;
      existing.role = member.role;
      return;
    }
    const home = EXTRA_HOMES[idx % EXTRA_HOMES.length] ?? { x: 0, z: 3.5 };
    staff.sellers.push(
      makeSeller(
        member.id,
        member.name,
        member.role,
        home.x,
        home.z,
        (idx * 4 + 2) % 10,
        TALK_COOLDOWN * 0.65,
      ),
    );
  });
}

/** Hali topshirilmagan mahsulot bormi. */
export function isBusy(staff: Staff): boolean {
  return (
    staff.queue.length > 0 ||
    staff.sellers.some((s) => ["toShelf", "taking", "toCustomer"].includes(s.state))
  );
}

export function giveOrder(staff: Staff, lines: OrderLine[]) {
  staff.queue.push(...lines.map((line) => ({ ...line })));
}

/** Xaridorga javob beradigan sotuvchi: avval buyurtma bilan band bo‘lmagani. */
export function answerer(staff: Staff): Seller {
  const free = staff.sellers.find(isAvailable);
  return free ?? (staff.sellers[0] as Seller);
}

export function tell(seller: Seller, text: string) {
  seller.notice = text;
  seller.noticeTime = 5;
}

/** Do‘kondagi barcha ish nuqtalari: javonlar, meva oroli, kitob stendi va admin javonlari. */
export function workSpots(extraShelves: CustomShelfInput[] = []): WorkSpot[] {
  const spots: WorkSpot[] = [];
  const out = SHELF.depth / 2 + 0.56;

  SHELVES.forEach((s, shelfIdx) => {
    const cos = Math.cos(s.rot);
    const sin = Math.sin(s.rot);
    [-0.7, 0.7].forEach((along, subIdx) => {
      const lx = along;
      const lz = out;
      const lookZ = 0;
      const activity = ACTIVITY_ORDER[(shelfIdx + subIdx) % ACTIVITY_ORDER.length] ?? "arranging";
      const productId = s.levels[(shelfIdx + subIdx) % s.levels.length] ?? s.levels[0] ?? null;
      spots.push({
        stand: {
          x: s.x + lx * cos + lz * sin,
          z: s.z - lx * sin + lz * cos,
        },
        look: {
          x: s.x + lx * cos + lookZ * sin,
          z: s.z - lx * sin + lookZ * cos,
        },
        activity,
        label: ACTIVITY_LABELS[activity],
        productId,
      });
    });
  });

  // Meva oroli (old tomon)
  const front = ISLAND.z + ISLAND.depth / 2 + 0.55;
  const fruits: { x: number; id: ProductId }[] = [
    { x: -1.18, id: "apple" },
    { x: 0, id: "banana" },
    { x: 1.18, id: "grape" },
  ];
  fruits.forEach(({ x: crateX, id }, i) => {
    const activity = ACTIVITY_ORDER[i % ACTIVITY_ORDER.length] ?? "arranging";
    spots.push({
      stand: { x: ISLAND.x + crateX, z: front },
      look: { x: ISLAND.x + crateX, z: ISLAND.z },
      activity,
      label: ACTIVITY_LABELS[activity],
      productId: id,
    });
  });

  // Kitob stendi
  spots.push({
    stand: { x: STAND.x, z: STAND.z + 0.92 },
    look: { x: STAND.x, z: STAND.z },
    activity: "checking",
    label: ACTIVITY_LABELS.checking,
    productId: "gita",
  });

  // Admin panelidan qo‘shilgan javonlar (haqiqiy qo‘yilgan mahsulot bilan!)
  extraShelves.forEach((s, idx) => {
    const cos = Math.cos(s.rot);
    const sin = Math.sin(s.rot);
    const activity = ACTIVITY_ORDER[idx % ACTIVITY_ORDER.length] ?? "arranging";
    const populated = s.levels?.filter(Boolean) ?? [];
    const productId = populated.length > 0 ? (populated[idx % populated.length] ?? null) : null;
    spots.push({
      stand: { x: s.x + sin * out, z: s.z + cos * out },
      look: { x: s.x, z: s.z },
      activity,
      label: ACTIVITY_LABELS[activity],
      productId,
    });
  });

  return spots;
}

/** Sotuvchi mahsulot olish uchun turadigan joylar va u qaraydigan nuqtalar. */
export function pickupSpots(id: ProductId): { stand: Point; look: Point }[] {
  const front = ISLAND.z + ISLAND.depth / 2 + 0.45;
  const crates: Partial<Record<ProductId, number>> = { apple: -1.18, banana: 0, grape: 1.18 };
  const crate = crates[id];
  if (crate !== undefined) {
    const x = ISLAND.x + crate;
    return [{ stand: { x, z: front }, look: { x, z: ISLAND.z } }];
  }
  if (id === "gita") {
    return [{ stand: { x: STAND.x, z: STAND.z + 0.9 }, look: { x: STAND.x, z: STAND.z } }];
  }
  return SHELVES.filter((s) => s.levels.includes(id)).map((s) => {
    const out = SHELF.depth / 2 + 0.45;
    return {
      stand: { x: s.x + Math.sin(s.rot) * out, z: s.z + Math.cos(s.rot) * out },
      look: { x: s.x, z: s.z },
    };
  });
}

/** Xaridorning oldidagi nuqta; bir nechta sotuvchi yonma-yon turadi. */
function meetingPoint(customer: Customer, index: number, total = 2): Point {
  const side = (index - (total - 1) / 2) * 0.85;
  return {
    x: customer.x - Math.sin(customer.yaw) * 2 + Math.cos(customer.yaw) * side,
    z: customer.z - Math.cos(customer.yaw) * 2 - Math.sin(customer.yaw) * side,
  };
}

function walk(s: Seller, dt: number, speed = SPEED): boolean {
  const next = follow(s.position, s.path, speed * dt);
  s.walking = next.x !== s.position.x || next.z !== s.position.z;
  if (s.walking) s.heading = facing(s.position, next);
  s.position = next;
  return s.path.length === 0;
}

function releasePartner(s: Seller, sellers: Seller[]) {
  if (!s.talkPartnerId) return;
  const partner = sellers.find((other) => other.id === s.talkPartnerId);
  if (partner && partner.talkPartnerId === s.id) {
    partner.talkPartnerId = null;
    partner.talkSpot = null;
    partner.talkCooldown = TALK_COOLDOWN;
    if (partner.state === "toTalk" || partner.state === "talking") {
      partner.state = "idle";
      partner.activity = "none";
      partner.bubble = "";
      partner.timer = 0;
    }
  }
  s.talkPartnerId = null;
  s.talkSpot = null;
}

/** Ikki bo‘sh sotuvchi uchun ochiq yo‘lakda maslahatlashish nuqtasini tanlaydi. */
function findTalkSpots(
  a: Seller,
  b: Seller,
): { center: Point; standA: Point; standB: Point } | null {
  const midX = (a.position.x + b.position.x) / 2;
  const midZ = (a.position.z + b.position.z) / 2;
  const fallbacks: Point[] = [
    { x: midX, z: midZ },
    { x: 0, z: 2.2 },
    { x: -2.4, z: 2.2 },
    { x: 2.4, z: 2.2 },
    { x: 0, z: -2.2 },
  ];
  for (const center of fallbacks) {
    const standA = { x: center.x - 0.52, z: center.z };
    const standB = { x: center.x + 0.52, z: center.z };
    if (isFree(standA) && isFree(standB)) {
      return { center, standA, standB };
    }
  }
  return null;
}

function tryStartConsultation(a: Seller, sellers: Seller[], index: number): boolean {
  if (sellers.length < 2 || a.talkCooldown > 0 || a.workCount < 1) return false;
  const partner = sellers.find(
    (other) =>
      other.id !== a.id &&
      other.talkCooldown <= 0 &&
      (other.state === "idle" || other.state === "working" || other.state === "toWork"),
  );
  if (!partner) return false;
  const spots = findTalkSpots(a, partner);
  if (!spots) return false;

  const lineIdx = (a.workCount + partner.workCount + index) % STAFF_DIALOGUES.length;
  const standA = a.position.x <= partner.position.x ? spots.standA : spots.standB;
  const standB = a.position.x <= partner.position.x ? spots.standB : spots.standA;

  a.state = "toTalk";
  a.activity = "none";
  a.heldProduct = null;
  a.talkPartnerId = partner.id;
  a.talkSpot = standB;
  a.talkLineIndex = lineIdx;
  a.path = findPath(a.position, standA);
  a.timer = 0;
  a.bubble = "";

  partner.state = "toTalk";
  partner.activity = "none";
  partner.heldProduct = null;
  partner.talkPartnerId = a.id;
  partner.talkSpot = standA;
  partner.talkLineIndex = lineIdx;
  partner.path = findPath(partner.position, standB);
  partner.timer = 0;
  partner.bubble = "";

  return true;
}

function assignNextWork(s: Seller, sellers: Seller[], spots: WorkSpot[], index: number) {
  if (!spots.length) return;
  const total = spots.length;
  const used = new Set(sellers.filter((o) => o.id !== s.id).map((o) => o.workIndex));
  const stride = index % 2 === 0 ? 5 : 3;
  let candidate = (((s.workIndex + stride) % total) + total) % total;
  let guard = 0;
  while (used.has(candidate) && guard < total) {
    candidate = (candidate + 1) % total;
    guard += 1;
  }
  const spot = spots[candidate];
  if (!spot) return;

  s.workIndex = candidate;
  s.workCount += 1;
  s.shelf = spot.look;
  s.activity = ACTIVITY_ORDER[(s.workCount + index) % ACTIVITY_ORDER.length] ?? spot.activity;
  s.heldProduct = spot.productId;
  s.workDuration = WORK_DURATION + ((s.workCount + index) % 3) * 0.9;
  s.path = findPath(s.position, spot.stand);
  s.state = "toWork";
  s.timer = 0;
  s.bubble = "";
}

/** Sotuvchilarni bir qadam oldinga suradi va topshirilgan mahsulotlarni qaytaradi. */
export function advance(
  staff: Staff,
  dt: number,
  customer: Customer,
  onTake?: (job: Delivery) => void,
  extraShelves: CustomShelfInput[] = [],
): Delivery[] {
  const delivered: Delivery[] = [];
  const spotsCache = workSpots(extraShelves);
  const totalSellers = staff.sellers.length;

  staff.sellers.forEach((s, index) => {
    s.talkCooldown = Math.max(0, s.talkCooldown - dt);

    if (isAvailable(s) && staff.queue.length) {
      const line = staff.queue.shift();
      if (!line) return;
      releasePartner(s, staff.sellers);
      const spots = pickupSpots(line.id);
      spots.sort(
        (a, b) =>
          Math.hypot(a.stand.x - s.position.x, a.stand.z - s.position.z) -
          Math.hypot(b.stand.x - s.position.x, b.stand.z - s.position.z),
      );
      const [spot] = spots;
      if (!spot) return;
      s.job = line;
      s.activity = "none";
      s.heldProduct = null;
      s.shelf = spot.look;
      s.path = findPath(s.position, spot.stand);
      s.state = "toShelf";
      s.timer = 0;
      s.bubble = `Xo‘p bo‘ladi! ${PRODUCTS[line.id].name} olib kelaman`;
      onTake?.({ seller: s.name, line });
    }

    s.timer += dt;
    s.noticeTime = Math.max(0, s.noticeTime - dt);
    if (!s.noticeTime) s.notice = "";

    switch (s.state) {
      case "toWork":
        if (walk(s, dt, PATROL_SPEED)) {
          s.state = "working";
          s.timer = 0;
          s.walking = false;
          s.heading = facing(s.position, s.shelf);
          s.bubble =
            s.activity !== "none" && s.activity !== "talking"
              ? ACTIVITY_LABELS[s.activity]
              : ACTIVITY_LABELS.arranging;
        }
        break;
      case "working":
        s.walking = false;
        s.heading = facing(s.position, s.shelf);
        if (s.timer >= s.workDuration) {
          s.bubble = "";
          if (!tryStartConsultation(s, staff.sellers, index)) {
            assignNextWork(s, staff.sellers, spotsCache, index);
          }
        }
        break;
      case "toTalk":
        if (walk(s, dt, PATROL_SPEED)) {
          const partner = staff.sellers.find((o) => o.id === s.talkPartnerId);
          s.walking = false;
          s.state = "talking";
          s.activity = "talking";
          s.timer = 0;
          if (partner) s.heading = facing(s.position, partner.position);
        }
        break;
      case "talking": {
        const partner = staff.sellers.find((o) => o.id === s.talkPartnerId);
        s.walking = false;
        s.activity = "talking";
        if (!partner) {
          s.talkPartnerId = null;
          s.talkCooldown = TALK_COOLDOWN;
          s.bubble = "";
          assignNextWork(s, staff.sellers, spotsCache, index);
          break;
        }
        s.heading = facing(s.position, partner.position);
        const dialogue = STAFF_DIALOGUES[s.talkLineIndex % STAFF_DIALOGUES.length] ?? [
          "Ishlar joyidami?",
          "Ha, hamma javonlar tartibda!",
        ];
        const isFirstSpeaker = s.id.localeCompare(partner.id) <= 0;
        const turn = s.timer < TALK_DURATION * 0.5 ? 0 : 1;
        s.bubble =
          (turn === 0) === isFirstSpeaker ? (isFirstSpeaker ? dialogue[0] : dialogue[1]) : "";
        if (s.timer >= TALK_DURATION) {
          s.bubble = "";
          s.talkCooldown = TALK_COOLDOWN;
          releasePartner(s, staff.sellers);
          assignNextWork(s, staff.sellers, spotsCache, index);
        }
        break;
      }
      case "toShelf":
        if (walk(s, dt, SPEED)) {
          s.state = "taking";
          s.timer = 0;
          s.heading = facing(s.position, s.shelf);
        }
        break;
      case "taking":
        s.walking = false;
        if (s.timer >= TAKE_TIME) {
          s.state = "toCustomer";
          s.path = findPath(s.position, meetingPoint(customer, index, totalSellers));
          s.timer = 0;
          s.bubble = "";
        }
        break;
      case "toCustomer": {
        const target = meetingPoint(customer, index, totalSellers);
        // Xaridor yurib ketsa, yo‘l qayta hisoblanadi.
        if (s.timer > 0.7) {
          s.path = findPath(s.position, target);
          s.timer = 0;
        }
        const arrived = walk(s, dt, SPEED);
        const close = Math.hypot(customer.x - s.position.x, customer.z - s.position.z) < 1.3;
        if ((arrived || close) && s.job) {
          s.state = "giving";
          s.timer = 0;
          s.walking = false;
          s.path = [];
          s.heading = facing(s.position, customer);
          s.bubble = `Marhamat, ${s.job.quantity} ta ${PRODUCTS[s.job.id].name.toLowerCase()}!`;
          delivered.push({ seller: s.name, line: s.job });
        }
        break;
      }
      case "giving":
        if (s.timer >= GIVE_TIME) {
          s.job = null;
          s.heldProduct = null;
          s.bubble = "";
          s.state = "returning";
          s.activity = "none";
          s.timer = 0;
          assignNextWork(s, staff.sellers, spotsCache, index);
        }
        break;
      case "returning":
        if (walk(s, dt, PATROL_SPEED)) {
          s.state = "idle";
          s.timer = 0;
        }
        break;
      case "idle":
        s.walking = false;
        if (s.timer >= IDLE_PAUSE + (index % 3) * 0.45) {
          assignNextWork(s, staff.sellers, spotsCache, index);
        }
        break;
    }
  });
  return delivered;
}
