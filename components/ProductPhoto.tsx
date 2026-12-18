import Image from "next/image";
import { useCallback, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { translations, type Language } from "@/lib/translations";

type ProductPhotoProps = {
  src: string;
  secondarySrc: string | null;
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

export default function ProductPhoto({ src, secondarySrc, name, category, language }: ProductPhotoProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const t = translations[language];
  const photos = secondarySrc && secondarySrc !== src ? [src, secondarySrc] : [src];
  const multiple = photos.length > 1;
  const current = photos[active];

  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (!multiple || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setActive(event.key === "ArrowRight" ? 1 : 0);
    }
  }

  const swipeRef = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const controller = new AbortController();
    const { signal } = controller;
    let start: Touch | null = null;

    element.addEventListener("touchstart", (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true, signal });

    // Impedir a inércia horizontal que absorve o toque seguinte, sem bloquear o scroll vertical.
    element.addEventListener("touchmove", (event) => {
      if (!start || !event.cancelable) return;
      const dx = event.touches[0].clientX - start.clientX;
      const dy = event.touches[0].clientY - start.clientY;
      if (Math.abs(dx) > 1.5 * Math.abs(dy)) event.preventDefault();
    }, { passive: false, signal });

    element.addEventListener("touchend", (event) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
        setActive(dx < 0 ? 1 : 0);
      }
    }, { passive: true, signal });

    return () => controller.abort();
  }, []);

  function arrow(index: number, enlarged = false) {
    return (
      <button
        type="button"
        aria-label={index === 0 ? t.previousPhoto : t.nextPhoto}
        disabled={index === active}
        onClick={() => setActive(index)}
        className={`grid size-10 shrink-0 place-items-center rounded-full border border-black/5 bg-white/95 text-gray-800 shadow-sm transition hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30 ${enlarged ? "sm:mx-3 sm:size-12" : "absolute top-1/2 z-10 -translate-y-1/2"} ${index === 0 ? "left-2" : "right-2"}`}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={index === 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
        </svg>
      </button>
    );
  }

  const photo = failed.includes(current) ? (
    <span className="absolute inset-0 grid place-items-center text-sm text-gray-500" role="status">
      {t.photoUnavailable}
    </span>
  ) : (
    <Image
      key={current}
      src={current}
      alt={multiple ? `${name} · ${t.photo} ${active + 1}` : name}
      fill
      unoptimized
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed((urls) => urls.includes(current) ? urls : [...urls, current])}
      className="catalog-frame pointer-events-none object-contain"
    />
  );

  return (
    <>
      <div
        className="catalog-photo relative m-3 mb-0 h-56 overflow-hidden rounded-[22px] bg-[#fafafa]"
        onKeyDown={navigate}
        {...photoHandlers}
      >
        <button
          type="button"
          aria-label={`${t.enlargePhoto} · ${name}`}
          aria-haspopup="dialog"
          onClick={() => {
            setOpen(true);
            dialog.current?.showModal();
          }}
          ref={multiple ? swipeRef : undefined}
          className="group relative h-full w-full cursor-zoom-in rounded-[22px] p-5 focus-visible:outline-offset-[-3px]"
        >
          <span className="relative block h-full w-full transition-transform duration-300 motion-safe:group-hover:scale-[1.04]">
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
        {multiple && (
          <>
            {arrow(1 - active)}
            <span className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1.5 shadow-sm" aria-live="polite">
              <span className="sr-only">{t.photo} {active + 1} / 2</span>
              {photos.map((url, index) => (
                <span key={url} className={`h-1.5 rounded-full transition-all ${active === index ? "w-4 bg-black" : "w-1.5 bg-gray-300"}`} />
              ))}
            </span>
          </>
        )}
      </div>

      <dialog
        ref={dialog}
        aria-label={name}
        onKeyDown={navigate}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
        {...photoHandlers}
        className="catalog-photo m-auto w-[94vw] max-w-4xl rounded-3xl bg-white backdrop:bg-black/70"
      >
        <div className="flex h-[min(85dvh,125vw,50rem)] flex-col p-3 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <p className="truncate font-semibold">{name}</p>
            {multiple && (
              <span className="ml-auto shrink-0 text-sm tabular-nums text-gray-500" aria-live="polite">
                {active + 1} / 2
              </span>
            )}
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
          {open && (
            <>
              <div className="relative mt-3 min-h-0 flex-1" ref={multiple ? swipeRef : undefined}>
                {photo}
              </div>
              {multiple && (
                <div className="mt-4 flex items-center justify-center gap-3 pb-1">
                  {arrow(0, true)}
                  {photos.map((url, index) => (
                    <button
                      type="button"
                      key={url}
                      aria-label={`${t.photo} ${index + 1}`}
                      aria-pressed={active === index}
                      onClick={() => setActive(index)}
                      className="relative size-16 overflow-hidden rounded-xl border border-gray-200 transition hover:border-gray-400 aria-pressed:border-black aria-pressed:ring-1 aria-pressed:ring-black sm:size-20"
                    >
                      {failed.includes(url) ? index + 1 : (
                        <Image
                          src={url}
                          alt=""
                          fill
                          unoptimized
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="pointer-events-none object-contain p-1.5"
                        />
                      )}
                    </button>
                  ))}
                  {arrow(1, true)}
                </div>
              )}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
