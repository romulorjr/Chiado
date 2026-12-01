import musicas from "@/data/musicas.json";
import { buscarFaixa, linkBuscaSpotify } from "@/lib/itunes";
import { dataUTC, musicaDoDia, numeroDoDia } from "@/lib/jogo";
import type { MusicaCadastrada, MusicaDoDia } from "@/lib/tipos";

// A resposta depende da data atual; nunca pré-renderizar no build
export const dynamic = "force-dynamic";

/**
 * GET /api/musica-do-dia
 * A data é sempre a UTC do servidor, para todos receberem a mesma música.
 * A busca no iTunes acontece aqui (e não no navegador) para evitar CORS.
 */
export async function GET() {
  const data = dataUTC();
  const musica = musicaDoDia(musicas as MusicaCadastrada[], data);

  try {
    const faixa = await buscarFaixa(musica);
    const corpo: MusicaDoDia = {
      data,
      numeroDia: numeroDoDia(data),
      titulo: musica.respostaTitulo,
      artista: musica.respostaArtista,
      aliases: musica.aliases,
      previewUrl: faixa.previewUrl,
      capaUrl: faixa.capaUrl,
      appleMusicUrl: faixa.appleMusicUrl,
      spotifyUrl: linkBuscaSpotify(musica.respostaTitulo, musica.respostaArtista),
    };
    return Response.json(corpo, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (erro) {
    console.error("Falha ao buscar música do dia:", erro);
    return Response.json(
      { erro: "Não foi possível carregar a música de hoje." },
      { status: 502 },
    );
  }
}
