import { translations, type Language } from "@/lib/translations";

export default function UsedBadge({ language }: { language: Language }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-300 px-3 py-1.5 text-[11px] font-bold tracking-wider text-amber-950 uppercase ring-1 ring-amber-900/10 ring-inset">
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 5.5A6.2 6.2 0 0 1 13 4l1 1.5M14 2v3.5h-3.5M14 10.5A6.2 6.2 0 0 1 3 12l-1-1.5M2 14v-3.5h3.5" />
      </svg>
      {translations[language].used}
    </span>
  );
}
