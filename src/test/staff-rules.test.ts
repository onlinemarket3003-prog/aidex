import { describe, expect, it } from "vitest";

import { createCheckout, scan } from "@/game/sim/checkout";
import { parseCommand } from "@/game/sim/order";
import { sellerSentence, sorry } from "@/game/sim/phrases";
import { findPath, isFree } from "@/game/sim/path";
import { politeTotal } from "@/game/sim/receipt";
import { advance, createStaff, giveOrder, isBusy, type Delivery } from "@/game/sim/staff";

const customer = { x: 0, z: 6.4, yaw: 0 };

describe("sotuvchilar va kassir", () => {
  it("ovozda aytilgan mahsulot va sonni tushunadi", () => {
    expect(parseCommand("Menga ikkita olma, bitta non va uch litr sut olib keling.")).toEqual({
      kind: "order",
      lines: [
        { id: "apple", quantity: 2 },
        { id: "bread", quantity: 1 },
        { id: "milk", quantity: 3 },
      ],
      missing: [],
    });
  });

  it("2 ta sotuvchi aytilgan narsani olib keladi", () => {
    const staff = createStaff();
    giveOrder(staff, [
      { id: "coffee", quantity: 1 },
      { id: "water", quantity: 2 },
      { id: "apple", quantity: 3 },
    ]);
    const done: Delivery[] = [];
    for (let i = 0; i < 1200; i++) done.push(...advance(staff, 0.05, customer));
    expect(staff.sellers).toHaveLength(2);
    expect(new Set(done.map((d) => d.seller)).size).toBe(2);
    expect(done.map((d) => `${d.line.id}:${d.line.quantity}`).sort()).toEqual([
      "apple:3",
      "coffee:1",
      "water:2",
    ]);
  });

  it("oxirgi mahsulot topshirilishi bilan kassaga o‘tish mumkin", () => {
    const staff = createStaff();
    giveOrder(staff, [{ id: "bread", quantity: 1 }]);
    expect(isBusy(staff)).toBe(true);
    for (let i = 0; i < 1200; i++) if (advance(staff, 0.05, customer).length) break;
    expect(isBusy(staff)).toBe(false);
  });

  it("sotuvchi yo‘li rasta ustidan o‘tmaydi", () => {
    let from = { x: -6.5, z: -0.3 };
    for (const to of findPath(from, { x: 6.5, z: -3.6 })) {
      for (let t = 0; t <= 1; t += 0.05) {
        const p = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
        expect(isFree(p)).toBe(true);
      }
      from = to;
    }
  });

  it("kassir har bir olingan mahsulotni skanerdan o‘tkazadi", () => {
    const checkout = createCheckout([
      { id: "apple", quantity: 2 },
      { id: "bread", quantity: 1 },
    ]);
    let beeps = 0;
    for (let i = 0; i < 400; i++) if (scan(checkout, 0.05)) beeps += 1;
    expect(beeps).toBe(3);
  });

  it("jami summani muloyimlik bilan aytadi", () => {
    expect(politeTotal(42000)).toBe(
      "Xaridingiz uchun katta rahmat! Jami qirq ikki ming so‘m bo‘ldi. Sizni yana kutib qolamiz.",
    );
  });

  it("yo‘q narsa so‘ralsa «bizda yo‘q» deydi", () => {
    for (const text of ["Bir kilo go‘sht olib keling", "Tuxum bormi?", "Menga mango bering"]) {
      expect(parseCommand(text)).toMatchObject({ kind: "order", lines: [] });
    }
    const parsed = parseCommand("Ikkita go‘sht va bitta non olib keling");
    expect(parsed).toMatchObject({
      lines: [{ id: "bread", quantity: 1 }],
      missing: [{ id: "meat" }],
    });
    if (parsed.kind === "order") {
      expect(sorry(parsed.missing)).toBe("Kechirasiz, bizda go‘sht yo‘q.");
    }
    expect(parseCommand("olma sharbati bering")).toMatchObject({
      lines: [],
      missing: [{ name: "olma sharbati" }],
    });
  });

  it("do‘konda bor narsani «yo‘q» demaydi", () => {
    for (const text of [
      "sutli shokolad olib keling",
      "Menga yangi issiq non bering, iltimos",
      "Jasur, tezroq gazsiz suv olib kel",
      "Bhagavad-gita kitobini olib keling",
      "olma ikkita, banan uchta",
    ]) {
      expect(parseCommand(text)).toMatchObject({ kind: "order", missing: [] });
    }
    expect(parseCommand("hisoblab bering")).toEqual({ kind: "checkout" });
    expect(parseCommand("salom")).toEqual({ kind: "unknown" });
  });

  it("sotuvchi gapini ma’lum mahsulotlardan tuzadi", () => {
    expect(
      sellerSentence({
        kind: "accept",
        seller: "Jasur",
        lines: [{ id: "apple", quantity: 2 }],
        missing: ["meat"],
      }),
    ).toBe("Xo‘p bo‘ladi! ikkita qizil olma. Hozir olib kelamiz. Kechirasiz, bizda go‘sht yo‘q.");
  });

  it("sotuvchilar javonlar orasida jonli yurib ishlaydi va buyurtmada darhol keladi", () => {
    const staff = createStaff();
    const startPositions = staff.sellers.map((s) => ({ ...s.position }));
    const seenActivities = new Set<string>();
    const seenWorkSpots = new Set<number>();

    const customShelf = [{ x: 0.5, z: -5.2, rot: 0 }];
    for (let i = 0; i < 600; i++) {
      advance(staff, 0.05, customer, undefined, customShelf);
      expect(isBusy(staff)).toBe(false);
      staff.sellers.forEach((s) => {
        if (s.state === "working" && s.activity !== "none") {
          seenActivities.add(s.activity);
          seenWorkSpots.add(s.workIndex);
        }
      });
    }

    const moved = staff.sellers.some((s, idx) => {
      const start = startPositions[idx];
      return (
        start !== undefined && Math.hypot(s.position.x - start.x, s.position.z - start.z) > 0.5
      );
    });
    expect(moved).toBe(true);
    expect(seenActivities.size).toBeGreaterThanOrEqual(2);
    expect(seenWorkSpots.size).toBeGreaterThanOrEqual(2);

    giveOrder(staff, [{ id: "milk", quantity: 1 }]);
    expect(isBusy(staff)).toBe(true);
    const delivered: Delivery[] = [];
    for (let i = 0; i < 1200; i++) {
      delivered.push(...advance(staff, 0.05, customer, undefined, customShelf));
      if (delivered.length) break;
    }
    expect(delivered).toHaveLength(1);
    expect(delivered[0]?.line).toEqual({ id: "milk", quantity: 1 });
    expect(isBusy(staff)).toBe(false);
  });

  it("sotuvchilar haqiqiy mahsulot ushlaydi, gaplashadi va yangi xodim qo‘shiladi", async () => {
    const { syncStaffRoster } = await import("@/game/sim/staff");
    const staff = createStaff();
    syncStaffRoster(staff, [
      {
        id: "staff_aziz",
        name: "Aziz",
        role: "Maslahatchi",
        shirt: "#3f7fc4",
        apron: "#1f4a3a",
        skin: "#d9a577",
        hair: "#231712",
        longHair: false,
      },
    ]);
    expect(staff.sellers).toHaveLength(3);

    let sawHeldProduct = false;
    let sawTalking = false;
    for (let i = 0; i < 1400; i++) {
      advance(staff, 0.05, customer, undefined, [
        { x: 0.5, z: -5.2, rot: 0, levels: ["milk", "", ""] },
      ]);
      for (const s of staff.sellers) {
        if (s.state === "working" && s.heldProduct) sawHeldProduct = true;
        if (s.state === "talking" && s.activity === "talking") sawTalking = true;
      }
      if (sawHeldProduct && sawTalking) break;
    }

    expect(sawHeldProduct).toBe(true);
    expect(sawTalking).toBe(true);
  });
});
