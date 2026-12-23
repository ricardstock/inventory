import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { estadoPainel } from "@/lib/adminNavigation";
import { readProductPhotos } from "@/lib/productImage";
import { estadoProduto, stockTotal, USED, type Product } from "@/lib/products";
import UsedBadge from "@/components/UsedBadge";

type Props = {
  produtos: Product[];
  aEliminar: number | null;
  eliminarProduto: (id: number) => void;
};

const estados = { todos: "Todos", ativos: "Ativos", esgotados: "Esgotados", inativos: "Inativos" };
type Estado = keyof typeof estados;

const categorias: Record<string, string> = {
  sneakers: "Sneakers",
  vestuario: "Vestuário",
  acessorios: "Acessórios",
};

const preco = new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" });

function normalizar(texto: string | null) {
  return (texto ?? "").trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export default function AdminInventory({ produtos, aEliminar, eliminarProduto }: Props) {
  const params = useSearchParams();
  const pagina = estadoPainel(params.get("estado"));
  const pesquisaRef = useRef<HTMLInputElement>(null);
  const [pesquisa, setPesquisa] = useState("");
  const [filtroPesquisa, setFiltroPesquisa] = useState<Estado>("todos");
  const termo = normalizar(pesquisa);
  const selecionado = termo ? filtroPesquisa : pagina;

  const inventario = useMemo(() => produtos.map((produto) => {
    const stock = stockTotal(produto);
    return {
      produto,
      stock,
      estado: estadoProduto(produto.tags, stock > 0),
      nome: normalizar(produto.name),
      sku: normalizar(produto.sku),
    };
  }), [produtos]);

  const todos = inventario.filter(({ nome, sku }) =>
    !termo || nome.includes(termo) || sku.includes(termo)
  );
  const listas = {
    todos,
    ativos: todos.filter(({ estado }) => estado === "ativos"),
    esgotados: todos.filter(({ estado }) => estado === "esgotados"),
    inativos: todos.filter(({ estado }) => estado === "inativos"),
  };
  const resultados = listas[selecionado];
  const opcoes: Estado[] = termo ? ["todos", "ativos", "esgotados", "inativos"] : ["ativos", "esgotados", "inativos"];

  function pesquisar(valor: string) {
    setPesquisa(valor);
    setFiltroPesquisa("todos");
  }

  function selecionar(estado: Estado) {
    if (termo) {
      setFiltroPesquisa(estado);
    } else if (estado !== pagina) {
      const url = new URL(window.location.href);
      url.searchParams.set("estado", estado);
      window.history.pushState(null, "", url);
    }
  }

  return (
    <section aria-label="Produtos">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="pesquisa-produtos" className="mb-2 block text-sm font-medium text-gray-700">
            Pesquisar em todos os produtos
          </label>
          <div className="relative">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-gray-400">
              <circle cx="10.5" cy="10.5" r="7" />
              <path d="m16 16 5 5" />
            </svg>
            <input
              id="pesquisa-produtos"
              ref={pesquisaRef}
              type="search"
              autoComplete="off"
              placeholder="Nome do produto ou SKU"
              value={pesquisa}
              onChange={(event) => pesquisar(event.target.value)}
              className="h-12 w-full rounded-xl border border-gray-200 bg-white px-12 outline-none focus:border-black [&::-webkit-search-cancel-button]:hidden"
            />
            {pesquisa && (
              <button
                type="button"
                aria-label="Limpar pesquisa"
                onClick={() => {
                  pesquisar("");
                  pesquisaRef.current?.focus();
                }}
                className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M6 6l12 12M6 18 18 6" />
                </svg>
              </button>
            )}
          </div>
        </div>
        <a
          href={`/inventory/admin/novo-produto/?estado=${pagina}`}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-black px-5 font-medium text-white hover:bg-gray-800"
        >
          <span aria-hidden="true" className="text-xl">+</span> Adicionar produto
        </a>
      </div>

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Estado dos produtos" className={`grid w-full rounded-xl bg-gray-200/80 p-1 sm:flex sm:w-auto ${termo ? "grid-cols-4" : "grid-cols-3"}`}>
          {opcoes.map((estado) => (
            <button
              key={estado}
              type="button"
              aria-pressed={selecionado === estado}
              onClick={() => selecionar(estado)}
              className="group flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-gray-600 hover:text-black aria-pressed:bg-white aria-pressed:text-black aria-pressed:shadow-sm sm:flex-row sm:gap-2 sm:px-4"
            >
              <span className="text-xs font-medium min-[400px]:text-sm">{estados[estado]}</span>
              <span className="rounded-full bg-black/5 px-1.5 py-0.5 text-xs tabular-nums group-aria-pressed:bg-black group-aria-pressed:text-white">
                {listas[estado].length}
              </span>
            </button>
          ))}
        </div>
        <p role="status" className="text-sm text-gray-500">
          {termo
            ? `${resultados.length} ${resultados.length === 1 ? "resultado" : "resultados"}`
            : `${produtos.length} ${produtos.length === 1 ? "produto" : "produtos"} no total`}
        </p>
      </div>

      <div className="space-y-3">
        {resultados.length === 0 && (
          <p className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center text-gray-500">
            {produtos.length === 0
              ? "Ainda não tens produtos."
              : termo
                ? "Nenhum produto encontrado para esta pesquisa."
                : `Não há produtos ${pagina}.`}
          </p>
        )}
        {resultados.map(({ produto, stock, estado }) => {
          const photos = readProductPhotos(produto.image_url);
          return (
            <article key={produto.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4">
              <div className="relative grid size-20 shrink-0 place-items-center rounded-xl border border-gray-100 bg-gray-50 sm:size-24">
                {photos.primary ? (
                  <Image src={photos.primary} alt="" fill unoptimized referrerPolicy="no-referrer" className="object-contain p-2" />
                ) : (
                  <span className="text-xs text-gray-400">Sem imagem</span>
                )}
                {photos.secondary && (
                  <span className="absolute right-1 bottom-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] text-white">2 fotos</span>
                )}
              </div>
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h2 className="font-semibold">{produto.name}</h2>
                <p className="mt-1 text-sm text-gray-500">
                  SKU: {produto.sku}
                  {produto.category && ` · ${categorias[produto.category] ?? produto.category}`}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-sm font-semibold">{preco.format(produto.price)}</span>
                  {produto.tags?.includes(USED) && <UsedBadge language="pt" />}
                  {estado === "esgotados" ? (
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800">
                      Esgotado · Visível no catálogo
                    </span>
                  ) : (
                    <span
                      title={stock ? "Visível no catálogo" : "Oculto no catálogo"}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${stock ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}
                    >
                      {stock ? `Ativo · ${stock} em stock` : "Inativo · Sem stock"}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex w-full gap-2 sm:w-auto">
                <a
                  href={`/inventory/admin/editar-produto/?id=${produto.id}&estado=${pagina}`}
                  className="flex flex-1 items-center justify-center rounded-lg bg-black px-5 py-2 text-sm font-medium text-white hover:bg-gray-800"
                >
                  Editar
                </a>
                <button
                  type="button"
                  disabled={aEliminar !== null}
                  onClick={() => eliminarProduto(produto.id)}
                  className="flex-1 rounded-lg border border-red-100 px-4 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <span className="text-sm">{aEliminar === produto.id ? "A eliminar…" : "Eliminar"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
