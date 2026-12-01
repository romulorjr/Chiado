/** Item de data/musicas.json */
export interface MusicaCadastrada {
  termoBusca: string;
  respostaTitulo: string;
  respostaArtista: string;
  aliases: string[];
}

/** Resposta de GET /api/musica-do-dia */
export interface MusicaDoDia {
  /** Data UTC no formato YYYY-MM-DD */
  data: string;
  /** Número sequencial do desafio (1 = primeiro dia do jogo) */
  numeroDia: number;
  titulo: string;
  artista: string;
  aliases: string[];
  previewUrl: string;
  capaUrl: string | null;
  appleMusicUrl: string | null;
  spotifyUrl: string;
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
