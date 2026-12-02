"use client";

import { useEffect, useRef, useState } from "react";
import { TRECHOS_SEGUNDOS } from "@/lib/jogo";

const DURACAO_MAXIMA = TRECHOS_SEGUNDOS[TRECHOS_SEGUNDOS.length - 1];

interface PlayerProps {
  previewUrl: string;
  /** Segundos que o jogador pode ouvir agora */
  segundosLiberados: number;
}

/** Toca o início do preview e pausa ao atingir o limite liberado */
export default function Player({ previewUrl, segundosLiberados }: PlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const frameRef = useRef<number | null>(null);
  const [tocando, setTocando] = useState(false);
  const [posicao, setPosicao] = useState(0);

  function parar() {
    const audio = audioRef.current;
    if (audio) audio.pause();
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    setTocando(false);
    setPosicao(0);
  }

  // Para a reprodução se o trecho mudar ou o componente sair da tela
  useEffect(() => {
    const audio = audioRef.current;
    const frames = frameRef;
    return () => {
      audio?.pause();
      if (frames.current !== null) cancelAnimationFrame(frames.current);
      frames.current = null;
      setTocando(false);
      setPosicao(0);
    };
  }, [segundosLiberados, previewUrl]);

  async function tocar() {
    const audio = audioRef.current;
    if (!audio) return;
    if (tocando) {
      parar();
      return;
    }

    audio.currentTime = 0;
    try {
      await audio.play();
    } catch (erro) {
      console.error("Não foi possível tocar o áudio:", erro);
      return;
    }
    setTocando(true);

    // requestAnimationFrame dá mais precisão que o evento timeupdate (~250ms)
    const acompanhar = () => {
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
      <audio ref={audioRef} src={previewUrl} preload="auto" />

      {/* Barra dividida nos trechos 1s, 3s, 6s e 12s */}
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
        <span>{posicao.toFixed(1)}s</span>
        <button
          type="button"
          onClick={tocar}
          aria-label={tocando ? "Parar" : "Tocar trecho"}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-2xl text-neutral-950 transition hover:bg-emerald-400"
        >
          {tocando ? "■" : "▶"}
        </button>
        <span>{segundosLiberados}s</span>
      </div>
    </div>
  );
}
