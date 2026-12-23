import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Day = { day: string; visitors: number };
type Statistics = {
  online: number;
  today: number;
  yesterday: number;
  week: number;
  month: number;
  total: number;
  last7: number;
  previous7: number;
  series: Day[];
  whatsapp: number;
  mobile: number | null;
  peak: number | null;
  photos: { name: string; views: number }[];
};

const labels = {
  online: "Online agora",
  today: "Hoje",
  yesterday: "Ontem",
  week: "Esta semana",
  month: "Este mês",
  total: "Desde o início",
} as const;

const format = new Intl.NumberFormat("pt-PT");
const dayFormat = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "UTC" });
const panel = "rounded-2xl border border-gray-200 bg-white p-4 sm:p-6";

function DailyChart({ series }: { series: Day[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked ?? series.length - 1;
  const max = Math.max(1, ...series.map((point) => point.visitors));
  const selected = series[index];
  const date = (d: Day) => dayFormat.format(new Date(d.day));
  const detail = `${date(selected)} · ${format.format(selected.visitors)} ${selected.visitors === 1 ? "visitante" : "visitantes"}`;

  return (
    <div className="mt-5">
      <p className="mb-3 text-sm font-medium text-gray-700 tabular-nums">{detail}</p>
      <div className="relative">
        <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2, 3].map((line) => <div key={line} className="border-t border-dashed border-gray-200" />)}
        </div>
        <div
          role="slider"
          aria-label="Visitantes por dia"
          aria-valuemin={1}
          aria-valuemax={series.length}
          aria-valuenow={index + 1}
          aria-valuetext={detail}
          tabIndex={0}
          className={`relative flex h-40 touch-pan-y items-end rounded outline-offset-4 sm:h-48 ${series.length > 30 ? "gap-px" : "gap-1 sm:gap-2"}`}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowUp") setPicked(Math.min(series.length - 1, index + 1));
            else if (event.key === "ArrowLeft" || event.key === "ArrowDown") setPicked(Math.max(0, index - 1));
            else if (event.key === "Home") setPicked(0);
            else if (event.key === "End") setPicked(series.length - 1);
            else return;
            event.preventDefault();
          }}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const i = Math.floor((event.clientX - box.left) * series.length / box.width);
            setPicked(Math.max(0, Math.min(series.length - 1, i)));
          }}
        >
          {series.map((point, i) => (
            <div key={point.day} onClick={() => setPicked(i)} className="flex h-full flex-1 cursor-pointer items-end justify-center">
              <div
                style={{ height: point.visitors ? `${100 * point.visitors / max}%` : 2 }}
                className={`w-full max-w-16 rounded-t-md ${i === index ? "bg-emerald-600" : "bg-zinc-800"}`}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-xs text-gray-500">
        <span>{date(series[0])}</span>
        <span>{date(series[Math.floor(series.length / 2)])}</span>
        <span>Hoje</span>
      </div>
    </div>
  );
}

export default function AdminStatistics() {
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState<Statistics | null>(null);
  const [error, setError] = useState<"setup" | "network" | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const { data, error, status } = await supabase.rpc("catalog_statistics", { p_days: days })
          .abortSignal(controller.signal);
        if (controller.signal.aborted) return;
        if (error || !data) {
          setError(status === 404 || error?.code === "PGRST202" ? "setup" : "network");
          return;
        }
        setStats(data);
        setError(null);
      } catch {
        if (!controller.signal.aborted) setError("network");
      } finally {
        pending = false;
      }
    }
    refresh();
    const timer = window.setInterval(refresh, 20_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [days, retry]);

  if (error) {
    return (
      <section className={panel} role="status">
        <h2 className="font-semibold">{error === "setup" ? "Ativar as estatísticas" : "Não foi possível atualizar as estatísticas"}</h2>
        {error === "setup" && (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
            Executa uma vez o <a className="font-semibold underline" target="_blank" rel="noopener noreferrer" href="https://github.com/ricardstock/inventory/blob/main/supabase/migrations/20261223153000_catalog_last_update.sql">ficheiro SQL do catálogo</a> no editor SQL do teu projeto Supabase. A contagem começa após a ativação.
          </p>
        )}
        <button type="button" className="mt-4 rounded-lg bg-black px-4 py-2 text-sm! text-white" onClick={() => { setError(null); setRetry(retry + 1); }}>
          Verificar novamente
        </button>
      </section>
    );
  }
  if (!stats) return <p role="status" className="text-sm text-gray-500">A carregar estatísticas…</p>;

  const change = stats.previous7 ? Math.round((stats.last7 / stats.previous7 - 1) * 100) : null;

  return (
    <section aria-label="Estatísticas de visitas" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">Visitantes do catálogo</h2>
        <span className="text-xs text-gray-500">Hora de Lisboa · Atualiza a cada 20 s</span>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => (
          <div key={key} className={`rounded-2xl border p-4 ${key === "online" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-gray-200 bg-white text-gray-600"}`}>
            <dt className="flex items-center gap-2 text-xs font-medium">
              {key === "online" && <span className="size-2 rounded-full bg-emerald-500" />}
              {labels[key]}
            </dt>
            <dd className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${key !== "online" ? "text-black" : ""}`}>{format.format(stats[key])}</dd>
          </div>
        ))}
      </dl>
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">Visitantes por dia</h3>
          <div role="group" aria-label="Período das estatísticas" className="flex rounded-xl bg-gray-100 p-1">
            {[7, 30, 90].map((n) => (
              <button key={n} type="button" onClick={() => setDays(n)} aria-pressed={days === n}
                className="rounded-lg px-3 py-2 text-xs! font-medium! text-gray-600 aria-pressed:bg-white aria-pressed:text-black aria-pressed:shadow-sm">
                {n} dias
              </button>
            ))}
          </div>
        </div>
        <DailyChart key={stats.series.length} series={stats.series} />
        {change !== null && (
          <p className="mt-4 text-xs text-gray-500">
            <strong className={change >= 0 ? "text-emerald-700" : "text-rose-700"}>{change > 0 ? "+" : ""}{change}%</strong> nos últimos 7 dias face aos 7 anteriores
          </p>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className={panel}>
          <h3 className="font-semibold">Artigos mais vistos</h3>
          <p className="mt-1 text-xs text-gray-500">Ampliações de fotografias nos últimos {stats.series.length} dias</p>
          {stats.photos.length === 0 && <p className="mt-5 text-sm text-gray-500">Ainda não há ampliações neste período.</p>}
          <ol className="mt-3 divide-y divide-gray-100">
            {stats.photos.map((item, index) => (
              <li key={index} className="flex items-baseline gap-3 py-2 text-sm">
                <span className="text-xs text-gray-400">{index + 1}</span>
                <span className="min-w-0 flex-1 wrap-anywhere">{item.name}</span>
                <strong>{format.format(item.views)}</strong>
              </li>
            ))}
          </ol>
        </div>
        <div className={panel}>
          <h3 className="font-semibold">Atividade nos últimos {stats.series.length} dias</h3>
          <dl className="mt-3 divide-y divide-gray-100 text-sm">
            {[
              ["Cliques no WhatsApp", format.format(stats.whatsapp)],
              ["Hora mais ativa", stats.peak === null ? "—" : `${String(stats.peak).padStart(2, "0")}h – ${stats.peak + 1}h`],
              ["Visitas em dispositivo tátil", stats.mobile === null ? "—" : `${stats.mobile}%`],
              ["Outros dispositivos", stats.mobile === null ? "—" : `${100 - stats.mobile}%`],
            ].map(([label, count]) => (
              <div key={label} className="flex justify-between gap-2 py-3"><dt>{label}</dt><dd className="font-semibold whitespace-nowrap">{count}</dd></div>
            ))}
          </dl>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-gray-500">
        Contamos uma vez por período cada navegador que aceitou as estatísticas. Online inclui quem teve o catálogo visível no último minuto. As sessões de administração ficam excluídas.
      </p>
    </section>
  );
}
