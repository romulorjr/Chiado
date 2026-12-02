"use client";

import { useEffect, useRef, useState } from "react";
import { TRECHOS_SEGUNDOS, formatarSegundos } from "@/lib/jogo";

const DURACAO_MAXIMA = TRECHOS_SEGUNDOS[TRECHOS_SEGUNDOS.length - 1];

interface PlayerProps {
  audioUrl: string;
  /** Segundos que o jogador pode ouvir agora */
  segundosLiberados: number;
}

type Fase = "parado" | "carregando" | "tocando";

/**
 * Toca sempre os primeiros N segundos do preview.
 *
 * O limite é medido em tempo de mídia (audio.currentTime), não em tempo de
 * relógio: enquanto o áudio carrega ou trava, currentTime não anda, então
 * nenhum pedaço do trecho é "gasto" em silêncio. Isso substitui um setTimeout
 * disparado após canplay, que contaria relógio e erraria se o áudio travasse.
 */
export default function Player({ audioUrl, segundosLiberados }: PlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const frameRef = useRef<number | null>(null);
  // Cada clique em Play abre uma sessão; promessas de sessões antigas são ignoradas
  const sessaoRef = useRef(0);
  const [fase, setFase] = useState<Fase>("parado");
  const [posicao, setPosicao] = useState(0);

  function parar() {
    sessaoRef.current++;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    setFase("parado");
    setPosicao(0);
  }

  // Para a reprodução se o trecho mudar ou o componente sair da tela
  useEffect(() => {
    const audio = audioRef.current;
    const frames = frameRef;
    const sessao = sessaoRef;
    return () => {
      sessao.current++;
      audio?.pause();
      if (frames.current !== null) cancelAnimationFrame(frames.current);
      frames.current = null;
      setFase("parado");
      setPosicao(0);
    };
  }, [segundosLiberados, audioUrl]);

  async function tocar() {
    const audio = audioRef.current;
    if (!audio) return;
    if (fase !== "parado") {
      parar();
      return;
    }

    const sessao = ++sessaoRef.current;
    setFase("carregando");
    audio.currentTime = 0;
    try {
      // play() é chamado direto no clique (exigência do Safari/iOS) e só
      // resolve quando a reprodução começa de verdade, após carregar dados
      await audio.play();
    } catch (erro) {
      if (sessao === sessaoRef.current) {
        console.error("Não foi possível tocar o áudio:", erro);
        setFase("parado");
      }
      return;
    }
    if (sessao !== sessaoRef.current) {
      // O jogador clicou em parar enquanto carregava
      audio.pause();
      audio.currentTime = 0;
      return;
    }
    setFase("tocando");

    // requestAnimationFrame dá mais precisão que o evento timeupdate (~250ms)
    const acompanhar = () => {
      if (sessao !== sessaoRef.current) return;
      const atual = audio.currentTime;
      if (atual >= segundosLiberados || audio.ended) {
        parar();
        return;
      }
      setPosicao(atual);
      frameRef.current = requestAnimationFrame(acompanhar);
    };
    frameRef.current = requestAnimationFrame(acompanhar);
  }

  return (
    <div className="w-full space-y-4">
      <audio ref={audioRef} src={audioUrl} preload="auto" />

      {/* Barra dividida nos trechos da escada */}
      <div className="relative h-3 w-full overflow-hidden rounded-full bg-neutral-800">
        <div
          className="absolute inset-y-0 left-0 bg-emerald-900"
          style={{ width: `${(segundosLiberados / DURACAO_MAXIMA) * 100}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 bg-emerald-400"
          style={{ width: `${(posicao / DURACAO_MAXIMA) * 100}%` }}
        />
        {TRECHOS_SEGUNDOS.slice(0, -1).map((s) => (
          <div
            key={s}
            className="absolute inset-y-0 w-px bg-neutral-950"
            style={{ left: `${(s / DURACAO_MAXIMA) * 100}%` }}
          />
        ))}
      </div>

      <div className="flex items-center justify-between text-sm text-neutral-400">
        <span>{formatarSegundos(posicao, 1)}</span>
        <button
          type="button"
          onClick={tocar}
          aria-label={fase === "parado" ? "Tocar trecho" : "Parar"}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-2xl text-neutral-950 transition hover:bg-emerald-400"
        >
          {fase === "carregando" ? (
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-950 border-t-transparent" />
          ) : fase === "tocando" ? (
            "■"
          ) : (
            "▶"
          )}
        </button>
        <span>{formatarSegundos(segundosLiberados)}</span>
      </div>
    </div>
  );
}
