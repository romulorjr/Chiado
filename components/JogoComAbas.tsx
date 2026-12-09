"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, type KeyboardEvent } from "react";
import IconeCategoria from "./IconeCategoria";
import Jogo from "./Jogo";
import Ranking from "./Ranking";
import { SLUG_CATEGORIA, categoriaDoSlug, type Categoria } from "@/lib/tipos";

/** Abas na ordem de exibição */
const ABAS: Categoria[] = ["MPB", "Pagode", "Sertanejo", "Funk", "Trap", "Pop"];
const PADRAO: Categoria = "MPB";
const ID_PAINEL = "painel-jogo";

function urlDaAba(categoria: Categoria): string {
  const params = new URLSearchParams(window.location.search);
  params.set("aba", SLUG_CATEGORIA[categoria]);
  return `${window.location.pathname}?${params}`;
}

/**
 * Abas de categoria; cada aba é um jogo com música e progresso próprios.
 * A aba fica em ?aba=<slug>. Sem o parâmetro, abre MPB. Slug desconhecido
 * (inclusive os antigos top-hits e rock-nacional) é trocado por ?aba=mpb.
 */
export default function JogoComAbas() {
  const params = useSearchParams();
  const slug = params.get("aba");
  const ativa = categoriaDoSlug(slug) ?? PADRAO;
  const botoes = useRef<(HTMLButtonElement | null)[]>([]);

  // Redireciona slug inválido sem criar entrada no histórico
  useEffect(() => {
    if (slug !== null && !categoriaDoSlug(slug)) {
      window.history.replaceState(null, "", urlDaAba(PADRAO));
    }
  }, [slug]);

  function selecionar(categoria: Categoria, focar = false) {
    if (categoria !== ativa) window.history.pushState(null, "", urlDaAba(categoria));
    if (focar) botoes.current[ABAS.indexOf(categoria)]?.focus();
  }

  // Padrão WAI-ARIA de abas: ←→ trocam de aba, Home/End vão às pontas
  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    const atual = ABAS.indexOf(ativa);
    const destino = { ArrowRight: atual + 1, ArrowLeft: atual - 1, Home: 0, End: ABAS.length - 1 }[
      e.key
    ];
    if (destino === undefined) return;
    e.preventDefault();
    selecionar(ABAS[(destino + ABAS.length) % ABAS.length], true);
  }

  return (
    <div data-cat={SLUG_CATEGORIA[ativa]} className="radio min-h-dvh bg-esmalte">
    <main className="mx-auto flex w-full max-w-md flex-col gap-3 px-5 py-4">
      <h1 className="text-[40px] font-extrabold leading-tight">Chiado</h1>
      <div role="tablist" aria-label="Categorias" className="grid grid-cols-3 gap-1.5">
        {ABAS.map((categoria, i) => {
          const selecionada = categoria === ativa;
          return (
            <button
              key={categoria}
              ref={(el) => {
                botoes.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`aba-${SLUG_CATEGORIA[categoria]}`}
              aria-selected={selecionada}
              aria-controls={ID_PAINEL}
              tabIndex={selecionada ? 0 : -1}
              onClick={() => selecionar(categoria)}
              onKeyDown={aoTeclar}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-lg border-[3px] text-[15px] ${
                selecionada ? "border-marfim bg-luz font-extrabold text-tinta" : "border-tinta bg-tinta"
              }`}
            >
              {selecionada && <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-agulha" />}
              <IconeCategoria categoria={categoria} />
              {categoria}
            </button>
          );
        })}
      </div>

      <div aria-hidden="true" className="h-2.5" style={{ background: "var(--tela)" }} />

      <div
        role="tabpanel"
        id={ID_PAINEL}
        aria-labelledby={`aba-${SLUG_CATEGORIA[ativa]}`}
        className="w-full"
      >
        {/* key: trocar de aba desmonta o jogo anterior (para o áudio e limpa o estado) */}
        <Jogo key={ativa} categoria={ativa} />
      </div>

      <Ranking categoria={ativa} />
    </main>
    </div>
  );
}
