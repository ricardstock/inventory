import { supabase } from "@/lib/supabase";

export type ProductSize = {
  id: number;
  size: string;
  quantity: number;
  sort_order: number;
};

export type Product = {
  id: number;
  created_at: string;
  name: string;
  sku: string;
  price: number;
  retail_price: number | null;
  image_url: string | null;
  category: string | null;
  tags: string[] | null;
  notes: string | null;
  product_sizes: ProductSize[];
};

export const SOLD_OUT = "sold_out";
export const USED = "used";
export type EstadoProduto = "ativos" | "esgotados" | "inativos";

export function estadoProduto(tags: string[] | null, comStock: boolean): EstadoProduto {
  if (tags?.includes(SOLD_OUT)) return "esgotados";
  return comStock ? "ativos" : "inativos";
}

export function tagDeStock(tag: string) {
  return tag === "ready_to_ship" || tag === "last_unit";
}

export function stockTotal(produto: Product) {
  return (produto.product_sizes ?? []).reduce(
    (total, tamanho) => total + Math.max(0, Number(tamanho.quantity) || 0),
    0
  );
}

export async function loadCatalogProducts(signal: AbortSignal) {
  return loadProducts(signal, "catalog");
}

export async function loadAdminProducts(signal: AbortSignal) {
  return loadProducts(signal, "admin");
}

async function loadProducts(signal: AbortSignal, view: "catalog" | "admin") {
  const products: Product[] = [];
  // O Supabase pode limitar o número de linhas por resposta.
  const pageSize = 1000;
  while (true) {
    const table = supabase.from("products");
    const query = view === "admin"
      ? table.select("*, product_sizes (id, size, quantity, sort_order)", { count: "exact" })
      : table.select(`
          id, created_at, name, sku, price, retail_price, image_url, category, tags, notes,
          product_sizes (id, size, quantity, sort_order)
        `, { count: "exact" })
          // A relação opcional permite publicar esgotados mesmo sem tamanhos.
          .gt("product_sizes.quantity", 0)
          .or(`product_sizes.not.is.null,tags.cs.{${SOLD_OUT}}`);

    const { data, error, count } = await query
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .range(products.length, products.length + pageSize - 1)
      .abortSignal(signal);

    if (error) throw error;
    products.push(...data);
    if (!data.length || count === null || products.length >= count) return products;
  }
}
