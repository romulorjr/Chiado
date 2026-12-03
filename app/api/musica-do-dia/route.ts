import { dataUTC, numeroDoDia } from "@/lib/jogo";
import { tokenAudio } from "@/lib/servidor/token";
import type { MusicaDoDia } from "@/lib/tipos";

// A resposta depende da data atual; nunca pré-renderizar no build
export const dynamic = "force-dynamic";

/**
 * GET /api/musica-do-dia
 * Não devolve nada que identifique a música: nem título, nem id, nem capa,
 * nem URL da Apple. Só o caminho opaco do áudio no nosso proxy.
 */
export async function GET() {
  const data = dataUTC();
  try {
    const corpo: MusicaDoDia = {
      data,
      numeroDia: numeroDoDia(data),
      audioUrl: `/api/audio/${tokenAudio(data)}`,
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
