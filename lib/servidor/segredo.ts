import { createHmac } from "node:crypto";

function segredo(): string {
  const valor = process.env.AUDIO_SECRET;
  if (!valor) {
    // Sem segredo, token e ordem das músicas seriam previsíveis: melhor falhar
    throw new Error("AUDIO_SECRET não definido. Veja .env.example.");
  }
  return valor;
}

/**
 * HMAC-SHA256 com AUDIO_SECRET. O `proposito` separa os usos da mesma chave
 * (token de áudio x embaralhamento), para um resultado não servir no outro.
 */
export function hmac(proposito: string, mensagem: string): Buffer {
  return createHmac("sha256", segredo()).update(`${proposito}:${mensagem}`).digest();
}
