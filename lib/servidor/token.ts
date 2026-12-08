import { timingSafeEqual } from "node:crypto";
import { CATEGORIAS, type Categoria } from "@/lib/tipos";
import { datasAceitas } from "./datas";
import { hmac } from "./segredo";

const TAMANHO_TOKEN = 22;

/** Token opaco do áudio de um jogo: HMAC-SHA256("data:categoria"), base64url, 22 caracteres */
export function tokenAudio(data: string, categoria: Categoria): string {
  return hmac("audio", `${data}:${categoria}`).toString("base64url").slice(0, TAMANHO_TOKEN);
}

export interface JogoDoToken {
  data: string;
  categoria: Categoria;
}

/**
 * Descobre a que jogo (data e categoria) o token pertence, dentro da janela
 * aceita. Tokens sem categoria (do antigo jogo geral) não batem com nenhum.
 */
export function jogoDoToken(token: string, agora: Date = new Date()): JogoDoToken | null {
  const recebido = Buffer.from(token);
  if (recebido.length !== TAMANHO_TOKEN) return null;

  let encontrado: JogoDoToken | null = null;
  // Compara com todos os jogos, sem sair cedo, para não vazar tempo
  for (const data of datasAceitas(agora)) {
    for (const categoria of CATEGORIAS) {
      if (timingSafeEqual(recebido, Buffer.from(tokenAudio(data, categoria)))) {
        encontrado = { data, categoria };
      }
    }
  }
  return encontrado;
}
