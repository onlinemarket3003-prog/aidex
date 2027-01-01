import { Minus, Plus, ShoppingBasket } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import {
  getProductInfo,
  storeCartCount,
  storeCartTotal,
  type CustomProduct,
  type StoreCartLine,
} from "../sim/admin";
import { formatSum } from "../sim/catalog";

export function CartSheet({
  open,
  cart,
  customProducts = [],
  priceOverrides,
  onOpenChange,
  onAdd,
  onRemove,
  onClear,
  onCheckout,
}: {
  open: boolean;
  cart: StoreCartLine[];
  customProducts?: CustomProduct[];
  priceOverrides?: Record<string, number>;
  onOpenChange: (open: boolean) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onCheckout: () => void;
}) {
  const count = storeCartCount(cart);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-[88vw] flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5 text-left">
          <SheetTitle className="font-display text-2xl">Savat</SheetTitle>
          <SheetDescription>
            {count ? `${count} ta mahsulot tanlandi` : "Savatingiz hozircha bo‘sh"}
          </SheetDescription>
        </SheetHeader>

        {count === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <ShoppingBasket className="size-12 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">
              Rastaga yaqin boring va yoqqan mahsulotni savatga qo‘shing.
            </p>
            <Button onClick={() => onOpenChange(false)}>Xaridni davom ettirish</Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-border overflow-y-auto px-5">
              {cart.map((line) => {
                const product = getProductInfo(line.id, customProducts, priceOverrides);
                if (!product) return null;
                return (
                  <li
                    key={line.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4"
                  >
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="size-10 rounded-xl bg-secondary/50 object-contain p-0.5"
                      />
                    ) : (
                      <span
                        className="size-10 rounded-full border-4 border-secondary"
                        style={{ backgroundColor: product.color }}
                        aria-hidden
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{product.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatSum(product.price * line.quantity)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        className="rounded-full"
                        aria-label={`${product.name}: bittaga kamaytirish`}
                        onClick={() => onRemove(line.id)}
                      >
                        <Minus />
                      </Button>
                      <span className="w-6 text-center font-semibold tabular-nums">
                        {line.quantity}
                      </span>
                      <Button
                        size="icon"
                        variant="outline"
                        className="rounded-full"
                        aria-label={`${product.name}: bittaga ko‘paytirish`}
                        onClick={() => onAdd(line.id)}
                      >
                        <Plus />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="border-t border-border bg-secondary p-5">
              <div className="mb-3 flex items-baseline justify-between gap-3">
                <span className="text-muted-foreground">Jami</span>
                <span className="font-display text-2xl font-bold tabular-nums">
                  {formatSum(storeCartTotal(cart, customProducts, priceOverrides))}
                </span>
              </div>
              <Button className="mb-2 h-12 w-full" onClick={onCheckout}>
                Kassaga borish
              </Button>
              <Button variant="outline" className="w-full" onClick={onClear}>
                Savatni tozalash
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
