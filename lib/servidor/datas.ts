import { dataUTC } from "@/lib/jogo";

/** Horas após a virada UTC em que o desafio de ontem ainda é aceito */
const TOLERANCIA_VIRADA_HORAS = 6;

/**
 * Datas cujo desafio ainda pode ser jogado: hoje e, nas primeiras 6h após a
 * meia-noite UTC, também ontem (para quem começou antes da virada).
 */
export function datasAceitas(agora: Date = new Date()): string[] {
  const hoje = dataUTC(agora);
  if (agora.getUTCHours() >= TOLERANCIA_VIRADA_HORAS) return [hoje];
  const ontem = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
  return [hoje, dataUTC(ontem)];
}
