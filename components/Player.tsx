"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Dial from "./Dial";
import { etapaAtual, formatarSegundos } from "@/lib/jogo";
import type { Tentativa } from "@/lib/tipos";

interface PlayerProps {
  audioUrl: string;
  /** Segundos que o jogador pode ouvir agora */
  segundosLiberados: number;
  tentativas: Tentativa[];
  children?: ReactNode;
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
export default function Player({ audioUrl, segundosLiberados, tentativas, children }: PlayerProps) {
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
    <div className="flex w-full flex-col items-center gap-3">
      <audio ref={audioRef} src={audioUrl} preload="auto" />
      <Dial tentativas={tentativas} atual={etapaAtual(tentativas)} posicao={posicao} />
      {children}
      <button
        type="button"
        onClick={tocar}
        aria-label={fase === "parado" ? "Tocar trecho" : "Parar"}
        className="flex h-24 w-24 items-center justify-center rounded-full border-8 border-tinta bg-marfim text-tinta"
      >
        {fase === "carregando" ? (
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-tinta border-t-transparent" />
        ) : (
          <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={fase === "tocando" ? "M5 5h14v14H5z" : "M7 4l13 8-13 8z"} />
          </svg>
        )}
      </button>
      <b className="text-xl">{fase === "tocando" ? "Tocando" : "Ouvir"} {formatarSegundos(segundosLiberados)}</b>
    </div>
  );
}
