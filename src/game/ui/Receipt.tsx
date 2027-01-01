import { ArrowLeft, Banknote, CheckCircle2, CreditCard, Loader2, ShoppingBag } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  getProductInfo,
  storeCartTotal,
  type CustomProduct,
  type StoreCartLine,
} from "../sim/admin";
import { formatSum } from "../sim/catalog";
import {
  paymentLabel,
  validateDeliveryDetails,
  type DeliveryDetails,
  type DeliveryErrors,
  type PaymentMethod,
} from "../sim/checkout";
import { politeTotal } from "../sim/receipt";

type Step = "summary" | "form" | "confirmed";

const DRAFT_KEY = "aidex_delivery_draft_v1";

function loadDraft(): DeliveryDetails {
  const fallback: DeliveryDetails = { name: "", phone: "", address: "", payment: "cash" };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DeliveryDetails>;
    return {
      name: typeof parsed.name === "string" ? parsed.name : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      address: typeof parsed.address === "string" ? parsed.address : "",
      payment: parsed.payment === "card" ? "card" : "cash",
    };
  } catch {
    return fallback;
  }
}

function saveDraft(details: DeliveryDetails) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(details));
  } catch {
    // localStorage may be unavailable in restricted contexts
  }
}

function makeOrderCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `ADX-${n}`;
}

