import Image from "next/image";
import { useRef, type SyntheticEvent } from "react";
import { translations, type Language } from "@/lib/translations";

type ProductPhotoProps = {
  src: string;
  name: string;
  category: string;
  language: Language;
};

function preventDefault(event: SyntheticEvent) {
  event.preventDefault();
}

const photoHandlers = {
  onContextMenu: preventDefault,
  onDragStart: preventDefault,
  onCopy: preventDefault,
};

export default function ProductPhoto({ src, name, category, language }: ProductPhotoProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const t = translations[language];
  const photo = (
    <Image
      src={src}
      alt={name}
      fill
      unoptimized
      referrerPolicy="no-referrer"
      draggable={false}
      className="pointer-events-none object-contain"
    />
  );

  return (
    <>
      <button
        type="button"
        aria-label={`${t.enlargePhoto} · ${name}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        {...photoHandlers}
        className="catalog-photo group relative m-3 mb-0 h-56 cursor-zoom-in rounded-[22px] bg-[#fafafa] p-5"
      >
        <span className="relative block h-full w-full transition-transform duration-300 group-hover:scale-[1.04]">
          {photo}
        </span>
        {category && (
          <span className="absolute top-4 left-4 rounded-full border border-gray-200 bg-white/90 px-3 py-1.5 text-[10px] font-semibold tracking-wide uppercase backdrop-blur">
            {category}
          </span>
        )}
        <span className="absolute right-4 bottom-4 rounded-full border border-gray-200 bg-white/90 p-2 text-gray-600">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6M7 10h6M10 7v6" />
          </svg>
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-label={name}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        {...photoHandlers}
        className="catalog-photo m-auto w-[94vw] max-w-4xl rounded-3xl bg-white backdrop:bg-black/70"
      >
        <div className="flex h-[min(80dvh,110vw,48rem)] flex-col p-3 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <p className="truncate font-semibold">{name}</p>
            <button
              type="button"
              aria-label={t.closePhoto}
              onClick={() => dialog.current?.close()}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-gray-100 hover:bg-gray-200"
            >
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M6 18 18 6" />
              </svg>
            </button>
          </div>
          <div className="relative mt-3 flex-1">{photo}</div>
        </div>
      </dialog>
    </>
  );
}
