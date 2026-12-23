import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const key = "inventory:visit-preference";

function readChoice() {
  try {
    return localStorage.getItem(key);
  } catch {
    return "no";
  }
}

export function useCatalogVisits(enabled: boolean) {
  const [guest, setGuest] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setChoice(readChoice());
      setGuest(!session);
    });
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) setChoice(readChoice());
    }
    window.addEventListener("storage", sync);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener("storage", sync);
    };
  }, [enabled]);

  function choose(allow: boolean) {
    const next = allow ? (choice && choice !== "no" ? choice : crypto.randomUUID()) : "no";
    try {
      localStorage.setItem(key, next);
    } catch {
      // A escolha continua válida nesta página se o navegador bloquear o armazenamento.
    }
    setChoice(next);
    setEditing(false);
  }

  const active = enabled && guest;
  const visitor = active && choice !== "no" ? choice : null;
  const record = useCallback((photo: number | null = null, whatsapp = false) => {
    if (!visitor || document.hidden) return;
    void supabase.rpc("record_catalog_visit", {
      p_visitor: visitor,
      p_mobile: window.matchMedia("(pointer: coarse)").matches,
      p_photo: photo,
      p_whatsapp: whatsapp,
    }).then(() => {}, () => {});
  }, [visitor]);

  useEffect(() => {
    if (!visitor) return;
    const refresh = () => record();
    refresh();
    const timer = window.setInterval(refresh, 25_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [visitor, record]);

  return { active, ask: active && (!choice || editing), edit: () => setEditing(true), choose, record };
}
