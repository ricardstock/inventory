import { SOLD_OUT, tagDeStock, USED } from "@/lib/products";
import { translations } from "@/lib/translations";

const t = translations.pt;
const opcoes = [
  { value: "ready_to_ship", label: t.readyToShip },
  { value: "new", label: t.new },
  { value: USED, label: t.used },
  { value: "last_unit", label: t.lastUnit },
  { value: "promotion", label: t.promotion },
  { value: SOLD_OUT, label: t.soldOut },
];

type Props = {
  tags: string[];
  onChange: (tags: string[]) => void;
  disabled: boolean;
};

export default function ProductTags({ tags, onChange, disabled }: Props) {
  const esgotado = tags.includes(SOLD_OUT);

  function alternar(tag: string) {
    if (tags.includes(tag)) {
      onChange(tags.filter((item) => item !== tag));
      return;
    }
    const oposta = tag === USED ? "new" : tag === "new" ? USED : null;
    onChange([...tags.filter((item) => item !== oposta), tag]);
  }

  return (
    <fieldset className="mb-7" disabled={disabled}>
      <legend className="mb-3 text-sm font-semibold">Tags</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map(({ value, label }) => {
          const selecionada = tags.includes(value);
          const suspensa = esgotado && tagDeStock(value);
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selecionada}
              disabled={suspensa}
              onClick={() => alternar(value)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm! font-medium! transition-colors disabled:cursor-default disabled:opacity-45 ${value === SOLD_OUT
                ? "border-rose-200 bg-rose-50 text-rose-800 hover:border-rose-500 aria-pressed:border-rose-700 aria-pressed:bg-rose-700 aria-pressed:text-white"
                : value === USED
                ? "border-amber-300 bg-amber-50 text-amber-950 hover:border-amber-500 aria-pressed:border-amber-400 aria-pressed:bg-amber-300"
                : "border-gray-200 text-gray-700 hover:border-gray-400 aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white"
              }`}
            >
              {selecionada && (
                <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 8 3 3 7-7" />
                </svg>
              )}
              {label}
            </button>
          );
        })}
      </div>
      <p role="status" className={`mt-3 text-sm ${esgotado ? "text-rose-800" : "text-gray-500"}`}>
        {esgotado
          ? "O artigo fica visível como esgotado. Os tamanhos, as quantidades e as etiquetas de disponibilidade ficam ocultos até retirares a etiqueta."
          : "Podes combinar várias etiquetas. Usa «Esgotado» para manter um artigo sem stock no catálogo."}
      </p>
    </fieldset>
  );
}
