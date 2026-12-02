import type { EstadoJogo, MusicaCadastrada, Tentativa } from "./tipos";

/** Duração (em segundos) do trecho liberado em cada etapa */
export const TRECHOS_SEGUNDOS = [1, 3, 6, 12] as const;

/** Pontos ganhos ao acertar em cada etapa (mesmo índice de TRECHOS_SEGUNDOS) */
export const PONTOS_POR_ETAPA = [100, 70, 40, 20] as const;

export const TOTAL_ETAPAS = TRECHOS_SEGUNDOS.length;

/** Primeiro dia do jogo (desafio #1), em UTC */
const INICIO_JOGO_UTC = Date.UTC(2026, 11, 1);
const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Data UTC atual no formato YYYY-MM-DD */
export function dataUTC(agora: Date = new Date()): string {
  return agora.toISOString().slice(0, 10);
}

/** Número do desafio para uma data YYYY-MM-DD (1 no primeiro dia do jogo) */
export function numeroDoDia(data: string): number {
  const ms = Date.parse(`${data}T00:00:00Z`);
  return Math.floor((ms - INICIO_JOGO_UTC) / MS_POR_DIA) + 1;
}

/**
 * Escolhe a música do dia. Depende só da data UTC, então todos os
 * jogadores recebem a mesma música no mesmo dia.
 */
export function musicaDoDia<T extends MusicaCadastrada>(
  musicas: readonly T[],
  data: string,
): T {
  if (musicas.length === 0) throw new Error("Lista de músicas vazia");
  const n = numeroDoDia(data) - 1;
  const indice = ((n % musicas.length) + musicas.length) % musicas.length;
  return musicas[indice];
}

/** Minúsculas, sem acentos, sem pontuação e com espaços simples */
export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Aceita o título, o artista ou qualquer alias (ignorando acentos e caixa) */
export function palpiteCorreto(
  palpite: string,
  musica: { titulo: string; artista: string; aliases: string[] },
): boolean {
  const p = normalizar(palpite);
  if (!p) return false;
  const aceitos = [musica.titulo, musica.artista, ...musica.aliases].map(normalizar);
  return aceitos.includes(p);
}

/** Etapa atual (0 a TOTAL_ETAPAS - 1): cada erro ou pulo avança uma etapa */
export function etapaAtual(tentativas: Tentativa[]): number {
  const falhas = tentativas.filter((t) => t.tipo !== "acerto").length;
  return Math.min(falhas, TOTAL_ETAPAS - 1);
}

/** Segundos liberados no estado atual (tudo liberado quando o jogo acaba) */
export function segundosLiberados(estado: EstadoJogo): number {
  if (estado.status !== "jogando") return TRECHOS_SEGUNDOS[TOTAL_ETAPAS - 1];
  return TRECHOS_SEGUNDOS[etapaAtual(estado.tentativas)];
}

export function pontuacao(estado: EstadoJogo): number {
  if (estado.status !== "venceu") return 0;
  return PONTOS_POR_ETAPA[etapaAtual(estado.tentativas)];
}

export function estadoInicial(data: string): EstadoJogo {
  return { data, tentativas: [], status: "jogando" };
}

/** Registra um palpite ou pulo e devolve o novo estado */
export function registrarTentativa(
  estado: EstadoJogo,
  tentativa: Tentativa,
): EstadoJogo {
  if (estado.status !== "jogando") return estado;
  const tentativas = [...estado.tentativas, tentativa];
  let status: EstadoJogo["status"] = "jogando";
  if (tentativa.tipo === "acerto") status = "venceu";
  else if (tentativas.length >= TOTAL_ETAPAS) status = "perdeu";
  return { ...estado, tentativas, status };
}
