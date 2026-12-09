"use client";

import { useEffect, useState } from "react";
import type { Categoria, ItemRanking } from "@/lib/tipos";

/** Evento disparado depois de um envio, para o painel recarregar na hora */
export const EVENTO_RANKING_ATUALIZADO = "chiado:ranking-atualizado";
const INTERVALO_MS = 30_000;

type Carga =
  | { fase: "carregando" }
  | { fase: "erro" }
  | { fase: "pronto"; itens: ItemRanking[] };

/**
 * Top 10 do dia da categoria ativa, com cara de visor de rádio antigo.
 * Desktop (lg): fixo à direita. Mobile: abaixo do jogo, num accordion.
 * Atualiza ao trocar de categoria, a cada 30s e logo depois de um envio.
 */
export default function Ranking({ categoria }: { categoria: Categoria }) {
  const [carga, setCarga] = useState<Carga>({ fase: "carregando" });
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    let cancelado = false;
    const controle = new AbortController();

    async function carregar() {
      try {
        const r = await fetch(`/api/ranking?categoria=${encodeURIComponent(categoria)}`, {
          signal: controle.signal,
          cache: "no-store",
        });
        if (!r.ok) throw new Error(String(r.status));
        const itens = (await r.json()) as ItemRanking[];
        if (!cancelado) setCarga({ fase: "pronto", itens });
      } catch {
        if (!cancelado && !controle.signal.aborted) setCarga({ fase: "erro" });
      }
    }

    void carregar();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void carregar();
    }, INTERVALO_MS);
    const aoAtualizar = () => void carregar();
    window.addEventListener(EVENTO_RANKING_ATUALIZADO, aoAtualizar);
    return () => {
      cancelado = true;
      controle.abort();
      clearInterval(timer);
      window.removeEventListener(EVENTO_RANKING_ATUALIZADO, aoAtualizar);
    };
  }, [categoria]);

  return (
    <aside
      aria-label={`Ranking de ${categoria}`}
      className="w-full rounded-lg border-[3px] border-[#2a2a22] bg-[#0b0d09] p-3 font-mono text-[#7dff8a] shadow-[inset_0_0_24px_rgba(125,255,138,0.12)] lg:fixed lg:right-6 lg:top-6 lg:z-20 lg:w-64"
    >
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-controls="lista-ranking"
        className="flex w-full items-center justify-between text-base font-bold uppercase tracking-widest lg:hidden"
      >
        Ver Ranking <span aria-hidden="true">{aberto ? "▲" : "▼"}</span>
      </button>
      <p className="hidden text-sm font-bold uppercase tracking-widest lg:block">
        ◉ Top 10 · {categoria}
      </p>

      <div id="lista-ranking" className={`${aberto ? "mt-3 block" : "hidden"} lg:mt-3 lg:block`}>
        {carga.fase === "carregando" ? (
          <p className="text-sm opacity-70">Sintonizando…</p>
        ) : carga.fase === "erro" ? (
          <p className="text-sm text-[#ffb347]">Sem sinal do ranking agora.</p>
        ) : carga.itens.length === 0 ? (
          <p className="text-sm opacity-70">Ninguém no ar ainda hoje. Seja o primeiro.</p>
        ) : (
          <ol className="space-y-1 text-sm">
            {carga.itens.map((item) => (
              <li key={item.posicao} className="flex gap-2 [text-shadow:0_0_6px_rgba(125,255,138,0.6)]">
                <span className="w-6 shrink-0 text-right opacity-70">
                  {String(item.posicao).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.nome}</span>
                <span className="shrink-0 tabular-nums">{String(item.pontos).padStart(3, " ")}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}
