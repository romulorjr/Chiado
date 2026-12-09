export const CATEGORIAS = [
  "MPB",
  "Sertanejo",
  "Pagode",
  "Funk",
  "Trap",
  "Pop",
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

export function ehCategoria(valor: unknown): valor is Categoria {
  return typeof valor === "string" && (CATEGORIAS as readonly string[]).includes(valor);
}

/** Slug da categoria na URL (?aba=) e no localStorage */
export const SLUG_CATEGORIA: Record<Categoria, string> = {
  MPB: "mpb",
  Sertanejo: "sertanejo",
  Pagode: "pagode",
  Funk: "funk",
  Trap: "trap",
  Pop: "pop",
};

export function categoriaDoSlug(slug: string | null | undefined): Categoria | null {
  const par = Object.entries(SLUG_CATEGORIA).find(([, s]) => s === slug);
  return par ? (par[0] as Categoria) : null;
}

/** Item de data/musicas.json */
export interface MusicaCadastrada {
  /** Slug estável "titulo-artista"; é o que circula entre cliente e servidor */
  id: string;
  termoBusca: string;
  respostaTitulo: string;
  respostaArtista: string;
  categoria: Categoria;
  /** Títulos alternativos aceitos como acerto (ex.: "The Girl from Ipanema") */
  aliases: string[];
}

/** Item de GET /api/busca: uma faixa da iTunes, sem ids nem links */
export interface ResultadoBusca {
  titulo: string;
  artista: string;
}

export interface RespostaBusca {
  resultados: ResultadoBusca[];
}

/** Resposta de GET /api/musica-do-dia. Nada aqui pode identificar a música. */
export interface MusicaDoDia {
  /** Data UTC no formato YYYY-MM-DD */
  data: string;
  /** Número sequencial do desafio (1 = primeiro dia do jogo) */
  numeroDia: number;
  /** Caminho opaco do proxy: /api/audio/<token> */
  audioUrl: string;
  /** Muda quando o conjunto de músicas da categoria muda; invalida o progresso salvo */
  hashCatalogo: string;
}

/** Música do dia, revelada só no acerto ou na desistência */
export interface Revelacao {
  titulo: string;
  artista: string;
  artworkUrl: string | null;
  trackViewUrl: string | null;
}

/** Corpo de POST /api/chutar */
export interface PedidoChute {
  /** Título escolhido no dropdown ou digitado; só ele conta para o acerto */
  palpiteTitulo?: string;
  /** Artista do item escolhido; vazio quando o jogador só digitou */
  palpiteArtista?: string;
  desistir?: boolean;
  /** Data do desafio; só é aceita a de hoje ou a de ontem até 6h após a virada */
  data?: string;
  /** Obrigatória: um valor exato de CATEGORIAS */
  categoria?: string;
}

/** Item de GET /api/ranking */
export interface ItemRanking {
  nome: string;
  pontos: number;
  posicao: number;
}

/** Corpo de POST /api/ranking */
export interface PedidoRanking {
  nome?: unknown;
  pontos?: unknown;
  categoria?: unknown;
  data?: unknown;
  /** Campo-isca invisível: só robôs que preenchem tudo mandam algo aqui */
  site?: unknown;
}

/** Resposta de POST /api/chutar */
export interface RespostaChute {
  /** Ausente quando o pedido é de desistência */
  correto?: boolean;
  revelar?: Revelacao;
}

export type TipoTentativa = "erro" | "pulo" | "acerto";

export interface Tentativa {
  tipo: TipoTentativa;
  /** "Título – Artista" escolhido ou texto digitado (vazio quando é pulo) */
  texto: string;
}

export type StatusJogo = "jogando" | "venceu" | "perdeu";

/** Estado salvo no localStorage, um por dia */
export interface EstadoJogo {
  data: string;
  tentativas: Tentativa[];
  status: StatusJogo;
  /** Preenchido quando o jogo acaba e o servidor revela a música */
  revelacao?: Revelacao;
  /** hashCatalogo da categoria quando o progresso foi salvo */
  hashCatalogo?: string;
}
