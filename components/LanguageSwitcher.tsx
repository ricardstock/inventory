"use client";

import type { Language } from "@/lib/translations";

export default function LanguageSwitcher({ language }: { language: Language }) {
  function mudarIdioma(novoIdioma: Language) {
    localStorage.setItem(
      "language",
      novoIdioma
    );

    window.dispatchEvent(
      new Event("languageChanged")
    );
  }

  return (
    <div className="flex items-center gap-1 rounded-full bg-zinc-100 p-1">

      <button
        type="button"
        onClick={() => mudarIdioma("en")}
        aria-pressed={language === "en"}
        className={`h-8 rounded-full px-3 text-xs! font-semibold! transition ${
          language === "en"
            ? "bg-white text-black shadow-sm"
            : "text-zinc-500 hover:text-black"
        }`}
      >
        EN
      </button>

      <button
        type="button"
        onClick={() => mudarIdioma("pt")}
        aria-pressed={language === "pt"}
        className={`h-8 rounded-full px-3 text-xs! font-semibold! transition ${
          language === "pt"
            ? "bg-white text-black shadow-sm"
            : "text-zinc-500 hover:text-black"
        }`}
      >
        PT
      </button>

    </div>
  );
}
