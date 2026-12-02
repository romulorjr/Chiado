"use client";

import { useEffect, useState, type FormEvent } from "react";
import Player from "./Player";
import Resumo from "./Resumo";
import {
  PONTOS_POR_ETAPA,
  TOTAL_ETAPAS,
  TRECHOS_SEGUNDOS,
  estadoInicial,
  etapaAtual,
  palpiteCorreto,
  registrarTentativa,
  segundosLiberados,
} from "@/lib/jogo";
import type { EstadoJogo, MusicaDoDia } from "@/lib/tipos";

const PREFIXO_STORAGE = "songless-br:";

function carregarEstado(data: string): EstadoJogo {
  try {
    const salvo = localStorage.getItem(PREFIXO_STORAGE + data);
    if (salvo) {
      const estado = JSON.parse(salvo) as EstadoJogo;
      if (estado.data === data && Array.isArray(estado.tentativas)) return estado;
    }
  } catch {
    // localStorage indisponível ou JSON inválido: começa do zero
  }
  return estadoInicial(data);
}

function salvarEstado(estado: EstadoJogo) {
  try {
    localStorage.setItem(PREFIXO_STORAGE + estado.data, JSON.stringify(estado));
  } catch {
    // Sem persistência (ex.: navegação privada); o jogo segue funcionando
  }
}

type Carregamento =
  | { fase: "carregando" }
  | { fase: "erro"; mensagem: string }
  | { fase: "pronto"; musica: MusicaDoDia; estado: EstadoJogo };

export default function Jogo() {
  const [carga, setCarga] = useState<Carregamento>({ fase: "carregando" });
  const [palpite, setPalpite] = useState("");

  useEffect(() => {
    let cancelado = false;
    fetch("/api/musica-do-dia")
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.erro ?? "Erro ao carregar a música.");
        return json as MusicaDoDia;
      })
      .then((musica) => {
        if (cancelado) return;
        setCarga({ fase: "pronto", musica, estado: carregarEstado(musica.data) });
      })
      .catch((erro: Error) => {
        if (!cancelado) setCarga({ fase: "erro", mensagem: erro.message });
      });
    return () => {
      cancelado = true;
    };
  }, []);

  if (carga.fase === "carregando") {
    return <p className="text-neutral-400">Carregando a música de hoje…</p>;
  }
  if (carga.fase === "erro") {
    return <p className="text-rose-400">{carga.mensagem}</p>;
  }

  const { musica, estado } = carga;

  function atualizar(novo: EstadoJogo) {
    salvarEstado(novo);
    setCarga({ fase: "pronto", musica, estado: novo });
  }

  function enviarPalpite(e: FormEvent) {
    e.preventDefault();
    const texto = palpite.trim();
    if (!texto) return;
    const tipo = palpiteCorreto(texto, musica) ? "acerto" : "erro";
    atualizar(registrarTentativa(estado, { tipo, texto }));
    setPalpite("");
  }

  function pular() {
    atualizar(registrarTentativa(estado, { tipo: "pulo", texto: "" }));
  }

  const etapa = etapaAtual(estado.tentativas);
  const ultimaEtapa = etapa === TOTAL_ETAPAS - 1;

  return (
    <div className="flex w-full flex-col items-center gap-8">
      <p className="text-sm text-neutral-500">Desafio #{musica.numeroDia}</p>

      {estado.status === "jogando" ? (
        <>
          <Player
            previewUrl={musica.previewUrl}
            segundosLiberados={segundosLiberados(estado)}
          />

          <p className="text-sm text-neutral-400">
            Tentativa {etapa + 1} de {TOTAL_ETAPAS} · vale{" "}
            <span className="font-semibold text-emerald-400">
              {PONTOS_POR_ETAPA[etapa]} pts
            </span>
          </p>

          <form onSubmit={enviarPalpite} className="flex w-full gap-2">
            <input
              type="text"
              value={palpite}
              onChange={(e) => setPalpite(e.target.value)}
              placeholder="Título ou artista"
              autoComplete="off"
              className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-4 py-2 outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-neutral-950 hover:bg-emerald-400"
            >
              Chutar
            </button>
          </form>

          <button
            type="button"
            onClick={pular}
            className="text-sm text-neutral-400 underline-offset-4 hover:text-neutral-200 hover:underline"
          >
            {ultimaEtapa
              ? "Desistir"
              : `Pular (+${TRECHOS_SEGUNDOS[etapa + 1] - TRECHOS_SEGUNDOS[etapa]}s)`}
          </button>
        </>
      ) : (
        <Resumo musica={musica} estado={estado} />
      )}

      {estado.tentativas.length > 0 && (
        <ol className="w-full space-y-2">
          {estado.tentativas.map((t, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-lg border border-neutral-800 px-4 py-2 text-sm"
            >
              <span>{t.tipo === "acerto" ? "✅" : t.tipo === "erro" ? "❌" : "⏭️"}</span>
              <span className={t.tipo === "pulo" ? "text-neutral-500" : ""}>
                {t.tipo === "pulo" ? "Pulou" : t.texto}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
