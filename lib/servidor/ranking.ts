import { randomUUID } from "node:crypto";
import { Redis } from "@upstash/redis";
import type { Categoria, ItemRanking } from "@/lib/tipos";
import { hmac } from "./segredo";

/** O ranking de um dia fica guardado por uma semana e depois some sozinho */
const TTL_SEGUNDOS = 8 * 24 * 60 * 60;
const TAMANHO_TOP = 10;

let cliente: Redis | null | undefined;

/**
 * Cliente Upstash Redis (o antigo Vercel KV). Lê KV_REST_API_URL e
 * KV_REST_API_TOKEN, ou UPSTASH_REDIS_REST_URL/TOKEN. Devolve null sem as
 * variáveis, para as rotas responderem 503 em vez de quebrar.
 */
function redis(): Redis | null {
  if (cliente !== undefined) return cliente;
  const configurado =
    (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) &&
    (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN);
  cliente = configurado ? Redis.fromEnv() : null;
  return cliente;
}

export function rankingDisponivel(): boolean {
  return redis() !== null;
}

function chaveRanking(categoria: Categoria, data: string): string {
  return `ranking:${categoria}:${data}`;
}

/**
 * Score no Sorted Set: os pontos mais uma fração que diminui ao longo do dia.
 * Assim, no empate, quem enviou primeiro fica na frente. Os pontos voltam com
 * Math.floor.
 */
function score(pontos: number, agora: Date): number {
  const msDoDia = agora.getTime() % 86_400_000;
  return pontos + 0.999 * (1 - msDoDia / 86_400_000);
}

/** Membro único por envio: dois jogadores com o mesmo apelido não se sobrescrevem */
function membro(nome: string): string {
  return JSON.stringify({ n: nome, i: randomUUID().slice(0, 8) });
}

function nomeDoMembro(m: unknown): string {
  try {
    const obj = (typeof m === "string" ? JSON.parse(m) : m) as { n?: unknown };
    return typeof obj.n === "string" ? obj.n : "?";
  } catch {
    return "?";
  }
}

export type ResultadoEnvio = "salvo" | "repetido";

/**
 * Salva os pontos de um jogador. Cada IP envia uma vez por categoria e dia:
 * a trava é um SET NX com o HMAC do IP (o IP em si não é guardado).
 */
export async function salvarPontos(
  categoria: Categoria,
  data: string,
  nome: string,
  pontos: number,
  ip: string,
  agora: Date = new Date(),
): Promise<ResultadoEnvio> {
  const r = redis();
  if (!r) throw new Error("Ranking não configurado");

  const idIp = hmac("ranking-ip", ip).toString("base64url").slice(0, 16);
  const trava = await r.set(`ranking-ip:${categoria}:${data}:${idIp}`, 1, {
    nx: true,
    ex: TTL_SEGUNDOS,
  });
  if (trava === null) return "repetido";

  const chave = chaveRanking(categoria, data);
  await r.zadd(chave, { score: score(pontos, agora), member: membro(nome) });
  await r.expire(chave, TTL_SEGUNDOS);
  return "salvo";
}

/** Top 10 do dia, do maior para o menor */
export async function topDoDia(categoria: Categoria, data: string): Promise<ItemRanking[]> {
  const r = redis();
  if (!r) throw new Error("Ranking não configurado");

  // Com withScores, vem [membro, score, membro, score, ...]
  const bruto = await r.zrange<unknown[]>(chaveRanking(categoria, data), 0, TAMANHO_TOP - 1, {
    rev: true,
    withScores: true,
  });
  const itens: ItemRanking[] = [];
  for (let i = 0; i + 1 < bruto.length; i += 2) {
    itens.push({
      nome: nomeDoMembro(bruto[i]),
      pontos: Math.floor(Number(bruto[i + 1])),
      posicao: itens.length + 1,
    });
  }
  return itens;
}
