import { supabase } from "@/lib/supabase";

// Os triggers registam a alteração mesmo que o navegador feche antes de voltar ao painel.
async function databaseUpdate(signal?: AbortSignal) {
  try {
    const query = supabase.from("catalog_last_update").select("*").eq("id", 1);
    if (signal) query.abortSignal(signal);
    const { data } = await query.maybeSingle();
    const timestamp = Date.parse(data?.updated_at);
    return Number.isFinite(timestamp) ? { timestamp, analytics: data.analytics_enabled === true } : null;
  } catch {
    return null;
  }
}

// Compatibilidade com instalações anteriores à migração do catálogo.
const bucket = supabase.storage.from("product-images");
const path = "catalog/last-update.json";
export const catalogUpdateKey = `inventory:last-update:${process.env.NEXT_PUBLIC_SUPABASE_URL}`;

function localCatalogUpdate() {
  try {
    return Date.parse(localStorage.getItem(catalogUpdateKey) ?? "") || 0;
  } catch {
    return 0;
  }
}

export async function recordCatalogUpdate() {
  const saved = await databaseUpdate();
  const updatedAt = new Date(saved?.timestamp ?? Date.now()).toISOString();

  // Notificar os outros separadores mesmo se o Storage estiver indisponível.
  try {
    localStorage.setItem(catalogUpdateKey, updatedAt);
  } catch {
    // O navegador pode bloquear o armazenamento local.
  }

  if (saved) return;

  // Sem a migração, repetir apenas a gravação da data, nunca a alteração do produto.
  const body = new Blob([JSON.stringify({ updatedAt })], { type: "application/json" });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { error } = await bucket.upload(path, body, {
        cacheControl: "0",
        upsert: true,
      });
      if (!error) return;
      throw error;
    } catch (error) {
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        continue;
      }
      console.warn("Não foi possível registar a atualização do catálogo.", error);
      alert("O inventário foi alterado, mas não foi possível publicar a hora da atualização no Supabase.");
    }
  }
}

async function storageUpdate(signal: AbortSignal) {
  try {
    const { data } = bucket.getPublicUrl(path);
    // O CDN pode servir uma versão antiga mesmo com a cache do navegador desligada.
    const url = new URL(data.publicUrl);
    url.searchParams.set("v", String(Date.now()));
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok) return null;

    const { updatedAt } = await response.json();
    const timestamp = Date.parse(updatedAt) || Date.parse(response.headers.get("Last-Modified") ?? "");
    return Number.isFinite(timestamp) ? timestamp : null;
  } catch {
    // Antes da primeira edição, o site usa a publicação e a criação dos artigos.
    return null;
  }
}

export async function readCatalogUpdate(signal: AbortSignal) {
  const saved = await databaseUpdate(signal);
  if (saved) return saved;
  const stored = signal.aborted ? 0 : await storageUpdate(signal);
  return { timestamp: Math.max(localCatalogUpdate(), stored ?? 0), analytics: false };
}
