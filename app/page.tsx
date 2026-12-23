"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { catalogUpdateKey, readCatalogUpdate } from "@/lib/catalogUpdate";
import { readProductPhotos } from "@/lib/productImage";
import { loadCatalogProducts, SOLD_OUT, stockTotal, tagDeStock, USED, type Product } from "@/lib/products";
import UsedBadge from "@/components/UsedBadge";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ProductPhoto from "@/components/ProductPhoto";
import { translations, Language } from "@/lib/translations";
import { useCatalogVisits } from "@/lib/useCatalogVisits";

const catalogWidth = "mx-auto w-full max-w-[88rem] px-4 sm:px-6 lg:px-8 xl:px-10";

function subscribeLanguage(update: () => void) {
  window.addEventListener("languageChanged", update);
  return () => window.removeEventListener("languageChanged", update);
}

function getLanguage(): Language {
  return localStorage.getItem("language") === "pt" ? "pt" : "en";
}

export default function Home() {
  const [produtos, setProdutos] = useState<Product[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [categoria, setCategoria] = useState("all");
  const [ordenacao, setOrdenacao] = useState("recentes");
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [analytics, setAnalytics] = useState(false);
  const visits = useCatalogVisits(analytics);
  const language = useSyncExternalStore<Language>(subscribeLanguage, getLanguage, () => "en");
  const t = translations[language];

  // =========================
  // CARREGAR PRODUTOS
  // =========================

  useEffect(() => {
    let pedido: AbortController | undefined;
    let ultimaEdicao = 0;
    const publicacao = Date.parse(process.env.NEXT_PUBLIC_SITE_BUILT_AT!) || 0;

    async function carregarProdutos(apenasAlteracoes = false) {
      if (apenasAlteracoes && (document.hidden || pedido)) return;
      pedido?.abort();
      pedido = new AbortController();
      const { signal } = pedido;

      try {
        const registo = readCatalogUpdate(signal).then(({ timestamp, analytics }) => {
          if (!signal.aborted) setAnalytics(analytics);
          return timestamp;
        });
        // Sem um registo ainda disponível, procurar também novas criações.
        if (apenasAlteracoes && ultimaEdicao > 0 && (await registo) <= ultimaEdicao) return;
        if (signal.aborted) return;

        const artigos = await loadCatalogProducts(signal);
        if (signal.aborted) return;

        setProdutos(artigos);
        setCarregando(false);
        const artigoMaisNovo = Date.parse(artigos[0]?.created_at) || 0;
        setUltimaAtualizacao((anterior) => Math.max(anterior, publicacao, artigoMaisNovo));
        const edicao = await registo;
        if (signal.aborted) return;
        ultimaEdicao = Math.max(ultimaEdicao, edicao);
        setUltimaAtualizacao((anterior) => Math.max(anterior, edicao));
      } catch (error) {
        if (signal.aborted) return;
        setCarregando(false);
        console.error("Erro ao carregar produtos:", error);
      } finally {
        if (!signal.aborted) pedido = undefined;
      }
    }

    const atualizar = () => carregarProdutos();
    function aoGuardar(event: StorageEvent) {
      if (event.key === catalogUpdateKey) atualizar();
    }

    atualizar();
    const intervalo = window.setInterval(() => carregarProdutos(true), 30_000);
    window.addEventListener("focus", atualizar);
    window.addEventListener("storage", aoGuardar);
    return () => {
      pedido?.abort();
      window.clearInterval(intervalo);
      window.removeEventListener("focus", atualizar);
      window.removeEventListener("storage", aoGuardar);
    };
  }, []);

  // =========================
  // FILTROS
  // =========================

  const produtosFiltrados = useMemo(() => {
    const termo = pesquisa.trim().toLowerCase();
    const lista = produtos.filter((produto) => {
      const correspondeCategoria =
        categoria === "all" || produto.category === categoria;
      const correspondePesquisa =
        !termo ||
        produto.name.toLowerCase().includes(termo) ||
        produto.sku.toLowerCase().includes(termo);

      return correspondeCategoria && correspondePesquisa;
    });

    // A consulta já vem ordenada por data de criação, do mais recente ao mais antigo.
    if (ordenacao === "antigos") return lista.reverse();
    if (ordenacao === "preco-menor") return lista.sort((a, b) => a.price - b.price);
    if (ordenacao === "preco-maior") return lista.sort((a, b) => b.price - a.price);
    return lista;
  }, [produtos, pesquisa, categoria, ordenacao]);

  // =========================
  // TAG
  // =========================

  const nomesTags: Record<string, string> = {
    ready_to_ship: t.readyToShip,
    new: t.new,
    last_unit: t.lastUnit,
    promotion: t.promotion,
  };

  // =========================
  // CATEGORIA
  // =========================

  const categorias = [
    { id: "all", nome: t.all, icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
    { id: "sneakers", nome: t.sneakers, icon: "M2 16V9l3 1a4 4 0 0 0 4.5-2L10 7l5 4c2.5 2 7 1 7 5v2H2zM2 15h20M12 9l-1.5 2m4-0.2-1.4 1.8" },
    { id: "vestuario", nome: t.clothing, icon: "M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z" },
    { id: "acessorios", nome: t.accessories, icon: "M5 8h14l2 13H3L5 8Zm3 2V7a4 4 0 0 1 8 0v3" },
  ];

  const dataAtualizacao = ultimaAtualizacao ? new Date(ultimaAtualizacao) : null;

  return (
    <main className="min-h-screen bg-[#f4f5f6] font-[family-name:var(--font-geist-sans)] text-zinc-950">
      <header className="sticky top-0 z-30 border-b border-black/8 bg-white">
        <div className={`${catalogWidth} flex flex-wrap items-center justify-between gap-3 py-3 md:flex-nowrap md:gap-5 md:py-4 lg:gap-8`}>
          <div className="shrink-0">
            <h1 className="text-base leading-tight font-black tracking-[0.16em] min-[375px]:text-xl sm:text-2xl">
              {t.inventory}
            </h1>
            <p className="mt-0.5 text-[9px] font-medium tracking-[0.2em] text-zinc-500 sm:text-[11px]">
              {t.stockCatalog}
            </p>
          </div>

          <div className="relative order-last w-full md:order-none md:max-w-xl md:flex-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-zinc-500"
            >
              <circle cx="10.5" cy="10.5" r="7.5" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              type="search"
              value={pesquisa}
              onChange={(e) => setPesquisa(e.target.value)}
              aria-label={t.search}
              placeholder={t.search}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-4 pl-11 outline-none transition placeholder:text-zinc-500 focus:border-zinc-500 focus:bg-white focus:ring-2 focus:ring-black/5 md:h-12 md:text-sm!"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="https://wa.me/351934329305"
              onClick={() => visits.record(null, true)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="flex h-10 items-center justify-center gap-2 rounded-full border border-zinc-200 px-2.5 text-sm font-medium transition hover:bg-zinc-50 sm:px-4"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5 text-green-600"
              >
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  d="M3 21l1.3-4.6a9.3 9.3 0 1 1 3.4 3.3L3 21Z"
                />
                <path
                  fill="currentColor"
                  d="M8.2 6.8h.9c.4 0 .6.2.8.6l1 2.4c.1.3 0 .6-.2.9l-.8.9a8 8 0 0 0 3.7 3.2l.9-1.2c.2-.3.5-.4.9-.2l2.2 1.1c.3.2.4.4.3.8-.2 1.5-1.5 2.4-3 2.2-3.8-.6-8.3-4.9-8.3-8.1 0-1 .6-2 1.6-2.6Z"
                />
              </svg>
              <span className="hidden min-[820px]:inline">WhatsApp</span>
            </a>
            <LanguageSwitcher language={language} />
          </div>
        </div>
      </header>

      <div className={`${catalogWidth} pt-4 pb-12 sm:pt-6`}>
        <section className="mb-4 sm:mb-5">
          <div className="flex items-center justify-between gap-1.5 sm:gap-3">
            <div className="flex flex-1 flex-wrap gap-1 sm:gap-2">
              {categorias.map(({ id, nome, icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategoria(id)}
                  aria-pressed={categoria === id}
                  className="flex min-h-10 flex-auto items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-1 text-[11px]! font-medium! text-zinc-700 transition-colors hover:border-zinc-400 aria-pressed:border-zinc-950 aria-pressed:bg-zinc-950 aria-pressed:text-white min-[350px]:text-xs! min-[400px]:text-[13px]! sm:flex-none sm:px-3 sm:text-sm! md:px-4 lg:min-h-11 lg:px-5"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="hidden size-[18px] md:block"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={icon} />
                  </svg>
                  {nome}
                </button>
              ))}
            </div>

            <div className="relative shrink-0">
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M7 20V4m-4 4 4-4 4 4M17 4v16m-4-4 4 4 4-4" />
              </svg>
              <select
                value={ordenacao}
                onChange={(e) => setOrdenacao(e.target.value)}
                aria-label={t.sortProducts}
                className="block size-10 cursor-pointer appearance-none rounded-xl border border-zinc-200 bg-white text-sm font-medium text-transparent hover:border-zinc-400 sm:w-auto sm:pr-9 sm:pl-10 sm:text-zinc-800 lg:h-11 [&>option]:text-zinc-800"
              >
                <option value="recentes">{language === "en" ? "Newest first" : "Mais recentes"}</option>
                <option value="antigos">{language === "en" ? "Oldest first" : "Mais antigos"}</option>
                <option value="preco-menor">{language === "en" ? "Lowest price" : "Preço crescente"}</option>
                <option value="preco-maior">{language === "en" ? "Highest price" : "Preço decrescente"}</option>
              </select>
              {ordenacao !== "recentes" && (
                <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 size-1.5 rounded-full bg-green-600 sm:hidden" />
              )}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 hidden size-4 -translate-y-1/2 sm:block"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 sm:mt-5 sm:text-[13px]">
            <span className="font-semibold text-zinc-800 sm:text-sm" aria-live="polite">
              {produtosFiltrados.length}{" "}
              {produtosFiltrados.length === 1 ? t.product : t.products}
            </span>
            {dataAtualizacao && (
              <p className="flex items-center gap-1.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>{t.lastUpdated}</span>
                <time
                  dateTime={dataAtualizacao.toISOString()}
                  title={t.lisbonTime}
                  className="font-medium tabular-nums text-zinc-700"
                >
                  {dataAtualizacao.toLocaleString(language === "pt" ? "pt-PT" : "en-GB", {
                    timeZone: "Europe/Lisbon",
                    dateStyle: "medium",
                    timeStyle: "medium",
                  })}
                </time>
              </p>
            )}
          </div>
        </section>

        {carregando ? (
          <div className="py-20 text-center text-zinc-500">{t.loading}</div>
        ) : produtosFiltrados.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white py-20 text-center text-zinc-500">
            {t.noProducts}
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {produtosFiltrados.map((produto, index) => {
              const esgotado = produto.tags?.includes(SOLD_OUT) ?? false;
              const usado = produto.tags?.includes(USED);
              const tags = (produto.tags ?? []).filter(
                (tag) => tag !== SOLD_OUT && tag !== USED && !(usado && tag === "new") && !(esgotado && tagDeStock(tag))
              );
              const photos = readProductPhotos(produto.image_url);
              const category = categorias.find(({ id }) => id === produto.category)?.nome;
              const tamanhos = esgotado ? [] : [...(produto.product_sizes ?? [])].sort(
                (a, b) => a.sort_order - b.sort_order
              );

              return (
                <article
                  key={produto.id}
                  className="row-span-3 grid min-w-0 grid-rows-subgrid gap-0 overflow-hidden rounded-[20px] border border-black/8 bg-white wrap-anywhere shadow-sm transition-shadow hover:shadow-md"
                >
                  <ProductPhoto
                    key={produto.image_url}
                    src={photos.primary || "/inventory/products/air-force-white.png"}
                    secondarySrc={photos.secondary}
                    name={produto.name}
                    eager={index < 3}
                    language={language}
                    soldOut={esgotado}
                    onEnlarge={() => visits.record(produto.id)}
                  />

                  <div className="px-4 pt-4 xl:px-5 xl:pt-5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
                      {category && (
                        <span className="text-[11px] font-semibold tracking-wider text-zinc-700 uppercase">
                          {category}
                        </span>
                      )}
                      {category && produto.sku && (
                        <span aria-hidden="true" className="size-1 rounded-full bg-zinc-300" />
                      )}
                      {produto.sku && <span>{produto.sku}</span>}
                    </div>
                    <h2 className="mt-1 text-lg leading-snug font-bold tracking-tight">
                      {produto.name}
                    </h2>

                    {(usado || tags.length > 0) && (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        {usado && <UsedBadge language={language} />}
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-zinc-100 px-3 py-1.5 text-[10px] font-semibold tracking-wide uppercase"
                          >
                            {nomesTags[tag] ?? tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-3.5 px-4 pt-3.5 pb-4 xl:px-5 xl:pb-5">
                    {tamanhos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs font-medium text-zinc-500">
                          {t.sizes}
                        </span>
                        {tamanhos.map((tamanho) => (
                          <span
                            key={tamanho.id}
                            className="min-w-8 max-w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-center text-[13px] leading-[18px] font-semibold tabular-nums"
                          >
                            {tamanho.size}
                            {Number(tamanho.quantity) > 1 && (
                              <span className="ml-1 font-medium text-zinc-500">×{tamanho.quantity}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}

                    {produto.notes?.trim() && (
                      <div className="rounded-xl bg-zinc-50 px-4 py-3">
                        <p className="mb-1 text-[10px] font-semibold tracking-wide text-zinc-500 uppercase">
                          {t.notes}
                        </p>
                        <p className="text-sm leading-relaxed text-zinc-600">{produto.notes}</p>
                      </div>
                    )}

                    <footer className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3.5">
                      <div className="flex flex-wrap items-baseline gap-x-2.5">
                        <span className="text-2xl font-bold tracking-tight text-green-700">
                          {Number(produto.price).toFixed(2)} €
                        </span>
                        {produto.retail_price != null && Number(produto.retail_price) > Number(produto.price) && (
                          <del className="text-sm text-zinc-500">
                            {Number(produto.retail_price).toFixed(2)} €
                          </del>
                        )}
                      </div>
                      {!esgotado && (
                        <span className="flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-green-800">
                          <span aria-hidden="true" className="size-1.5 rounded-full bg-green-600" />
                          {stockTotal(produto)} {t.inStock}
                        </span>
                      )}
                    </footer>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        {visits.active && (
          <div className="mt-8 text-center">
            <button type="button" className="text-xs! text-zinc-600 underline underline-offset-4" onClick={visits.edit}>
              {t.statistics}
            </button>
          </div>
        )}
      </div>
      {visits.ask && (
        <aside aria-label={t.statistics} className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-2xl rounded-2xl border border-zinc-200 bg-white p-4 shadow-xl sm:flex sm:items-center sm:gap-5">
          <p className="text-sm leading-5 text-zinc-700">{t.consent}</p>
          <div className="mt-3 flex shrink-0 gap-2 sm:mt-0">
            <button type="button" onClick={() => visits.choose(false)} className="flex-1 rounded-xl border border-zinc-300 px-4 py-2 text-sm! font-medium!">{t.decline}</button>
            <button type="button" onClick={() => visits.choose(true)} className="flex-1 rounded-xl bg-black px-4 py-2 text-sm! font-medium! text-white">{t.accept}</button>
          </div>
        </aside>
      )}
    </main>
  );
}
