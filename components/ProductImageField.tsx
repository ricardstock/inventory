import Image from "next/image";
import { useEffect, useRef } from "react";
import { isImageLink, type ImageSelection } from "@/lib/productImage";

type Props = {
  title: string;
  currentUrl?: string | null;
  value: ImageSelection | null;
  onChange: (value: ImageSelection | null) => void;
  disabled: boolean;
};

export default function ProductImageField({ title, currentUrl, value, onChange, disabled }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const blobUrl = value?.file ? value.url : null;
  const link = value?.file ? "" : value?.url ?? currentUrl ?? "";
  const preview = value?.url || currentUrl;

  useEffect(() => {
    if (blobUrl) return () => URL.revokeObjectURL(blobUrl);
  }, [blobUrl]);

  function chooseFile(file: File | null) {
    if (!file) return onChange(null);
    onChange({
      file,
      url: URL.createObjectURL(file),
      status: file.type.startsWith("image/") ? "loading" : "error",
    });
  }

  function changeLink(text: string) {
    const url = text.trim();
    if (url === link) return;
    if (input.current) input.current.value = "";
    if (url === currentUrl) return onChange(null);
    onChange({
      file: null,
      url,
      status: !url ? "ready" : isImageLink(url) ? "loading" : "error",
    });
  }

  function finishPreview(status: "ready" | "error") {
    if (value?.status === "loading") onChange({ ...value, status });
  }

  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-3 text-sm font-semibold">{title}</legend>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <label className="block text-sm text-gray-600">
            Anexar ficheiro
            <input
              ref={input}
              type="file"
              accept="image/*"
              onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full rounded-xl border border-gray-200 bg-white p-2 text-sm file:mr-3 file:cursor-pointer file:rounded-lg file:bg-gray-100 file:px-3 file:py-2 file:text-black"
            />
          </label>
          <div className="my-2 flex items-center gap-3 text-xs text-gray-400" aria-hidden="true">
            <span className="h-px flex-1 bg-gray-100" />ou<span className="h-px flex-1 bg-gray-100" />
          </div>
          <label className="block text-sm text-gray-600">
            Link da imagem
            <input
              type="url"
              placeholder="https://exemplo.pt/imagem.jpg"
              autoComplete="off"
              spellCheck={false}
              value={link}
              onChange={(event) => changeLink(event.target.value)}
              aria-invalid={value?.status === "error" && !value.file}
              className="mt-1.5 block w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-black outline-none focus:border-black"
            />
          </label>
        </div>
        {preview && value?.status !== "error" && (
          <div className="relative size-44 max-w-full shrink-0 self-center overflow-hidden rounded-xl border border-gray-200 bg-white">
            <Image
              key={preview}
              src={preview}
              alt={`Pré-visualização · ${title}`}
              fill
              unoptimized
              loading="eager"
              referrerPolicy="no-referrer"
              onLoad={() => finishPreview("ready")}
              onError={() => finishPreview("error")}
              className="object-contain p-2"
            />
          </div>
        )}
      </div>
      <div className="mt-2 text-sm" aria-live="polite">
        {value?.status === "error" ? (
          <p role="alert" className="text-red-600">
            {value.file
              ? "Não foi possível abrir o ficheiro. Escolhe uma imagem válida."
              : "Não foi possível abrir a imagem. Usa um link direto e público com https:// ou http://."}
          </p>
        ) : value?.status === "loading" ? (
          <p className="text-gray-500">A verificar a imagem…</p>
        ) : (
          <p className="text-gray-500">
            {value?.file
              ? "O ficheiro será enviado ao guardar."
              : value?.url
                ? "A imagem será carregada diretamente do link."
                : currentUrl
                  ? "Se não escolheres outra imagem, a atual será mantida."
                  : "Usa um link público que abra diretamente a imagem."}
          </p>
        )}
      </div>
      {value && (
        <button
          type="button"
          onClick={() => {
            if (input.current) input.current.value = "";
            onChange(null);
          }}
          className="mt-2 text-sm underline underline-offset-4"
        >
          {currentUrl ? "Repor imagem atual" : "Limpar seleção"}
        </button>
      )}
    </fieldset>
  );
}
