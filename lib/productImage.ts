import { supabase } from "@/lib/supabase";

export type ImageSelection = {
  file: File | null;
  url: string;
  status: "loading" | "ready" | "error";
};

export function isImageLink(value: string) {
  try {
    const url = new URL(value);
    return (
      /^https?:\/\//i.test(value) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export async function saveProductImage(
  selection: ImageSelection | null,
  currentUrl: string | null = null
) {
  if (!selection?.url) return currentUrl;
  if (selection.status !== "ready") {
    throw new Error("Verifica a pré-visualização da imagem antes de guardar.");
  }

  const { file, url } = selection;
  if (!file) return url;

  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const storage = supabase.storage.from("product-images");
  const { error } = await storage.upload(name, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type,
  });

  if (error) throw new Error(`Erro ao carregar a imagem: ${error.message}`);
  return storage.getPublicUrl(name).data.publicUrl;
}
