import { dataUTC, numeroDoDia } from "@/lib/jogo";
import { hashCatalogoCategoria, lerCategoria, musicaDoDia } from "@/lib/servidor/catalogo";
import { tokenAudio } from "@/lib/servidor/token";
import type { MusicaDoDia } from "@/lib/tipos";

// A resposta depende da data atual; nunca pré-renderizar no build
export const dynamic = "force-dynamic";

/**
 * GET /api/musica-do-dia?categoria=MPB
 * Não devolve nada que identifique a música: nem título, nem id, nem capa,
 * nem URL da Apple. Só o caminho opaco do áudio no nosso proxy.
 * Categoria ausente ou desconhecida -> 400; categoria sem músicas -> 404.
 */
export async function GET(request: Request) {
  const leitura = lerCategoria(new URL(request.url).searchParams.get("categoria"));
  if (!leitura.ok) {
    return Response.json({ erro: leitura.erro }, { status: leitura.status });
  }

  const data = dataUTC();
  try {
    if (!musicaDoDia(data, leitura.categoria)) {
      return Response.json(
        { erro: "Ainda não há músicas nesta categoria." },
        { status: 404 },
      );
    }
    const corpo: MusicaDoDia = {
      data,
      numeroDia: numeroDoDia(data),
      audioUrl: `/api/audio/${tokenAudio(data, leitura.categoria)}`,
      hashCatalogo: hashCatalogoCategoria(leitura.categoria),
    };
    return Response.json(corpo, { headers: { "Cache-Control": "no-store" } });
  } catch (erro) {
    console.error("Falha ao montar a música do dia:", erro);
    return Response.json(
      { erro: "Não foi possível carregar a música de hoje." },
      { status: 500 },
    );
  }
}
