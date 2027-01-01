export type ProductId =
  | "apple"
  | "banana"
  | "grape"
  | "bread"
  | "milk"
  | "coffee"
  | "tea"
  | "cereal"
  | "water"
  | "chocolate"
  | "gita";

export type Product = {
  id: ProductId;
  name: string;
  unit: string;
  /** So‘m */
  price: number;
  color: string;
};

/** Namunaviy mahsulotlar va narxlar. */
export const PRODUCTS: Record<ProductId, Product> = {
  apple: { id: "apple", name: "Qizil olma", unit: "1 kg", price: 18000, color: "#c9372c" },
  banana: { id: "banana", name: "Banan", unit: "1 kg", price: 24000, color: "#eebd2b" },
  grape: { id: "grape", name: "Uzum", unit: "1 kg", price: 28000, color: "#6b3a78" },
  bread: { id: "bread", name: "Issiq non", unit: "1 dona", price: 6000, color: "#c98a46" },
  milk: { id: "milk", name: "Sut", unit: "1 litr", price: 14000, color: "#3f7fc4" },
  coffee: { id: "coffee", name: "Qahva", unit: "250 g", price: 55000, color: "#5a3522" },
  tea: { id: "tea", name: "Ko‘k choy", unit: "100 g", price: 22000, color: "#2f7d55" },
  cereal: { id: "cereal", name: "Bo‘tqa yormasi", unit: "400 g", price: 32000, color: "#e8802a" },
  water: { id: "water", name: "Gazsiz suv", unit: "1,5 litr", price: 5000, color: "#5fb4d8" },
  chocolate: { id: "chocolate", name: "Shokolad", unit: "90 g", price: 15000, color: "#7a3f2a" },
  gita: { id: "gita", name: "Bhagavad-gita", unit: "kitob", price: 85000, color: "#2d6fb0" },
};

export function formatSum(value: number): string {
  return `${String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so‘m`;
}
