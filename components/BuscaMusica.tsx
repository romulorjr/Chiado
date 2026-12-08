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
    <div className="flex w-full flex-col gap-1">
      {mostrarLista && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          // Baixa e no fluxo da página, para não cobrir o botão de play
          className="mb-2 max-h-40 overflow-y-auto rounded-xl border-[3px] border-tinta bg-marfim text-tinta"
        >
          {mensagem ? (
            <li className="px-3.5 py-2">{mensagem}</li>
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
                className={`cursor-pointer px-3.5 py-1.5 leading-snug ${i === destaque ? "bg-luz" : ""}`}
              >
                <b className="block">{item.titulo}</b>
                <span className="block">{item.artista}</span>
              </li>
            ))
          )}
        </ul>
      )}

      <span aria-hidden="true">Qual é a música?</span>
      <input
        type="text"
        role="combobox"
        aria-label="Qual é a música?"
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
        placeholder="Título ou artista"
        autoComplete="off"
        className="h-12 w-full rounded-xl border-[3px] border-tinta bg-marfim px-3.5 text-xl text-tinta disabled:opacity-60"
      />
    </div>
  );
}
