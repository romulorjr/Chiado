import musicasJson from "@/data/musicas.json";
import { numeroDoDia } from "@/lib/jogo";
import type { MusicaCadastrada } from "@/lib/tipos";
import { hmac } from "./segredo";

export const musicas = musicasJson as MusicaCadastrada[];

const porId = new Map(musicas.map((m) => [m.id, m]));

export function buscarPorId(id: string): MusicaCadastrada | undefined {
  return porId.get(id);
}

const ordensPorCiclo = new Map<number, number[]>();

/**
 * Ordem das músicas num ciclo de N dias (N = tamanho do catálogo).
 * Fisher-Yates com números tirados de HMAC(AUDIO_SECRET), então cada música
 * aparece uma vez por ciclo e a ordem não dá para prever sem o segredo.
 */
function ordemDoCiclo(ciclo: number): number[] {
  const guardada = ordensPorCiclo.get(ciclo);
  if (guardada) return guardada;

  const ordem = musicas.map((_, i) => i);
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = hmac("ordem", `${ciclo}:${i}`).readUInt32BE(0) % (i + 1);
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  ordensPorCiclo.set(ciclo, ordem);
  return ordem;
}

/** Música do desafio de uma data YYYY-MM-DD */
export function musicaDoDia(data: string): MusicaCadastrada {
  const n = musicas.length;
  const dia = numeroDoDia(data) - 1;
  const ciclo = Math.floor(dia / n);
  const posicao = ((dia % n) + n) % n;
  return musicas[ordemDoCiclo(ciclo)[posicao]];
}
