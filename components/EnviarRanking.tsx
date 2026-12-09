"use client";

import { useState, type FormEvent } from "react";
import { EVENTO_RANKING_ATUALIZADO } from "./Ranking";
import { SLUG_CATEGORIA, type Categoria } from "@/lib/tipos";

const TAMANHO_MAXIMO_NOME = 20;

function chaveEnviado(categoria: Categoria, data: string) {
  return `songless-br:ranking:${SLUG_CATEGORIA[categoria]}:${data}`;
}

function nomeJaEnviado(categoria: Categoria, data: string): string | null {
  try {
    return localStorage.getItem(chaveEnviado(categoria, data));
  } catch {
    return null;
  }
}

interface EnviarRankingProps {
  categoria: Categoria;
  data: string;
  pontos: number;
}

/** Formulário de apelido no fim do jogo; some depois que o jogador entrou no ranking */
export default function EnviarRanking({ categoria, data, pontos }: EnviarRankingProps) {
  const [enviado, setEnviado] = useState<string | null>(() => nomeJaEnviado(categoria, data));
  const [nome, setNome] = useState(enviado ?? "");
  const [isca, setIsca] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function marcarEnviado(apelido: string) {
    try {
      localStorage.setItem(chaveEnviado(categoria, data), apelido);
    } catch {
      // Sem localStorage, só não lembra depois de recarregar
    }
    setEnviado(apelido);
    window.dispatchEvent(new Event(EVENTO_RANKING_ATUALIZADO));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const apelido = nome.trim();
    if (!apelido || enviando || enviado) return;
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/ranking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: apelido, pontos, categoria, data, site: isca }),
      });
      const json = (await r.json().catch(() => ({}))) as { erro?: string };
      // 409: este aparelho/rede já enviou hoje nesta categoria
      if (r.ok || r.status === 409) marcarEnviado(apelido);
      else setErro(json.erro ?? "Não deu para salvar agora. Tente de novo.");
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex w-full flex-col gap-2 text-left">
      <label htmlFor="apelido-ranking" className="font-semibold">
        Digite seu apelido para entrar no ranking
      </label>
      <input
        id="apelido-ranking"
        type="text"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        maxLength={TAMANHO_MAXIMO_NOME}
        disabled={enviado !== null || enviando}
        autoComplete="nickname"
        className="h-12 rounded-xl border-2 border-marfim bg-marfim px-3 text-tinta disabled:opacity-70"
      />
      {/* Campo-isca: invisível para pessoas, preenchido por robôs */}
      <input
        type="text"
        name="site"
        value={isca}
        onChange={(e) => setIsca(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-px w-px opacity-0"
      />
      <button
        type="submit"
        disabled={enviado !== null || enviando || !nome.trim()}
        className="h-12 rounded-xl border-2 border-marfim bg-agulha text-xl font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {enviado !== null ? "Salvo!" : enviando ? "Salvando…" : "Salvar no Ranking"}
      </button>
      {erro && <p className="font-bold">{erro}</p>}
    </form>
  );
}
