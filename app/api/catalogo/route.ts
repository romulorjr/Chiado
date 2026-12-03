import { musicas } from "@/lib/servidor/catalogo";
import type { ItemCatalogo } from "@/lib/tipos";

// O catálogo só muda com deploy; gerado uma vez no build
export const dynamic = "force-static";

/**
 * GET /api/catalogo
 * Lista pública para o autocomplete. Em ordem alfabética, para não revelar a
 * ordem do JSON. Sem termoBusca, previewUrl ou links da Apple.
 */
export function GET() {
  const itens: ItemCatalogo[] = musicas
    .map(({ id, respostaTitulo, respostaArtista, categoria, aliases }) => ({
      id,
      titulo: respostaTitulo,
      artista: respostaArtista,
      categoria,
      aliases,
    }))
    .sort(
      (a, b) =>
        a.titulo.localeCompare(b.titulo, "pt-BR") ||
        a.artista.localeCompare(b.artista, "pt-BR"),
    );
  return Response.json(itens);
}
