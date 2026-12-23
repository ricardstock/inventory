import Image from "next/image";
import { useCallback, useRef, useState, type KeyboardEvent, type SyntheticEvent } from "react";
import { translations, type Language } from "@/lib/translations";

type ProductPhotoProps = {
  src: string;
  secondarySrc: string | null;
  name: string;
  eager: boolean;
  language: Language;
  soldOut: boolean;
  onEnlarge: () => void;
};

function preventDefault(event: SyntheticEvent) {
  event.preventDefault();
}

const photoHandlers = {
  onContextMenu: preventDefault,
  onDragStart: preventDefault,
  onCopy: preventDefault,
};

export default function ProductPhoto({ src, secondarySrc, name, eager, language, soldOut, onEnlarge }: ProductPhotoProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const mousePreview = useRef(false);
  const [requested, setRequested] = useState(0);
  const [preloadPreview, setPreloadPreview] = useState(false);
  const [secondaryReady, setSecondaryReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const t = translations[language];
  const photos = (secondarySrc && secondarySrc !== src ? [src, secondarySrc] : [src])
    .filter((url) => !failed.includes(url));
  const multiple = photos.length > 1;
  const active = multiple && secondaryReady ? requested : 0;
  const current = photos[active];
  // Num ecrã só tátil, carregar a segunda imagem apenas quando a galeria for usada.
  const frames = preloadPreview || open || requested === 1 || secondaryReady ? photos : photos.slice(0, 1);

  // A pré-visualização abrange o cartão inteiro, incluindo nome, preço e etiquetas.
  const hoverRef = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    const card = element.closest("article") ?? element;
    setPreloadPreview(window.matchMedia("(any-hover: hover)").matches);

    function preview(event: PointerEvent) {
      if (event.pointerType !== "mouse" || dialog.current?.open) return;
      mousePreview.current = event.type === "pointerenter";
      setRequested(mousePreview.current ? 1 : 0);
    }

    card.addEventListener("pointerenter", preview);
    card.addEventListener("pointerleave", preview);
    return () => {
      card.removeEventListener("pointerenter", preview);
      card.removeEventListener("pointerleave", preview);
    };
  }, []);

  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (!multiple || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setRequested(event.key === "ArrowRight" ? 1 : 0);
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
        setRequested(dx < 0 ? 1 : 0);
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
        onClick={() => setRequested(index)}
        className={`grid size-10 shrink-0 place-items-center rounded-full border border-black/5 bg-white/95 text-gray-800 shadow-sm transition hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30 ${enlarged ? "sm:mx-3 sm:size-12" : "absolute top-1/2 z-10 -translate-y-1/2"} ${index === 0 ? "left-2" : "right-2"}`}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={index === 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
        </svg>
      </button>
    );
  }

  const photo = !current ? (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-zinc-500" role="status">
      <svg aria-hidden="true" className="size-8 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3l18 18M3 7v12a2 2 0 0 0 2 2h12M7 3h12a2 2 0 0 1 2 2v12M3 17l5-5 3 3m4-4 1-1 5 5" />
      </svg>
      {t.photoUnavailable}
    </span>
  ) : frames.map((url, index) => (
    <Image
      key={url}
      src={url}
      alt={multiple ? `${name} · ${t.photo} ${index + 1}` : name}
      aria-hidden={index !== active}
      fill
      unoptimized
      loading={eager && index === 0 ? "eager" : "lazy"}
      fetchPriority={index === 1 ? "low" : "auto"}
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={index === 1 ? () => setSecondaryReady(true) : undefined}
      onError={() => setFailed((urls) => urls.includes(url) ? urls : [...urls, url])}
      className={`pointer-events-none object-contain ${multiple
        ? "motion-safe:transition-opacity motion-safe:duration-200 aria-hidden:opacity-0"
        : "catalog-frame"}`}
    />
  ));

  return (
    <>
      <div
        ref={multiple ? hoverRef : undefined}
        className="catalog-photo relative isolate aspect-[6/5] max-h-96 w-full shrink-0 overflow-hidden bg-[#f8f8f8]"
        onKeyDown={navigate}
        {...photoHandlers}
      >
        <button
          type="button"
          aria-label={`${t.enlargePhoto} · ${name}`}
          aria-haspopup="dialog"
          disabled={!current}
          onClick={() => {
            setRequested(active);
            setOpen(true);
            dialog.current?.showModal();
            onEnlarge();
          }}
          ref={multiple ? swipeRef : undefined}
          className="group relative block h-full w-full cursor-zoom-in p-[4%] focus-visible:outline-offset-[-3px] disabled:cursor-default"
        >
          <span className="relative block h-full w-full mix-blend-multiply transition-transform duration-300 motion-safe:group-hover:scale-[1.035]">
            {photo}
          </span>
          <span className="absolute top-3 right-3 rounded-full border border-black/5 bg-white/95 p-2.5 text-zinc-600 shadow-xs transition-colors group-hover:text-black group-disabled:hidden">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6M7 10h6M10 7v6" />
            </svg>
          </span>
        </button>
        {soldOut && (
          <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rose-700 px-3 py-2 text-[11px] font-bold tracking-wider text-white uppercase shadow-sm">
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="8" cy="8" r="6.5" />
              <path d="M5.5 8h5" />
            </svg>
            {t.soldOut}
          </span>
        )}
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
        onClose={(event) => {
          setOpen(false);
          if (mousePreview.current && !event.currentTarget.closest("article")?.matches(":hover")) {
            mousePreview.current = false;
            setRequested(0);
          }
        }}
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
                      onClick={() => setRequested(index)}
                      className="relative size-16 overflow-hidden rounded-xl border border-gray-200 transition hover:border-gray-400 aria-pressed:border-black aria-pressed:ring-1 aria-pressed:ring-black sm:size-20"
                    >
                      <Image
                        src={url}
                        alt=""
                        fill
                        unoptimized
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="pointer-events-none object-contain p-1.5"
                      />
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
