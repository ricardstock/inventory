"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { readCatalogUpdate } from "@/lib/catalogUpdate";
import { readProductPhotos } from "@/lib/productImage";
import { loadAvailableProducts, stockTotal, type Product } from "@/lib/products";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import ProductPhoto from "@/components/ProductPhoto";
import { translations, Language } from "@/lib/translations";

function subscribeLanguage(update: () => void) {
  window.addEventListener("languageChanged", update);
  return () => window.removeEventListener("languageChanged", update);
}

function getLanguage(): Language {
  return localStorage.getItem("language") === "pt" ? "pt" : "en";
}

const TAG_LABELS = {
  en: {
    ready_to_ship: "Ready to Ship",
    new: "New",
    last_unit: "Last Unit",
    promotion: "Promotion",
  },
  pt: {
    ready_to_ship: "Pronto para envio",
    new: "Novo",
    last_unit: "Última unidade",
    promotion: "Promoção",
  },
};

export default function Home() {
  const [produtos, setProdutos] = useState<Product[]>([]);
  const [pesquisa, setPesquisa] = useState("");
  const [categoria, setCategoria] = useState("all");
  const [ordenacao, setOrdenacao] = useState("recentes");
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const language = useSyncExternalStore<Language>(subscribeLanguage, getLanguage, () => "en");
  const t = translations[language];

  // =========================
  // CARREGAR PRODUTOS
  // =========================

  useEffect(() => {
    let pedido: AbortController | undefined;

    async function carregarProdutos() {
      pedido?.abort();
      pedido = new AbortController();
      const { signal } = pedido;

      const publicacao = Date.parse(process.env.NEXT_PUBLIC_SITE_BUILT_AT!) || 0;
      readCatalogUpdate(signal).then((edicao) => {
        if (signal.aborted) return;
        setUltimaAtualizacao((anterior) => Math.max(anterior, publicacao, edicao ?? 0));
      });

      try {
        const artigos = await loadAvailableProducts(signal);
        if (signal.aborted) return;

        setProdutos(artigos);
        const artigoMaisNovo = Date.parse(artigos[0]?.created_at) || 0;
        setUltimaAtualizacao((anterior) => Math.max(anterior, publicacao, artigoMaisNovo));
      } catch (error) {
        if (signal.aborted) return;
        console.error("Erro ao carregar produtos:", error);
      } finally {
        if (!signal.aborted) setCarregando(false);
      }
    }

    carregarProdutos();
    window.addEventListener("focus", carregarProdutos);
    return () => {
      pedido?.abort();
      window.removeEventListener("focus", carregarProdutos);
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

  function nomeTag(tag: string) {
    return (
      TAG_LABELS[language][
        tag as keyof typeof TAG_LABELS.en
      ] || tag
    );
  }

  // =========================
  // CATEGORIA
  // =========================

  const categorias = [
    { id: "all", nome: t.all },
    { id: "sneakers", nome: t.sneakers },
    { id: "vestuario", nome: t.clothing },
    { id: "acessorios", nome: t.accessories },
  ];

  const dataAtualizacao = ultimaAtualizacao ? new Date(ultimaAtualizacao) : null;

  return (
    <main className="min-h-screen bg-[#f6f6f6] text-black">

      {/* HEADER */}

      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-2 min-[350px]:px-3 min-[400px]:px-6 lg:px-8">

          <div className="min-h-20 flex flex-wrap items-center justify-between gap-2 py-2">

            <div>
              <h1 className="text-base min-[375px]:text-xl sm:text-2xl font-black tracking-[0.18em]">
                {t.inventory}
              </h1>

              <p className="text-[10px] sm:text-xs text-gray-400 tracking-[0.2em] mt-1">
                {t.stockCatalog}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href="https://wa.me/351934329305"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="flex items-center justify-center rounded-full border border-gray-200 p-2 sm:px-4 text-sm font-medium hover:bg-gray-50 transition"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-6 text-green-600 sm:hidden"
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
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
              <LanguageSwitcher language={language} />
            </div>
          </div>

        </div>
      </header>

      {/* CONTEÚDO */}

      <section className="max-w-7xl mx-auto px-6 lg:px-8 pt-6 pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-gray-500 sm:text-sm">
          {dataAtualizacao && (
            <p className="flex items-center gap-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-4 shrink-0"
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
                className="font-medium tabular-nums text-gray-800"
              >
                {dataAtualizacao.toLocaleString(language === "pt" ? "pt-PT" : "en-GB", {
                  timeZone: "Europe/Lisbon",
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
            </p>
          )}
          <span className="ml-auto">
            {produtosFiltrados.length}{" "}
            {produtosFiltrados.length === 1 ? t.product : t.products}
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            aria-label={t.search}
            placeholder={t.search}
            className="min-w-0 flex-1 bg-white border border-gray-200 rounded-2xl px-5 py-4 outline-none focus:border-black transition"
          />
          <select
            value={ordenacao}
            onChange={(e) => setOrdenacao(e.target.value)}
            aria-label={t.sortProducts}
            className="bg-white border border-gray-200 rounded-2xl px-5 py-4 text-sm outline-none cursor-pointer sm:w-64"
          >
            <option value="recentes">
              {language === "en" ? "Newest → Oldest" : "Mais recente → Mais antigo"}
            </option>
            <option value="antigos">
              {language === "en" ? "Oldest → Newest" : "Mais antigo → Mais recente"}
            </option>
            <option value="preco-menor">
              {language === "en" ? "Price: Low → High" : "Preço: Menor → Maior"}
            </option>
            <option value="preco-maior">
              {language === "en" ? "Price: High → Low" : "Preço: Maior → Menor"}
            </option>
          </select>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {categorias.map(({ id, nome }) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategoria(id)}
              aria-pressed={categoria === id}
              className="rounded-full border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-600 hover:border-gray-400 aria-pressed:border-black aria-pressed:bg-black aria-pressed:text-white sm:px-5"
            >
              {nome}
            </button>
          ))}
        </div>
      </section>

      {/* PRODUTOS */}

      <section className="max-w-7xl mx-auto px-6 lg:px-8 pb-12">

        {carregando ? (
          <div className="py-20 text-center text-gray-400">
            {t.loading}
          </div>
        ) : produtosFiltrados.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl py-20 text-center text-gray-400">
            {t.noProducts}
          </div>
        ) : (

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

            {produtosFiltrados.map(
              (produto) => {

                const stock = stockTotal(produto);
                const photos = readProductPhotos(produto.image_url);

                const tamanhos =
                  [...(produto.product_sizes || [])]
                    .sort(
                      (a, b) =>
                        a.sort_order -
                        b.sort_order
                    );

                return (
                  <article
                    key={produto.id}
className="bg-white rounded-[28px] overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.08)] hover:shadow-[0_14px_40px_rgba(0,0,0,0.13)] hover:-translate-y-1 transition-all duration-300 flex flex-col"                  >

                    {/* IMAGEM */}

                    <ProductPhoto
                      key={produto.image_url}
                      src={photos.primary || "/inventory/products/air-force-white.png"}
                      secondarySrc={photos.secondary}
                      name={produto.name}
                      category={categorias.find(({ id }) => id === produto.category)?.nome ?? ""}
                      language={language}
                    />

                    {/* INFORMAÇÃO */}

<div className="px-6 pt-4 pb-5 flex flex-col flex-1">
                     <p className="text-xs text-gray-400 font-medium tracking-wide mb-2">
                        {produto.sku}
                      </p>

                     <h2 className="text-[19px] font-bold leading-snug tracking-[-0.01em]">
                        {produto.name}
                      </h2>

                      {/* TAGS */}

                      {produto.tags &&
                        produto.tags.length >
                          0 && (
                          <div className="flex flex-wrap gap-2 mt-4">

                            {produto.tags.map(
                              (tag) => (
                                <span
                                  key={tag}
                                  className="text-[10px] font-semibold uppercase tracking-wide bg-gray-100 px-3 py-1.5 rounded-full"
                                >
                                  {nomeTag(tag)}
                                </span>
                              )
                            )}

                          </div>
                        )}

                      {/* TAMANHOS */}

                      {tamanhos.length > 0 && (
                        <div className="my-2.5 flex items-start gap-2.5">
                          <span className="shrink-0 text-xs leading-7 text-gray-500">
                            {t.sizes}
                          </span>
                          <div className="flex min-w-0 flex-wrap gap-1.5">
                            {tamanhos.map((tamanho) => (
                              <span
                                key={tamanho.id}
                                className="min-w-8 max-w-full rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-center text-[13px] leading-[18px] font-medium wrap-anywhere"
                              >
                                {tamanho.size}
                                {Number(tamanho.quantity) > 1 && (
                                  <b className="ml-1">×{tamanho.quantity}</b>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* OBSERVAÇÕES */}

                      {produto.notes &&
                        produto.notes.trim() && (
                          <div className="mt-5 bg-gray-50 rounded-xl px-4 py-3">

                            <p className="text-[10px] uppercase tracking-wide font-semibold text-gray-400 mb-1">
                              {t.notes}
                            </p>

                            <p className="text-sm text-gray-600 leading-relaxed">
                              {produto.notes}
                            </p>

                          </div>
                        )}

                      {/* PREÇO / STOCK */}

                      <div className="flex justify-between items-center mt-auto pt-4 border-t border-gray-100">
                        <div className="flex items-baseline gap-3 flex-wrap">
                          {produto.retail_price != null &&
                            Number(produto.retail_price) > Number(produto.price) && (
                              <span className="text-sm text-gray-400 line-through">
                                {Number(produto.retail_price).toFixed(2)} €
                              </span>
                            )}
                          <span className="text-2xl font-bold text-green-700">
                            {Number(produto.price).toFixed(2)} €
                          </span>
                        </div>
                        <span className="text-xs font-medium bg-gray-100 text-gray-700 px-4 py-2 rounded-full whitespace-nowrap">
                          {stock}{" "}
                          {t.inStock}
                        </span>

                      </div>

                    </div>

                  </article>
                );
              }
            )}

          </div>

        )}

      </section>

    </main>
  );
}
