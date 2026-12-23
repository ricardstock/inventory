"use client";

import { supabase } from "@/lib/supabase";
import { recordCatalogUpdate } from "@/lib/catalogUpdate";
import { loadAdminProducts, type Product } from "@/lib/products";
import AdminInventory from "@/components/AdminInventory";
import AdminStatistics from "@/components/AdminStatistics";
import { Suspense, useEffect, useState } from "react";

export default function AdminPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [produtos, setProdutos] = useState<Product[] | null>(null);
  const [erroProdutos, setErroProdutos] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [aEliminar, setAEliminar] = useState<number | null>(null);
  const [estatisticas, setEstatisticas] = useState(false);

  // ==========================================
  // VERIFICAR SESSÃO
  // ==========================================

  useEffect(() => {
    async function verificarSessao() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        setLoggedIn(true);
      }

      setCarregando(false);
    }

    verificarSessao();

    // Mantém o estado atualizado caso a sessão
    // seja alterada
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setLoggedIn(!!session);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // ==========================================
  // CARREGAR PRODUTOS
  // ==========================================

  useEffect(() => {
    if (!loggedIn) return;

    const pedido = new AbortController();
    loadAdminProducts(pedido.signal)
      .then((data) => {
        if (pedido.signal.aborted) return;
        setProdutos(data);
        setErroProdutos(false);
      })
      .catch((error) => {
        if (pedido.signal.aborted) return;
        console.error("Erro ao carregar produtos:", error);
        setErroProdutos(true);
      });

    return () => pedido.abort();
  }, [loggedIn]);

  // ==========================================
  // LOGIN
  // ==========================================

  async function handleLogin() {
    if (!email.trim() || !password) {
      alert("Preenche o email e a password.");
      return;
    }

    const { error } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

    if (error) {
      console.error(error);
      alert(error.message);
      return;
    }

    setLoggedIn(true);
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  async function handleLogout() {
    const { error } =
      await supabase.auth.signOut();

    if (error) {
      console.error(error);
      alert(
        `Erro ao terminar sessão: ${error.message}`
      );
      return;
    }

    setLoggedIn(false);
    setEstatisticas(false);
    setProdutos(null);
    setErroProdutos(false);
  }

  // ==========================================
  // ELIMINAR PRODUTO
  // ==========================================

  async function eliminarProduto(
    produtoId: number
  ) {
    if (aEliminar !== null) return;

    const confirmar = window.confirm(
      "Eliminar este produto e todos os tamanhos definitivamente?\n\nPara o manter no catálogo, escolhe «Esgotado» em «Editar». Para o ocultar, remove o stock e desmarca «Esgotado»."
    );

    if (!confirmar) return;

    setAEliminar(produtoId);
    let alterado = false;

    try {
      // ======================================
      // 1. ELIMINAR TAMANHOS
      // ======================================

      const {
        error: erroTamanhos,
        count: tamanhosEliminados,
      } = await supabase
        .from("product_sizes")
        .delete({ count: "exact" })
        .eq("product_id", produtoId);

      if (erroTamanhos) {
        console.error(
          "Erro ao eliminar tamanhos:",
          erroTamanhos
        );

        alert(
          `Erro ao eliminar tamanhos: ${erroTamanhos.message}`
        );

        return;
      }
      alterado = (tamanhosEliminados ?? 0) > 0;

      // ======================================
      // 2. ELIMINAR PRODUTO
      // ======================================

      const {
        error: erroProduto,
      } = await supabase
        .from("products")
        .delete()
        .eq("id", produtoId);

      if (erroProduto) {
        console.error(
          "Erro ao eliminar produto:",
          erroProduto
        );

        alert(
          `Erro ao eliminar produto: ${erroProduto.message}`
        );

        return;
      }
      alterado = true;

      // ======================================
      // 3. ATUALIZAR PAINEL
      // ======================================

      setProdutos((atuais) =>
        atuais?.filter((produto) => produto.id !== produtoId) ?? null
      );

    } catch (erro) {
      console.error(
        "Erro inesperado:",
        erro
      );

      alert(
        "Ocorreu um erro inesperado ao eliminar o produto."
      );
      return;
    } finally {
      if (alterado) await recordCatalogUpdate();
      setAEliminar(null);
    }

    alert("Produto eliminado com sucesso!");
  }

  // ==========================================
  // LOADING
  // ==========================================

  if (carregando) {
    return (
      <main className="min-h-screen bg-gray-100">
        <div className="max-w-6xl mx-auto px-8 py-10">
          <p className="text-gray-500">
            A carregar...
          </p>
        </div>
      </main>
    );
  }

  // ==========================================
  // PAINEL ADMIN
  // ==========================================

  if (loggedIn) {
    return (
      <main className="min-h-screen bg-gray-100">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          <header className="mb-6 flex items-center justify-between gap-3">
            <h1 className="text-xl font-bold tracking-tight min-[375px]:text-2xl sm:text-3xl">
              Painel de Administração
            </h1>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Terminar sessão"
              title="Terminar sessão"
              className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-3 hover:border-gray-400 sm:px-4"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-13 5 5-5 5m5-5H9" />
              </svg>
              <span className="hidden text-sm sm:inline">Terminar sessão</span>
            </button>
          </header>

          <div className="mb-6 flex gap-6 border-b border-gray-200" role="group" aria-label="Secções do painel">
            {["Inventário", "Estatísticas"].map((nome, index) => (
              <button
                type="button"
                key={nome}
                aria-pressed={estatisticas === (index === 1)}
                onClick={() => setEstatisticas(index === 1)}
                className="-mb-px flex items-center gap-2 border-b-2 border-transparent pb-3 text-sm! font-semibold! text-gray-500 hover:text-black aria-pressed:border-black aria-pressed:text-black"
              >
                <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
                  <path d={index === 0 ? "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10" : "M3 3v18h18M8 16v-5m5 5V5m5 11V8"} />
                </svg>
                {nome}
              </button>
            ))}
          </div>
          {estatisticas && <AdminStatistics />}
          <div hidden={estatisticas}>
          {erroProdutos ? (
            <p role="alert" className="text-red-700">
              Não foi possível carregar o inventário.{" "}
              <button type="button" className="underline" onClick={() => window.location.reload()}>
                Tentar novamente
              </button>
            </p>
          ) : produtos === null ? (
            <p role="status" className="text-gray-500">A carregar produtos…</p>
          ) : (
            <Suspense fallback={<p role="status">A carregar produtos…</p>}>
              <AdminInventory
                produtos={produtos}
                aEliminar={aEliminar}
                eliminarProduto={eliminarProduto}
              />
            </Suspense>
          )}
          </div>
        </div>
      </main>
    );
  }

  // ==========================================
  // LOGIN
  // ==========================================

  return (
    <main className="min-h-screen bg-gray-100">

      <div className="max-w-6xl mx-auto px-8 py-10">

        <h1 className="text-3xl font-bold">
          Painel de Administração
        </h1>

        <p className="text-gray-500 mt-2">
          Gere os produtos e o stock do teu inventário.
        </p>

        <div className="mt-8 max-w-md bg-white p-6 rounded-2xl border border-gray-200">

          <label className="block text-sm font-medium mb-2">
            Email
          </label>

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleLogin();
              }
            }}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-4 outline-none focus:border-black"
          />

          <label className="block text-sm font-medium mb-2">
            Password
          </label>

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) =>
              setPassword(e.target.value)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleLogin();
              }
            }}
            className="w-full border border-gray-200 rounded-xl px-4 py-3 mb-4 outline-none focus:border-black"
          />

          <button
            type="button"
            onClick={handleLogin}
            className="w-full bg-black text-white rounded-xl py-3 font-medium"
          >
            Entrar
          </button>

        </div>

      </div>

    </main>
  );
}
