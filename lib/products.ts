export type ProductSize = {
  id: number;
  size: string;
  quantity: number;
  sort_order: number;
};

export type Product = {
  id: number;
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
