import type { CartLine } from "./cart";
import type { ProductId } from "./catalog";
import { COUNTER } from "./layout";
import { CART_AHEAD, CART_RADIUS } from "./trolley";

/** Xaridor kassada turadigan joy va qarash yo‘nalishi: savat peshtaxta oldiga sig‘adi. */
export const CUSTOMER_SPOT = {
  x: COUNTER.x,
  z: COUNTER.z - COUNTER.depth / 2 - CART_AHEAD - CART_RADIUS - 0.05,
  yaw: Math.PI,
};
export const CASHIER_SPOT = { x: COUNTER.x, z: COUNTER.z + 0.75 };

export type Checkout = {
  units: string[];
  scanned: number;
  elapsed: number;
  /** Bitta mahsulotni skanerlash vaqti */
  interval: number;
};

export function createCheckout(cart: { id: string; quantity: number }[]): Checkout {
  const units = cart.flatMap((line) => Array.from({ length: line.quantity }, () => line.id));
  const interval = Math.min(0.9, Math.max(0.25, 8 / (units.length || 1)));
  return { units, scanned: 0, elapsed: 0, interval };
}

/** Skanerlashni davom ettiradi; yangi mahsulot o‘tsa `true` qaytaradi. */
export function scan(checkout: Checkout, dt: number): boolean {
  if (checkout.scanned >= checkout.units.length) return false;
  checkout.elapsed += dt;
  if (checkout.elapsed < checkout.interval) return false;
  checkout.elapsed = 0;
  checkout.scanned += 1;
  return true;
}

export type PaymentMethod = "card" | "cash";

export type DeliveryDetails = {
  name: string;
  phone: string;
  address: string;
  payment: PaymentMethod;
};

export type DeliveryErrors = Partial<Record<"name" | "phone" | "address", string>>;

/** Buyurtma ma’lumotlarini tekshiradi: ism, telefon raqami va manzil to‘ldirilgan bo‘lishi kerak. */
export function validateDeliveryDetails(details: DeliveryDetails): DeliveryErrors {
  const errors: DeliveryErrors = {};
  if (details.name.trim().length < 2) {
    errors.name = "Ismingizni kiriting";
  }
  const digits = details.phone.replace(/\D/g, "");
  if (digits.length < 7) {
    errors.phone = "Telefon raqamingizni to‘g‘ri kiriting";
  }
  if (details.address.trim().length < 4) {
    errors.address = "Yetkazib berish manzilini kiriting";
  }
  return errors;
}

export function paymentLabel(method: PaymentMethod): string {
  return method === "card" ? "Karta" : "Naqd";
}
