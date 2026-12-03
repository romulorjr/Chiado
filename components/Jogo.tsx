"use client";

import { useEffect, useState, type FormEvent } from "react";
import BuscaMusica from "./BuscaMusica";
import Player from "./Player";
import Resumo from "./Resumo";
import { rotuloMusica } from "@/lib/busca";
import {
  PONTOS_POR_ETAPA,
  TOTAL_ETAPAS,
  TRECHOS_SEGUNDOS,
  desistir,
  estadoInicial,
  formatarSegundos,
  etapaAtual,
  registrarTentativa,
  segundosLiberados,
} from "@/lib/jogo";
import type {
  EstadoJogo,
  ItemCatalogo,
  MusicaDoDia,
  PedidoChute,
  RespostaChute,
} from "@/lib/tipos";

// v2: estados salvos com a mecânica antiga são ignorados
const PREFIXO_STORAGE = "songless-br:v2:";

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

async function buscarJson<T>(url: string, mensagemErro: string): Promise<T> {
  const r = await fetch(url);
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((json as { erro?: string }).erro ?? mensagemErro);
  return json as T;
}

async function postChutar(corpo: PedidoChute): Promise<RespostaChute> {
  const r = await fetch("/api/chutar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const json = (await r.json().catch(() => ({}))) as RespostaChute & { erro?: string };
  if (r.status === 429) throw new Error("Muitas tentativas seguidas. Espere um minuto.");
  if (!r.ok) throw new Error(json.erro ?? "Erro ao falar com o servidor.");
  return json;
}

type Carregamento =
  | { fase: "carregando" }
  | { fase: "erro"; mensagem: string }
  | {
      fase: "pronto";
      musica: MusicaDoDia;
      catalogo: ItemCatalogo[];
      estado: EstadoJogo;
    };

export default function Jogo() {
  const [carga, setCarga] = useState<Carregamento>({ fase: "carregando" });
  const [selecionada, setSelecionada] = useState<ItemCatalogo | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  function atualizar(novo: EstadoJogo) {
    salvarEstado(novo);
    setCarga((c) => (c.fase === "pronto" ? { ...c, estado: novo } : c));
  }

  /** Pede a música ao servidor quando o jogo acabou sem acerto */
  async function revelar(base: EstadoJogo) {
    setEnviando(true);
    try {
      const resposta = await postChutar({ desistir: true, data: base.data });
      if (resposta.revelar) atualizar({ ...base, revelacao: resposta.revelar });
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    Promise.all([
      buscarJson<MusicaDoDia>("/api/musica-do-dia", "Erro ao carregar a música."),
      buscarJson<ItemCatalogo[]>("/api/catalogo", "Erro ao carregar o catálogo."),
    ])
      .then(([musica, catalogo]) => {
        if (cancelado) return;
        setCarga({ fase: "pronto", musica, catalogo, estado: carregarEstado(musica.data) });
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

  const { musica, catalogo, estado } = carga;

  function rotuloDoId(id: string): string {
    const item = catalogo.find((m) => m.id === id);
    return item ? rotuloMusica(item) : id;
  }

  async function chutar() {
    if (enviando) return;
    if (!selecionada) {
      setAviso("Selecione uma música da lista");
      return;
    }
    const palpiteId = selecionada.id;

    setAviso(null);
    setEnviando(true);
    let resposta: RespostaChute;
    try {
      resposta = await postChutar({ palpiteId, data: estado.data });
    } catch (erro) {
      // Falha de rede ou rate limit não gasta tentativa
      setAviso((erro as Error).message);
      setEnviando(false);
      return;
    }
    setEnviando(false);
    setSelecionada(null);

    if (resposta.correto) {
      atualizar({
        ...registrarTentativa(estado, { tipo: "acerto", texto: palpiteId }),
        revelacao: resposta.revelar,
      });
      return;
    }
    const novo = registrarTentativa(estado, { tipo: "erro", texto: palpiteId });
    atualizar(novo);
    if (novo.status === "perdeu") await revelar(novo);
  }

  function aoEnviarFormulario(e: FormEvent) {
    e.preventDefault();
    void chutar();
  }

  async function pular() {
    setAviso(null);
    const novo = registrarTentativa(estado, { tipo: "pulo", texto: "" });
    atualizar(novo);
    if (novo.status === "perdeu") await revelar(novo);
  }

  async function botaoDesistir() {
    setAviso(null);
    const novo = desistir(estado);
    atualizar(novo);
    await revelar(novo);
  }

  const etapa = etapaAtual(estado.tentativas);
  const ultimaEtapa = etapa === TOTAL_ETAPAS - 1;

  return (
    <div className="flex w-full flex-col items-center gap-8">
      <p className="text-sm text-neutral-500">Desafio #{musica.numeroDia}</p>

      {estado.status === "jogando" ? (
        <>
          <Player audioUrl={musica.audioUrl} segundosLiberados={segundosLiberados(estado)} />

          <p className="text-sm text-neutral-400">
            Tentativa {etapa + 1} de {TOTAL_ETAPAS} · vale{" "}
            <span className="font-semibold text-emerald-400">
              {PONTOS_POR_ETAPA[etapa]} pts
            </span>
          </p>

          <form onSubmit={aoEnviarFormulario} className="flex w-full gap-2">
            <BuscaMusica
              // Remonta a cada tentativa para limpar o texto do input
              key={estado.tentativas.length}
              catalogo={catalogo}
              selecionada={selecionada}
              onSelecionar={(item) => {
                setSelecionada(item);
                setAviso(null);
              }}
              onEnter={() => void chutar()}
              desabilitado={enviando}
            />
            <button
              type="submit"
              disabled={!selecionada || enviando}
              className="rounded-lg bg-emerald-500 px-4 py-2 font-medium text-neutral-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Chutar
            </button>
          </form>

          <div className="flex gap-6 text-sm text-neutral-400">
            {!ultimaEtapa && (
              <button
                type="button"
                onClick={pular}
                disabled={enviando}
                className="underline-offset-4 hover:text-neutral-200 hover:underline disabled:opacity-50"
              >
                Pular (+{formatarSegundos(TRECHOS_SEGUNDOS[etapa + 1] - TRECHOS_SEGUNDOS[etapa])})
              </button>
            )}
            <button
              type="button"
              onClick={botaoDesistir}
              disabled={enviando}
              className="underline-offset-4 hover:text-neutral-200 hover:underline disabled:opacity-50"
            >
              Desistir
            </button>
          </div>
        </>
      ) : (
        <Resumo
          estado={estado}
          revelacao={estado.revelacao}
          revelando={enviando}
          onTentarRevelar={() => revelar(estado)}
        />
      )}

      {aviso && <p className="text-sm text-rose-400">{aviso}</p>}

      {estado.tentativas.length > 0 && (
        <ol className="w-full space-y-2">
          {estado.tentativas.map((t, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-lg border border-neutral-800 px-4 py-2 text-sm"
            >
              <span>{t.tipo === "acerto" ? "✅" : t.tipo === "erro" ? "❌" : "⏭️"}</span>
              <span className={t.tipo === "pulo" ? "text-neutral-500" : ""}>
                {t.tipo === "pulo" ? "Pulou" : rotuloDoId(t.texto)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
