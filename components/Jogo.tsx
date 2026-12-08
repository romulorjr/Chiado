"use client";

import { useEffect, useState, type FormEvent } from "react";
import BuscaMusica, { rotuloMusica } from "./BuscaMusica";
import Player from "./Player";
import Resumo from "./Resumo";
import {
  MINIMO_CARACTERES_BUSCA,
  PONTOS_POR_ETAPA,
  TOTAL_ETAPAS,
  TRECHOS_SEGUNDOS,
  desistir,
  estadoInicial,
  formatarSegundos,
  etapaAtual,
  normalizar,
  registrarTentativa,
  segundosLiberados,
} from "@/lib/jogo";
import type {
  EstadoJogo,
  MusicaDoDia,
  PedidoChute,
  RespostaBusca,
  RespostaChute,
  ResultadoBusca,
} from "@/lib/tipos";

const DEBOUNCE_BUSCA_MS = 300;

function buscaValida(texto: string): boolean {
  return normalizar(texto).length >= MINIMO_CARACTERES_BUSCA;
}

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
  | { fase: "pronto"; musica: MusicaDoDia; estado: EstadoJogo };

export default function Jogo() {
  const [carga, setCarga] = useState<Carregamento>({ fase: "carregando" });
  const [texto, setTexto] = useState("");
  const [selecionada, setSelecionada] = useState<ResultadoBusca | null>(null);
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [avisoBusca, setAvisoBusca] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Busca na iTunes 300ms depois da última tecla; respostas antigas são canceladas
  useEffect(() => {
    if (selecionada || !buscaValida(texto)) return;
    const controle = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/busca?termo=${encodeURIComponent(texto.trim())}`, {
          signal: controle.signal,
        });
        const json = (await r.json().catch(() => ({ resultados: [] }))) as RespostaBusca;
        if (controle.signal.aborted) return;
        setResultados(r.ok ? json.resultados : []);
        setAvisoBusca(
          r.status === 429 ? "Muitas buscas seguidas. Espere um pouco." : null,
        );
      } catch {
        if (controle.signal.aborted) return;
        setResultados([]);
        setAvisoBusca("Busca indisponível no momento.");
      }
      setBuscando(false);
    }, DEBOUNCE_BUSCA_MS);
    return () => {
      clearTimeout(timer);
      controle.abort();
    };
  }, [texto, selecionada]);

  function aoDigitar(valor: string) {
    setTexto(valor);
    setSelecionada(null);
    setAviso(null);
    setAvisoBusca(null);
    if (buscaValida(valor)) {
      setBuscando(true);
    } else {
      setBuscando(false);
      setResultados([]);
    }
  }

  function limparBusca() {
    setTexto("");
    setSelecionada(null);
    setResultados([]);
    setBuscando(false);
    setAvisoBusca(null);
  }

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
    buscarJson<MusicaDoDia>("/api/musica-do-dia", "Erro ao carregar a música.")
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

  async function chutar() {
    if (enviando) return;
    const digitado = texto.trim();
    if (!selecionada && !digitado) {
      setAviso("Selecione ou digite uma música");
      return;
    }
    // Item do dropdown: manda título e artista dele. Texto livre: só o título.
    const pedido: PedidoChute = selecionada
      ? { palpiteTitulo: selecionada.titulo, palpiteArtista: selecionada.artista }
      : { palpiteTitulo: digitado, palpiteArtista: "" };
    const rotulo = selecionada ? rotuloMusica(selecionada) : digitado;

    setAviso(null);
    setEnviando(true);
    let resposta: RespostaChute;
    try {
      resposta = await postChutar({ ...pedido, data: estado.data });
    } catch (erro) {
      // Falha de rede ou rate limit não gasta tentativa
      setAviso((erro as Error).message);
      setEnviando(false);
      return;
    }
    setEnviando(false);
    limparBusca();

    if (resposta.correto) {
      atualizar({
        ...registrarTentativa(estado, { tipo: "acerto", texto: rotulo }),
        revelacao: resposta.revelar,
      });
      return;
    }
    const novo = registrarTentativa(estado, { tipo: "erro", texto: rotulo });
    atualizar(novo);
    if (novo.status === "perdeu") await revelar(novo);
  }

  function aoEnviarFormulario(e: FormEvent) {
    e.preventDefault();
    void chutar();
  }

  async function pular() {
    setAviso(null);
    limparBusca();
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
              texto={texto}
              onTextoChange={aoDigitar}
              resultados={resultados}
              buscando={buscando}
              aviso={avisoBusca}
              podeAbrir={buscaValida(texto)}
              selecionada={selecionada}
              onSelecionar={(item) => {
                setSelecionada(item);
                setTexto(rotuloMusica(item));
                setAviso(null);
              }}
              onEnter={() => void chutar()}
              desabilitado={enviando}
            />
            <button
              type="submit"
              // Habilitado com input vazio para mostrar o aviso em vez de não fazer nada
              disabled={enviando}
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
                {t.tipo === "pulo" ? "Pulou" : t.texto}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
