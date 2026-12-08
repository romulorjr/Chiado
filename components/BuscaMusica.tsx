"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { ResultadoBusca } from "@/lib/tipos";

export function rotuloMusica(item: ResultadoBusca): string {
  return `${item.titulo} – ${item.artista}`;
}

interface BuscaMusicaProps {
  texto: string;
  onTextoChange: (texto: string) => void;
  /** Resultados já buscados pelo pai */
  resultados: ResultadoBusca[];
  buscando: boolean;
  /** Mensagem no lugar da lista (ex.: busca indisponível) */
  aviso?: string | null;
  /** Abre o dropdown; o pai decide (ex.: só com o mínimo de caracteres) */
  podeAbrir: boolean;
  selecionada: ResultadoBusca | null;
  onSelecionar: (item: ResultadoBusca) => void;
  /** Enter sem item destacado no dropdown */
  onEnter: () => void;
  desabilitado?: boolean;
}

/**
 * Combobox de músicas. O dropdown abre acima do input e mostra todos os
 * resultados, com scroll. Setas ↑↓ destacam, Enter seleciona, Esc fecha.
 */
export default function BuscaMusica({
  texto,
  onTextoChange,
  resultados,
  buscando,
  aviso,
  podeAbrir,
  selecionada,
  onSelecionar,
  onEnter,
  desabilitado,
}: BuscaMusicaProps) {
  const [aberto, setAberto] = useState(false);
  const [destaque, setDestaque] = useState(-1);
  const listaRef = useRef<HTMLUListElement>(null);
  const idLista = useId();

  const mostrarLista = aberto && podeAbrir && !selecionada;
  const itensVisiveis = buscando ? [] : resultados;

  // Mantém o item destacado visível quando a lista rola
  useEffect(() => {
    if (destaque < 0) return;
    const elemento = listaRef.current?.children[destaque];
    elemento?.scrollIntoView({ block: "nearest" });
  }, [destaque]);

  function selecionar(item: ResultadoBusca) {
    setAberto(false);
    setDestaque(-1);
    onSelecionar(item);
  }

  function aoTeclar(e: KeyboardEvent<HTMLInputElement>) {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setAberto(true);
        setDestaque((d) => Math.min(d + 1, itensVisiveis.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setDestaque((d) => Math.min(Math.max(d - 1, 0), itensVisiveis.length - 1));
        break;
      case "Enter":
        e.preventDefault();
        if (mostrarLista && destaque >= 0 && itensVisiveis[destaque]) {
          selecionar(itensVisiveis[destaque]);
        } else {
          onEnter();
        }
        break;
      case "Escape":
        setAberto(false);
        setDestaque(-1);
        break;
    }
  }

  let mensagem: string | null = null;
  if (buscando) mensagem = "Buscando...";
  else if (aviso) mensagem = aviso;
  else if (resultados.length === 0) mensagem = "Nenhuma música encontrada";

  return (
    <div className="relative flex-1">
      {mostrarLista && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          // ~9 itens de 36px antes de aparecer a barra de rolagem
          className="absolute bottom-full left-0 right-0 z-10 mb-2 max-h-[20.5rem] overflow-y-auto rounded-lg border border-neutral-700 bg-neutral-900 py-1 shadow-xl"
        >
          {mensagem ? (
            <li className="px-4 py-2 text-sm text-neutral-500">{mensagem}</li>
          ) : (
            itensVisiveis.map((item, i) => (
              <li
                key={`${item.titulo}|${item.artista}`}
                id={`${idLista}-${i}`}
                role="option"
                aria-selected={i === destaque}
                // mousedown + preventDefault: o input não perde o foco antes do clique
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setDestaque(i)}
                onClick={() => selecionar(item)}
                className={`cursor-pointer truncate px-4 py-2 text-sm ${
                  i === destaque ? "bg-neutral-700" : ""
                }`}
              >
                <span className="font-medium text-neutral-100">{item.titulo}</span>
                <span className="text-neutral-400"> – {item.artista}</span>
              </li>
            ))
          )}
        </ul>
      )}

      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
      >
        <path
          fillRule="evenodd"
          d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.45 4.39l3.33 3.33a.75.75 0 1 1-1.06 1.06l-3.33-3.33A7 7 0 0 1 2 9Z"
          clipRule="evenodd"
        />
      </svg>
      <input
        type="text"
        role="combobox"
        aria-label="Buscar música"
        aria-autocomplete="list"
        aria-expanded={mostrarLista}
        aria-controls={idLista}
        aria-activedescendant={mostrarLista && destaque >= 0 ? `${idLista}-${destaque}` : undefined}
        value={texto}
        onChange={(e) => {
          onTextoChange(e.target.value);
          setAberto(true);
          setDestaque(-1);
        }}
        onKeyDown={aoTeclar}
        onFocus={() => setAberto(true)}
        onBlur={() => setAberto(false)}
        disabled={desabilitado}
        placeholder="Busque pelo título ou artista"
        autoComplete="off"
        className="w-full rounded-lg border border-neutral-700 bg-neutral-900 py-2 pl-10 pr-4 outline-none focus:border-emerald-500 disabled:opacity-50"
      />
    </div>
  );
}
