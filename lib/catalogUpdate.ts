import { supabase } from "@/lib/supabase";

// A data tem de sobreviver à remoção do último produto do catálogo.
const bucket = supabase.storage.from("product-images");
const path = "catalog/last-update.json";

export async function recordCatalogUpdate() {
  try {
    const updatedAt = new Date().toISOString();
    const { error } = await bucket.upload(path, JSON.stringify({ updatedAt }), {
      contentType: "application/json",
      cacheControl: "0",
      upsert: true,
    });
    if (error) throw error;
  } catch (error) {
    // O produto já foi guardado. Não repetir a operação se apenas a data falhar.
    console.warn("Não foi possível registar a atualização do catálogo.", error);
  }
}

export async function readCatalogUpdate(signal: AbortSignal) {
  try {
    const { data } = bucket.getPublicUrl(path);
    const response = await fetch(data.publicUrl, { cache: "no-store", signal });
    if (!response.ok) return null;

    const { updatedAt } = await response.json();
    const timestamp = Date.parse(response.headers.get("Last-Modified") || updatedAt);
    return Number.isFinite(timestamp) ? timestamp : null;
  } catch {
    // Antes da primeira edição, o site usa a publicação e a criação dos artigos.
    return null;
  }
}
