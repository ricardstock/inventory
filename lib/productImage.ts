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

// O catálogo existente guarda um único URL. O fragmento não é enviado ao
// servidor da imagem e mantém a capa utilizável por versões anteriores.
const secondPhotoMarker = "#inventory-photo-2=";

export function readProductPhotos(stored: string | null) {
  const index = stored?.lastIndexOf(secondPhotoMarker) ?? -1;
  if (stored && index > 0) {
    try {
      const second = decodeURIComponent(stored.slice(index + secondPhotoMarker.length));
      if (isImageLink(second)) {
        return { primary: stored.slice(0, index), secondary: second };
      }
    } catch {
      // Preservar URLs antigos que contenham um fragmento não reconhecido.
    }
  }
  return { primary: stored, secondary: null };
}

export type PhotoDraft = {
  primary: ImageSelection | null;
  secondary: ImageSelection | null;
  removeSecondary: boolean;
};

export const emptyPhotos: PhotoDraft = {
  primary: null,
  secondary: null,
  removeSecondary: false,
};

export function photoDraftError(draft: PhotoDraft, stored: string | null = null) {
  const saved = readProductPhotos(stored);
  const primary = draft.primary?.url || saved.primary;
  const secondary = draft.removeSecondary ? null : draft.secondary?.url || saved.secondary;
  if (secondary && !primary) return "Escolhe primeiro a imagem principal.";
  if (secondary && primary === secondary) return "Escolhe duas imagens diferentes.";
  return null;
}

export function photosReady(draft: PhotoDraft, stored: string | null = null) {
  return !photoDraftError(draft, stored) &&
    [draft.primary, draft.secondary].every((photo) => !photo || photo.status === "ready");
}

export async function saveProductPhotos(draft: PhotoDraft, stored: string | null = null) {
  const error = photoDraftError(draft, stored);
  if (error) throw new Error(error);
  const saved = readProductPhotos(stored);
  const primary = await saveProductImage(draft.primary, saved.primary);
  const secondary = draft.removeSecondary
    ? null
    : await saveProductImage(draft.secondary, saved.secondary);

  if (!primary || !secondary) return primary;
  return primary + secondPhotoMarker + encodeURIComponent(secondary);
}

async function saveProductImage(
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
