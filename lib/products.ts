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

export function stockTotal(produto: Product) {
  return (produto.product_sizes ?? []).reduce(
    (total, tamanho) => total + Math.max(0, Number(tamanho.quantity) || 0),
    0
  );
}

export async function loadAvailableProducts(signal: AbortSignal) {
  const products: Product[] = [];
  // O Supabase pode limitar o número de linhas por resposta.
  const pageSize = 1000;
  while (true) {
    const { data, error, count } = await supabase
      .from("products")
      .select(`
        id, created_at, name, sku, price, retail_price, image_url, category, tags, notes,
        product_sizes!inner (id, size, quantity, sort_order)
      `, { count: "exact" })
      .gt("product_sizes.quantity", 0)
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: false })
      .range(products.length, products.length + pageSize - 1)
      .abortSignal(signal);

    if (error) throw error;
    products.push(...data);
    if (!data.length || count === null || products.length >= count) return products;
  }
}
