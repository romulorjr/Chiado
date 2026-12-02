export const CATEGORIAS = [
  "MPB",
  "Rock Nacional",
  "Sertanejo",
  "Funk",
  "Trap",
  "Pop",
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

/** Item de data/musicas.json */
export interface MusicaCadastrada {
  /** Slug estável "titulo-artista"; é o que circula entre cliente e servidor */
  id: string;
  termoBusca: string;
  respostaTitulo: string;
  respostaArtista: string;
  categoria: Categoria;
  /** Termos extras de busca no autocomplete; não afetam a vitória */
  aliases: string[];
}

/** Resposta de GET /api/musica-do-dia. Nada aqui pode identificar a música. */
export interface MusicaDoDia {
  /** Data UTC no formato YYYY-MM-DD */
  data: string;
  /** Número sequencial do desafio (1 = primeiro dia do jogo) */
  numeroDia: number;
  /** Caminho opaco do proxy: /api/audio/<token> */
  audioUrl: string;
}

export type TipoTentativa = "erro" | "pulo" | "acerto";

export interface Tentativa {
  tipo: TipoTentativa;
  /** Texto digitado (vazio quando é pulo) */
  texto: string;
}

export type StatusJogo = "jogando" | "venceu" | "perdeu";

/** Estado salvo no localStorage, um por dia */
export interface EstadoJogo {
  data: string;
  tentativas: Tentativa[];
  status: StatusJogo;
}
