"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { adminUrl, voltarAoPainel } from "@/lib/adminNavigation";
import { recordCatalogUpdate } from "@/lib/catalogUpdate";
import ProductImageFields from "@/components/ProductImageFields";
import ProductTags from "@/components/ProductTags";
import { estadoProduto, SOLD_OUT } from "@/lib/products";
import { emptyPhotos, photosReady, saveProductPhotos } from "@/lib/productImage";

type Tamanho = {
  tamanho: string;
  quantidade: string;
};

export default function NovoProdutoPage() {
  const [nome, setNome] = useState("");
  const [sku, setSku] = useState("");
  const [preco, setPreco] = useState("");
  const [precoRetail, setPrecoRetail] = useState("");
  const [categoria, setCategoria] = useState("sneakers");
  const [tags, setTags] = useState<string[]>([]);
  const [observacoes, setObservacoes] = useState("");

  const [imagens, setImagens] = useState(emptyPhotos);

  const [tamanhos, setTamanhos] = useState<Tamanho[]>([
    { tamanho: "", quantidade: "" },
  ]);

  const [guardando, setGuardando] = useState(false);
  const quantidadePadrao = tags.includes(SOLD_OUT) ? 0 : 1;

  function adicionarTamanho() {
    setTamanhos([
      ...tamanhos,
      { tamanho: "", quantidade: "" },
    ]);
  }

  function eliminarTamanho(index: number) {
    if (tamanhos.length === 1) return;

    setTamanhos(
      tamanhos.filter((_, i) => i !== index)
    );
  }

  function subirTamanho(index: number) {
    if (index === 0) return;

    const novosTamanhos = [...tamanhos];

    [
      novosTamanhos[index - 1],
      novosTamanhos[index],
    ] = [
      novosTamanhos[index],
      novosTamanhos[index - 1],
    ];

    setTamanhos(novosTamanhos);
  }

  function descerTamanho(index: number) {
    if (index === tamanhos.length - 1) return;

    const novosTamanhos = [...tamanhos];

    [
      novosTamanhos[index],
      novosTamanhos[index + 1],
    ] = [
      novosTamanhos[index + 1],
      novosTamanhos[index],
    ];

    setTamanhos(novosTamanhos);
  }

  function alterarTamanho(
    index: number,
    campo: "tamanho" | "quantidade",
    valor: string
  ) {
    const novosTamanhos = [...tamanhos];

    novosTamanhos[index] = {
      ...novosTamanhos[index],
      [campo]: valor,
    };

    setTamanhos(novosTamanhos);
  }

  async function guardarProduto() {
    if (guardando) return;

    if (!nome.trim()) {
      alert("Preenche o nome do produto.");
      return;
    }

    if (!sku.trim()) {
      alert("Preenche o SKU.");
      return;
    }

    const precoNumero = Number(preco);

    if (
      preco.trim() === "" ||
      Number.isNaN(precoNumero) ||
      precoNumero < 0
    ) {
      alert("Introduz um preço válido.");
      return;
    }

    const tamanhosValidos = tamanhos
      .filter((item) => item.tamanho.trim() !== "")
      .map((item, index) => ({
        size: item.tamanho.trim(),
        quantity: item.quantidade.trim() === "" ? quantidadePadrao : Number(item.quantidade),
        sort_order: index,
      }));

    for (const item of tamanhosValidos) {
      if (!Number.isInteger(item.quantity) || item.quantity < 0) {
        alert(`A quantidade do tamanho ${item.size} não é válida.`);
        return;
      }
    }

    setGuardando(true);
    let criado = false;

    try {
      const imagemFinal = await saveProductPhotos(imagens);

      // =========================
      // CRIAR PRODUTO
      // =========================

      const { data, error } = await supabase
        .from("products")
        .insert({
          name: nome.trim(),
          sku: sku.trim(),
          price: precoNumero,
          retail_price: precoRetail.trim() === "" ? null : Number(precoRetail),
          image_url: imagemFinal,
          category: categoria,
          tags: tags,
          notes:
            observacoes.trim() || null,
        })
        .select()
        .single();

      if (error || !data) {
        console.error(error);

        alert(
          `Erro ao criar produto: ${
            error?.message ||
            "erro desconhecido"
          }`
        );

        return;
      }
      criado = true;

      // =========================
      // TAMANHOS
      // =========================

      if (tamanhosValidos.length > 0) {
        const { error: tamanhosError } =
          await supabase
            .from("product_sizes")
            .insert(tamanhosValidos.map((item) => ({ ...item, product_id: data.id })));

        if (tamanhosError) {
          console.error(tamanhosError);

          alert(
            `Produto criado, mas ocorreu um erro nos tamanhos: ${tamanhosError.message}`
          );

          return;
        }
      }
    } catch (erro) {
      console.error(erro);

      alert(
        erro instanceof Error ? erro.message : "Ocorreu um erro inesperado ao criar o produto."
      );

      return;
    } finally {
      if (criado) await recordCatalogUpdate();
      setGuardando(false);
    }

    alert("Produto criado com sucesso!");
    const comStock = tamanhosValidos.some((item) => item.quantity > 0);
    window.location.href = adminUrl(estadoProduto(tags, comStock));
  }

  return (
    <main className="min-h-screen bg-gray-100">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">

        {/* TOPO */}

        <button
          type="button"
          onClick={voltarAoPainel}
          className="text-sm text-gray-500 hover:text-black mb-6"
        >
          ← Voltar ao painel
        </button>

        <h1 className="text-3xl font-bold">
          Adicionar produto
        </h1>

        <p className="text-gray-500 mt-2">
          Adiciona um novo produto ao inventário.
        </p>

        {/* FORMULÁRIO */}

        <div className="mt-8 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">

          <ProductImageFields
            value={imagens}
            onChange={setImagens}
            disabled={guardando}
          />

          {/* NOME */}

          <div className="mb-5">
            <label className="block text-sm font-semibold mb-2">
              Nome do produto
            </label>

            <input
              type="text"
              placeholder="Ex: Nike Air Force 1 Low White"
              value={nome}
              onChange={(e) =>
                setNome(e.target.value)
              }
              className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-black"
            />
          </div>

          {/* SKU + PREÇO */}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">

            <div>
              <label className="block text-sm font-semibold mb-2">
                SKU
              </label>

              <input
                type="text"
                placeholder="Ex: CW2288-111"
                value={sku}
                onChange={(e) =>
                  setSku(e.target.value)
                }
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-black"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">
                Preço (€)
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex: 80.00"
                value={preco}
                onChange={(e) =>
                  setPreco(e.target.value)
                }
                className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-black"
              />
            </div>

          </div>

{/* PREÇO RETAIL */}

<div className="mb-5">
  <label className="block text-sm font-semibold mb-2">
    Retail Price (€)
  </label>

  <input
    type="number"
    min="0"
    step="0.01"
    placeholder="Ex: 189.99"
    value={precoRetail}
    onChange={(e) => setPrecoRetail(e.target.value)}
    className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-black"
  />

  <p className="text-xs text-gray-400 mt-2">
    Opcional. Será apresentado riscado no catálogo.
  </p>
</div>

{/* CATEGORIA */}

          <div className="mb-7">
            <label className="block text-sm font-semibold mb-2">
              Categoria
            </label>

            <select
              value={categoria}
              onChange={(e) =>
                setCategoria(e.target.value)
              }
              className="w-full border border-gray-200 rounded-xl px-4 py-3 bg-white outline-none focus:border-black"
            >
              <option value="sneakers">
                Sneakers
              </option>

              <option value="vestuario">
                Vestuário
              </option>

              <option value="acessorios">
                Acessórios
              </option>
            </select>
          </div>

          <ProductTags tags={tags} onChange={setTags} disabled={guardando} />

          {/* OBSERVAÇÕES */}

          <div className="mb-8">
            <label className="block text-sm font-semibold mb-2">
              Observações
            </label>

            <textarea
              value={observacoes}
              onChange={(e) =>
                setObservacoes(
                  e.target.value
                )
              }
              placeholder="Ex: Caixa original incluída, envio em 24/48h..."
              rows={4}
              className="w-full border border-gray-200 rounded-xl px-4 py-3 outline-none focus:border-black resize-none"
            />

            <p className="text-xs text-gray-400 mt-2">
              Opcional. Esta informação pode
              aparecer no catálogo.
            </p>
          </div>

          {/* TAMANHOS */}

          <div className="border-t border-gray-200 pt-6">

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold">
                  Tamanhos e stock
                </h2>

                <p className="text-sm text-gray-500 mt-1">
                  Adiciona os tamanhos pela ordem
                  em que queres que apareçam.
                </p>
              </div>

              <button
                type="button"
                onClick={adicionarTamanho}
                className="bg-gray-100 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-200"
              >
                + Adicionar tamanho
              </button>
            </div>

            <div className="space-y-3">

              {tamanhos.map(
                (item, index) => (
                  <div
                    key={index}
                    className="border border-gray-200 rounded-xl p-4"
                  >

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          Tamanho
                        </label>

                        <input
                          type="text"
                          placeholder="Ex: 42"
                          value={
                            item.tamanho
                          }
                          onChange={(e) =>
                            alterarTamanho(
                              index,
                              "tamanho",
                              e.target.value
                            )
                          }
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-black"
                        />
                      </div>

                      <div>
                        <label className="block text-xs text-gray-500 mb-1">
                          Quantidade (opcional)
                        </label>

                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder={quantidadePadrao === 0 ? "0 (sem stock)" : "1 por defeito"}
                          value={
                            item.quantidade
                          }
                          onChange={(e) =>
                            alterarTamanho(
                              index,
                              "quantidade",
                              e.target.value
                            )
                          }
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-black"
                        />
                      </div>

                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">

                      <button
                        type="button"
                        onClick={() =>
                          subirTamanho(index)
                        }
                        disabled={
                          index === 0
                        }
                        className="bg-gray-100 px-3 py-2 rounded-lg text-sm disabled:opacity-30"
                      >
                        ↑ Subir
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          descerTamanho(index)
                        }
                        disabled={
                          index ===
                          tamanhos.length -
                            1
                        }
                        className="bg-gray-100 px-3 py-2 rounded-lg text-sm disabled:opacity-30"
                      >
                        ↓ Descer
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          eliminarTamanho(
                            index
                          )
                        }
                        disabled={
                          tamanhos.length ===
                          1
                        }
                        className="bg-red-50 text-red-600 px-3 py-2 rounded-lg text-sm disabled:opacity-30"
                      >
                        Eliminar
                      </button>

                    </div>

                  </div>
                )
              )}

            </div>
          </div>

          {/* GUARDAR */}

          <button
            type="button"
            onClick={guardarProduto}
            disabled={guardando || !photosReady(imagens)}
            className="mt-8 w-full bg-black text-white px-5 py-4 rounded-xl font-medium disabled:opacity-50"
          >
            {guardando
              ? "A guardar..."
              : "Guardar produto"}
          </button>

        </div>
      </div>
    </main>
  );
}