export function Receipt({
  units,
  scanned,
  customProducts = [],
  priceOverrides,
  onFinish,
  onBack,
  onRepeat,
}: {
  units: string[];
  scanned: number;
  customProducts?: CustomProduct[];
  priceOverrides?: Record<string, number>;
  onFinish: () => void;
  onBack: () => void;
  onRepeat: (() => void) | null;
}) {
  const done = scanned >= units.length;
  const [step, setStep] = useState<Step>("summary");
  const [details, setDetails] = useState<DeliveryDetails>(loadDraft);
  const [errors, setErrors] = useState<DeliveryErrors>({});
  const [orderCode, setOrderCode] = useState("");

  const lines: StoreCartLine[] = [];
  for (const id of units.slice(0, scanned)) {
    const line = lines.find((l) => l.id === id);
    if (line) line.quantity += 1;
    else lines.push({ id, quantity: 1 });
  }
  const total = storeCartTotal(lines, customProducts, priceOverrides);

  const update = <K extends keyof DeliveryDetails>(key: K, value: DeliveryDetails[K]) => {
    setDetails((prev) => ({ ...prev, [key]: value }));
    if (key === "name" || key === "phone" || key === "address") {
      setErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned: DeliveryDetails = {
      name: details.name.trim(),
      phone: details.phone.trim(),
      address: details.address.trim(),
      payment: details.payment,
    };
    const nextErrors = validateDeliveryDetails(cleaned);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setDetails(cleaned);
    saveDraft(cleaned);
    const code = makeOrderCode();
    setOrderCode(code);
    setStep("confirmed");
    toast.success(`Buyurtma qabul qilindi (#${code})`);
  };

  const sizeClass =
    step === "form"
      ? "max-h-[80vh] lg:max-h-[84vh] lg:w-96"
      : step === "confirmed"
        ? "max-h-[76vh] lg:max-h-[80vh] lg:w-96"
        : "max-h-[55vh] lg:max-h-[70vh] lg:w-80";

  return (
    <section
      aria-label="Kassa cheki"
      className={`pointer-events-auto absolute inset-x-3 bottom-[calc(0.75rem_+_env(safe-area-inset-bottom))] mx-auto flex max-w-sm animate-in fade-in slide-in-from-bottom-4 flex-col rounded-3xl bg-card p-4 shadow-2xl lg:inset-x-auto lg:right-6 lg:top-24 lg:bottom-auto ${sizeClass}`}
    >
      {step === "summary" && (
        <>
          <p className="flex items-center justify-between gap-3 font-display text-lg font-bold">
            Kassa cheki
            <span className="text-sm font-medium text-muted-foreground tabular-nums">
              {scanned}/{units.length}
            </span>
          </p>
          <p
            aria-live="polite"
            className="mt-2 rounded-2xl bg-secondary px-3 py-2 text-sm font-medium"
          >
            <span className="font-bold">Malika: </span>
            {done ? politeTotal(total) : "Assalomu alaykum! Hozir hisoblab beraman."}
          </p>
          <ul className="my-2 min-h-0 flex-1 space-y-1 overflow-y-auto border-y border-dashed border-border py-2 text-sm">
            {lines.map((line) => {
              const info = getProductInfo(line.id, customProducts, priceOverrides);
              if (!info) return null;
              return (
                <li key={line.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {info.name} × {line.quantity}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatSum(info.price * line.quantity)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Jami</span>
            <span className="font-display text-2xl font-bold tabular-nums">{formatSum(total)}</span>
          </p>
          {done ? (
            <div className="mt-3 flex flex-col gap-2">
              <Button
                className="h-12 w-full rounded-full bg-tomato text-tomato-foreground hover:bg-tomato/90"
                onClick={() => setStep("form")}
              >
                <ShoppingBag className="size-4" /> Buyurtma qilish
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1 rounded-full" onClick={onBack}>
                  Do‘konga qaytish
                </Button>
                {onRepeat && (
                  <Button variant="ghost" className="flex-1 rounded-full" onClick={onRepeat}>
                    Yana eshitish
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Kassir skanerlayapti…
              <Button variant="link" className="h-auto p-0" onClick={onBack}>
                Bekor qilish
              </Button>
            </p>
          )}
        </>
      )}

      {step === "form" && (
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 rounded-full"
              aria-label="Chekka qaytish"
              onClick={() => setStep("summary")}
            >
              <ArrowLeft className="size-4" />
            </Button>
            <p className="font-display text-lg font-bold">Buyurtmani rasmiylashtirish</p>
          </div>

          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
            <div className="space-y-1">
              <Label htmlFor="order-name">Ism</Label>
              <Input
                id="order-name"
                value={details.name}
                maxLength={80}
                autoComplete="name"
                placeholder="Ismingiz"
                aria-invalid={Boolean(errors.name)}
                className="h-11 select-text rounded-xl"
                onChange={(e) => update("name", e.target.value)}
              />
              {errors.name && <p className="text-xs font-medium text-destructive">{errors.name}</p>}
            </div>

            <div className="space-y-1">
              <Label htmlFor="order-phone">Telefon raqami</Label>
              <Input
                id="order-phone"
                type="tel"
                value={details.phone}
                maxLength={24}
                autoComplete="tel"
                placeholder="+998 90 123 45 67"
                aria-invalid={Boolean(errors.phone)}
                className="h-11 select-text rounded-xl"
                onChange={(e) => update("phone", e.target.value)}
              />
              {errors.phone && (
                <p className="text-xs font-medium text-destructive">{errors.phone}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="order-address">Manzil</Label>
              <Textarea
                id="order-address"
                value={details.address}
                maxLength={240}
                rows={2}
                autoComplete="street-address"
                placeholder="Shahar, tuman, ko‘cha, uy raqami"
                aria-invalid={Boolean(errors.address)}
                className="min-h-16 select-text resize-none rounded-xl"
                onChange={(e) => update("address", e.target.value)}
              />
              {errors.address && (
                <p className="text-xs font-medium text-destructive">{errors.address}</p>
              )}
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium leading-none">To‘lov turi</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["card", "Karta", CreditCard],
                    ["cash", "Naqd", Banknote],
                  ] as [PaymentMethod, string, typeof CreditCard][]
                ).map(([value, label, Icon]) => {
                  const selected = details.payment === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update("payment", value)}
                      className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground shadow-sm"
                          : "border-border bg-secondary/60 text-foreground hover:bg-secondary"
                      }`}
                    >
                      <Icon className="size-4" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="mt-3 border-t border-dashed border-border pt-3">
            <p className="mb-2.5 flex items-baseline justify-between gap-3">
              <span className="text-sm text-muted-foreground">Jami summa</span>
              <span className="font-display text-xl font-bold tabular-nums">
                {formatSum(total)}
              </span>
            </p>
            <Button
              type="submit"
              className="h-12 w-full rounded-full bg-tomato text-tomato-foreground hover:bg-tomato/90"
            >
              Buyurtmani tasdiqlash
            </Button>
          </div>
        </form>
      )}

      {step === "confirmed" && (
        <div className="flex flex-col">
          <div className="flex flex-col items-center text-center">
            <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <CheckCircle2 className="size-7" />
            </span>
            <p className="mt-2 font-display text-xl font-bold">Buyurtmangiz qabul qilindi!</p>
            <p className="text-sm font-medium text-muted-foreground tabular-nums">
              Raqami: #{orderCode}
            </p>
          </div>

          <dl className="mt-3 space-y-1.5 rounded-2xl bg-secondary p-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Ism</dt>
              <dd className="min-w-0 truncate text-right font-semibold">{details.name}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Telefon</dt>
              <dd className="shrink-0 text-right font-semibold tabular-nums">{details.phone}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Manzil</dt>
              <dd className="min-w-0 break-words text-right font-semibold">{details.address}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">To‘lov turi</dt>
              <dd className="font-semibold">{paymentLabel(details.payment)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-dashed border-border pt-1.5">
              <dt className="text-muted-foreground">Jami</dt>
              <dd className="font-display text-base font-bold tabular-nums">{formatSum(total)}</dd>
            </div>
          </dl>

          <p className="mt-2.5 text-center text-xs text-muted-foreground">
            Malika: Tez orada operatorimiz siz bilan bog‘lanadi.
          </p>

          <Button className="mt-3 h-12 w-full rounded-full" onClick={onFinish}>
            Rahmat, yangi xarid
          </Button>
        </div>
      )}
    </section>
  );
}
