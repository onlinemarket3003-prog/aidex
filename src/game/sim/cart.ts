import { PRODUCTS, type ProductId } from "./catalog";

export type CartLine = { id: ProductId; quantity: number };

export function addToCart(cart: CartLine[], id: ProductId): CartLine[] {
  if (!cart.some((line) => line.id === id)) return [...cart, { id, quantity: 1 }];
  return cart.map((line) => (line.id === id ? { ...line, quantity: line.quantity + 1 } : line));
}

export function removeOne(cart: CartLine[], id: ProductId): CartLine[] {
  return cart
    .map((line) => (line.id === id ? { ...line, quantity: line.quantity - 1 } : line))
    .filter((line) => line.quantity > 0);
}

export function cartCount(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}

export function cartTotal(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity * PRODUCTS[line.id].price, 0);
}
