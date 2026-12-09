"use client";

import { useEffect, useState, type FormEvent } from "react";
import BuscaMusica, { rotuloMusica } from "./BuscaMusica";
import Player from "./Player";
import Dial from "./Dial";
import Resumo from "./Resumo";
import {
  MINIMO_CARACTERES_BUSCA,
  TOTAL_ETAPAS,
  TRECHOS_SEGUNDOS,
  desistir,
  formatarSegundos,
  etapaAtual,
  normalizar,
  registrarTentativa,
  segundosLiberados,
} from "@/lib/jogo";
import { carregarEstado, salvarEstado } from "@/lib/progresso";
import type {
  Categoria,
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

/** Erro de carregamento com o status HTTP, para tratar 404 como "Em breve" */
class ErroHttp extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

async function buscarJson<T>(url: string, mensagemErro: string): Promise<T> {
  const r = await fetch(url);
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new ErroHttp(r.status, (json as { erro?: string }).erro ?? mensagemErro);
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
  | { fase: "em-breve" }
  | { fase: "pronto"; musica: MusicaDoDia; estado: EstadoJogo };

interface JogoProps {
  categoria: Categoria;
}

/**
 * O jogo de uma categoria. O pai troca a `key` ao mudar de aba,
 * então cada aba começa com estado limpo e lê o próprio progresso salvo.
 */
export default function Jogo({ categoria }: JogoProps) {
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
    // Só é chamada depois do carregamento; a música (e o hash) não muda depois disso
    if (carga.fase !== "pronto") return;
    salvarEstado(novo, categoria, carga.musica.hashCatalogo);
    setCarga({ ...carga, estado: novo });
  }

  /** Pede a música ao servidor quando o jogo acabou sem acerto */
  async function revelar(base: EstadoJogo) {
    setEnviando(true);
    try {
      const resposta = await postChutar({ desistir: true, data: base.data, categoria });
      if (resposta.revelar) atualizar({ ...base, revelacao: resposta.revelar });
    } catch (e) {
      setAviso((e as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    const url = `/api/musica-do-dia?categoria=${encodeURIComponent(categoria)}`;
    buscarJson<MusicaDoDia>(url, "Erro ao carregar a música.")
      .then((musica) => {
        if (cancelado) return;
        setCarga({
          fase: "pronto",
          musica,
          estado: carregarEstado(musica.data, categoria, musica.hashCatalogo),
        });
      })
      .catch((erro: Error) => {
        if (cancelado) return;
        // 404 = categoria sem música disponível hoje
        if (erro instanceof ErroHttp && erro.status === 404) setCarga({ fase: "em-breve" });
        else setCarga({ fase: "erro", mensagem: erro.message });
      });
    return () => {
      cancelado = true;
    };
  }, [categoria]);

  if (carga.fase === "carregando") {
    return <p className="text-center">Carregando a música de hoje…</p>;
  }
  if (carga.fase === "em-breve") {
    return (
      <div className="text-center">
        <p className="text-lg font-semibold">Em breve</p>
        <p className="mt-1">
          Ainda não há músicas suficientes nesta categoria. Tente outra aba.
        </p>
      </div>
    );
  }
  if (carga.fase === "erro") {
    return <p className="text-center font-bold">{carga.mensagem}</p>;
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
      resposta = await postChutar({ ...pedido, data: estado.data, categoria });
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
    <div className="flex w-full flex-col items-center gap-3">
      <p className="text-center">Desafio #{musica.numeroDia}</p>

      {estado.status === "jogando" ? (
        <>
          <Player audioUrl={musica.audioUrl} segundosLiberados={segundosLiberados(estado)} tentativas={estado.tentativas}>
            <p className="text-center">Adivinhe a música de hoje em {categoria}.</p>
          </Player>

          <form onSubmit={aoEnviarFormulario} className="flex w-full flex-col gap-3">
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
              // Mantém o foco no campo: a lista não fecha (e o botão não se move) antes do clique
              onMouseDown={(e) => e.preventDefault()}
              className="h-12 rounded-xl border-2 border-marfim bg-agulha text-xl font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Chutar
            </button>
          </form>

          <div className="flex w-full flex-col items-center gap-3">
            {!ultimaEtapa && (
              <button
                type="button"
                onClick={pular}
                disabled={enviando}
                className="h-12 w-full rounded-xl border-2 border-marfim text-xl font-bold disabled:opacity-50"
              >
                Pular e ouvir até {formatarSegundos(TRECHOS_SEGUNDOS[etapa + 1])}
              </button>
            )}
            <button
              type="button"
              onClick={botaoDesistir}
              disabled={enviando}
              className="h-11 px-4 underline underline-offset-4 disabled:opacity-50"
            >
              Desistir
            </button>
          </div>
        </>
      ) : (
        <>
        <Dial tentativas={estado.tentativas} atual={estado.status === "venceu" ? etapa : -1} />
        <Resumo
          categoria={categoria}
          estado={estado}
          revelacao={estado.revelacao}
          revelando={enviando}
          onTentarRevelar={() => revelar(estado)}
        />
        </>
      )}

      {aviso && <p className="text-center font-bold">{aviso}</p>}

      {estado.tentativas.length > 0 && (
        <ol className="w-full space-y-2">
          {estado.tentativas.map((t, i) => (
            <li
              key={i}
              className="flex items-center gap-3 rounded-lg border-2 border-tinta bg-marfim px-4 py-2 text-tinta"
            >
              <span>{t.tipo === "acerto" ? "✓" : t.tipo === "erro" ? "✕" : "»"}</span>
              <span>
                {t.tipo === "pulo" ? "Pulou" : t.texto}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
