import { useState, type Dispatch, type SetStateAction } from "react";
import { photoDraftError, readProductPhotos, type PhotoDraft } from "@/lib/productImage";
import ProductImageField from "./ProductImageField";

type Props = {
  currentUrl?: string | null;
  value: PhotoDraft;
  onChange: Dispatch<SetStateAction<PhotoDraft>>;
  disabled: boolean;
};

export default function ProductImageFields({ currentUrl = null, value, onChange, disabled }: Props) {
  const saved = readProductPhotos(currentUrl);
  const [adding, setAdding] = useState(false);
  const showSecondary = adding || (saved.secondary && !value.removeSecondary);
  const error = photoDraftError(value, currentUrl);

  function removeSecondary() {
    setAdding(false);
    onChange((draft) => ({ ...draft, secondary: null, removeSecondary: true }));
  }

  function addSecondary() {
    setAdding(true);
    onChange((draft) => ({ ...draft, removeSecondary: false }));
  }

  return (
    <div className="mb-8 space-y-5">
      <ProductImageField
        title="Imagem principal"
        currentUrl={saved.primary}
        value={value.primary}
        onChange={(primary) => onChange((draft) => ({ ...draft, primary }))}
        disabled={disabled}
      />
      {showSecondary ? (
        <div className="rounded-2xl border border-gray-200 bg-gray-50/60 p-4">
          <ProductImageField
            title="Segunda imagem"
            currentUrl={saved.secondary}
            value={value.secondary}
            onChange={(secondary) => onChange((draft) => ({ ...draft, secondary }))}
            disabled={disabled}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={removeSecondary}
            className="mt-3 flex items-center gap-1.5 text-sm text-red-700 hover:underline"
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7" />
            </svg>
            Remover segunda imagem
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={addSecondary}
          disabled={disabled}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-gray-300 p-4 text-left transition hover:border-gray-600 hover:bg-gray-50"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gray-100">
            <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M3 17l5-5 4 4 3-3 5 5M18 2v7m-3.5-3.5h7" />
              <circle cx="8" cy="8" r="1" />
            </svg>
          </span>
          <span>
            <span className="block text-sm font-semibold">
              {saved.secondary ? "Repor segunda imagem" : "Adicionar segunda imagem"}
            </span>
            <span className="mt-1 block text-xs text-gray-500">
              {saved.secondary
                ? "A segunda imagem será removida quando guardares."
                : "Opcional. Aparece ao passar para a foto seguinte ou ao abrir a galeria."}
            </span>
          </span>
        </button>
      )}
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
    </div>
  );
}
