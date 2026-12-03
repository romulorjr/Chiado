import { timingSafeEqual } from "node:crypto";
import { datasAceitas } from "./datas";
import { hmac } from "./segredo";

const TAMANHO_TOKEN = 22;

/** Token opaco do áudio de uma data: HMAC-SHA256 em base64url, 22 caracteres */
export function tokenAudio(data: string): string {
  return hmac("audio", data).toString("base64url").slice(0, TAMANHO_TOKEN);
}

/** Devolve a data a que o token pertence, se ainda estiver na janela aceita */
export function dataDoToken(token: string, agora: Date = new Date()): string | null {
  const recebido = Buffer.from(token);
  if (recebido.length !== TAMANHO_TOKEN) return null;

  let encontrada: string | null = null;
  // Compara com todas as datas, sem sair cedo, para não vazar tempo
  for (const data of datasAceitas(agora)) {
    if (timingSafeEqual(recebido, Buffer.from(tokenAudio(data)))) encontrada = data;
  }
  return encontrada;
}
