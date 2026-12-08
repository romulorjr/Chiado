"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Jogo from "./Jogo";
import type { Categoria } from "@/lib/tipos";

interface Aba {
  rotulo: string;
  /** Sem categoria = jogo geral */
  categoria?: Categoria;
}

const ABAS: Aba[] = [
  { rotulo: "Top Hits" },
  { rotulo: "MPB", categoria: "MPB" },
  { rotulo: "Rock Nacional", categoria: "Rock Nacional" },
  { rotulo: "Sertanejo", categoria: "Sertanejo" },
  { rotulo: "Pagode", categoria: "Pagode" },
  { rotulo: "Pop", categoria: "Pop" },
  { rotulo: "Funk", categoria: "Funk" },
  { rotulo: "Trap", categoria: "Trap" },
];

const ID_PAINEL = "painel-jogo";

/** Abas de categoria; cada aba é um jogo com música e progresso próprios */
export default function JogoComAbas() {
  const [ativa, setAtiva] = useState(0);
  const botoes = useRef<(HTMLButtonElement | null)[]>([]);

  function irPara(indice: number) {
    const i = (indice + ABAS.length) % ABAS.length;
    setAtiva(i);
    botoes.current[i]?.focus();
  }

  // Padrão WAI-ARIA de abas: ←→ trocam de aba, Home/End vão às pontas
  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>) {
    const destino = { ArrowRight: ativa + 1, ArrowLeft: ativa - 1, Home: 0, End: ABAS.length - 1 }[
      e.key
    ];
    if (destino === undefined) return;
    e.preventDefault();
    irPara(destino);
  }

  const aba = ABAS[ativa];

  return (
    <div className="flex w-full flex-col items-center gap-8">
      <div
        role="tablist"
        aria-label="Categorias"
        className="-mx-6 flex w-[calc(100%+3rem)] gap-1 overflow-x-auto px-6 pb-1"
      >
        {ABAS.map((a, i) => (
          <button
            key={a.rotulo}
            ref={(el) => {
              botoes.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`aba-${i}`}
            aria-selected={i === ativa}
            aria-controls={ID_PAINEL}
            tabIndex={i === ativa ? 0 : -1}
            onClick={() => setAtiva(i)}
            onKeyDown={aoTeclar}
            className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition ${
              i === ativa
                ? "bg-emerald-500 text-neutral-950"
                : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
            }`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={ID_PAINEL}
        aria-labelledby={`aba-${ativa}`}
        className="w-full"
      >
        {/* key: trocar de aba desmonta o jogo anterior (para o áudio e limpa o estado) */}
        <Jogo key={aba.rotulo} categoria={aba.categoria} />
      </div>
    </div>
  );
}
