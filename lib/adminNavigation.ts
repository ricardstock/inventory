import type { EstadoProduto } from "@/lib/products";

export function estadoPainel(estado: string | null): EstadoProduto {
  return estado === "inativos" || estado === "esgotados" ? estado : "ativos";
}

export function adminUrl(estado: EstadoProduto) {
  return estado === "ativos" ? "/inventory/admin/" : `/inventory/admin/?estado=${estado}`;
}

export function voltarAoPainel() {
  const estado = new URLSearchParams(window.location.search).get("estado");
  window.location.href = adminUrl(estadoPainel(estado));
}
