import { normalizar } from "./jogo";
import type { MusicaCadastrada } from "./tipos";

const ITUNES_SEARCH_URL = "https://itunes.apple.com/search";

interface ResultadoITunes {
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  trackViewUrl?: string;
}

/** Uso só no servidor: previewUrl nunca deve chegar ao cliente */
export interface FaixaITunes {
  previewUrl: string;
  artworkUrl: string | null;
  trackViewUrl: string | null;
}

/**
 * Busca a faixa na iTunes Search API e devolve o preview de 30s, a capa e o
 * link da Apple Music. Prefere o resultado cujo artista bate com a resposta.
 */
export async function buscarFaixa(musica: MusicaCadastrada): Promise<FaixaITunes> {
  const params = new URLSearchParams({
    term: musica.termoBusca,
    country: "BR",
    media: "music",
    entity: "song",
    limit: "10",
  });

  const resposta = await fetch(`${ITUNES_SEARCH_URL}?${params}`, {
    // O resultado de cada busca muda raramente; guarda por 1 dia
    next: { revalidate: 60 * 60 * 24 },
  });
  if (!resposta.ok) {
    throw new Error(`iTunes respondeu ${resposta.status}`);
  }

  const json = (await resposta.json()) as { results?: ResultadoITunes[] };
  const comPreview = (json.results ?? []).filter((r) => r.previewUrl);

  const artistaEsperado = normalizar(musica.respostaArtista);
  const tituloEsperado = normalizar(musica.respostaTitulo);
  const escolhido =
    comPreview.find(
      (r) =>
        normalizar(r.artistName ?? "").includes(artistaEsperado) &&
        normalizar(r.trackName ?? "").includes(tituloEsperado),
    ) ??
    comPreview.find((r) => normalizar(r.artistName ?? "").includes(artistaEsperado)) ??
    comPreview[0];

  if (!escolhido?.previewUrl) {
    throw new Error(`Nenhum preview encontrado para "${musica.termoBusca}"`);
  }

  return {
    previewUrl: escolhido.previewUrl,
    // A API devolve 100x100; o mesmo endereço aceita tamanhos maiores
    artworkUrl: escolhido.artworkUrl100?.replace("100x100bb", "600x600bb") ?? null,
    trackViewUrl: escolhido.trackViewUrl ?? null,
  };
}
