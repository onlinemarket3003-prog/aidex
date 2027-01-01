import { describe, expect, it } from "vitest";

import { EMPTY_ADMIN_STATE } from "@/game/sim/admin";
import {
  UZBEK_RADIO_STATIONS,
  buildAnnouncementScript,
  buildRadioAnnouncements,
  buildRadioNewsBroadcast,
  cleanIcyTitle,
} from "@/game/sim/radio";

describe("do‘kon radiosi", () => {
  it("haqiqiy o‘zbek xit radio stansiyalari ro‘yxati mavjud", () => {
    expect(UZBEK_RADIO_STATIONS.length).toBeGreaterThanOrEqual(3);
    UZBEK_RADIO_STATIONS.forEach((s) => {
      expect(s.name.length).toBeGreaterThan(2);
      expect(
        s.streamUrl.startsWith("https://") || s.streamUrl.startsWith("/api/radio-stream?"),
      ).toBe(true);
    });
  });

  it("ICY qo‘shiq nomidan stansiya qo‘shimchalarini tozalaydi", () => {
    expect(cleanIcyTitle("Husan - Jonim Azizam - MarsFm.Uz")).toBe("Husan — Jonim Azizam");
    expect(cleanIcyTitle("DJ Piligrim - Seni man")).toBe("DJ Piligrim — Seni man");
    expect(cleanIcyTitle("")).toBeNull();
  });

  it("aksiya, yangilik va setlardan jonli radio e’lonlari va suxandon matni tuziladi", () => {
    const announcements = buildRadioAnnouncements({
      ...EMPTY_ADMIN_STATE,
      products: [
        {
          id: "prod_cola",
          name: "Coca-Cola",
          unit: "1 L",
          price: 12000,
          color: "#c9452f",
          imageUrl: null,
          shape: "bottle",
          promoBadge: "-25%",
          createdAt: 1,
        },
      ],
      banners: [
        {
          id: "b1",
          kind: "wall",
          title: "KATTA AKSIYA",
          subtitle: "Shirinliklarga",
          badge: "-30%",
          color: "#c9452f",
          imageUrl: null,
          x: 0,
          y: 2.3,
          z: -7.9,
          rot: 0,
        },
      ],
    });

    expect(announcements.some((a) => a.kind === "yangilik")).toBe(true);
    expect(announcements.some((a) => a.kind === "aksiya" && a.text.includes("Coca-Cola"))).toBe(
      true,
    );
    expect(announcements.some((a) => a.kind === "aksiya" && a.text.includes("KATTA AKSIYA"))).toBe(
      true,
    );
    expect(announcements.some((a) => a.kind === "set" && a.text.includes("Nonushta seti"))).toBe(
      true,
    );

    const script = buildAnnouncementScript({
      kind: "product_promo",
      name: "Olma",
      badge: "-20%",
      price: 15000,
    });
    expect(script).toContain("Olma");
    expect(script).toContain("-20%");
    expect(script).toContain("15");
  });

  it("har qo‘shiq tugaganda 30 soniyalik sof o‘zbekcha do‘kon yangiliklari matni tuziladi", () => {
    const admin = {
      ...EMPTY_ADMIN_STATE,
      products: [
        {
          id: "prod_choy",
          name: "Ko‘k choy",
          unit: "100 g",
          price: 18000,
          color: "#2f6e49",
          imageUrl: null,
          shape: "box" as const,
          promoBadge: "-15%",
          createdAt: 1,
        },
      ],
    };

    const seg0 = buildRadioNewsBroadcast(admin, 0, "Munisa Rizayeva — Qaytmaydi");
    const seg1 = buildRadioNewsBroadcast(admin, 1);
    const seg2 = buildRadioNewsBroadcast(admin, 2);

    expect(seg0.text).toContain("Munisa Rizayeva");
    expect(seg0.text).toContain("Ko‘k choy");
    expect(seg0.text.length).toBeGreaterThanOrEqual(380);
    expect(seg0.text.length).toBeLessThanOrEqual(900);
    expect(seg1.text).toContain("Oila seti");
    expect(seg1.text).not.toBe(seg0.text);
    expect(seg2.text).not.toBe(seg1.text);
  });
});
