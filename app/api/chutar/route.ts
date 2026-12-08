import { buscarFaixa } from "@/lib/itunes";
import { dataUTC, normalizar, normalizarTitulo } from "@/lib/jogo";
import { lerCategoria, musicaDoDia, musicas } from "@/lib/servidor/catalogo";
import { datasAceitas } from "@/lib/servidor/datas";
import { criarLimitador, ipDaRequisicao } from "@/lib/servidor/limite";
import type { MusicaCadastrada, PedidoChute, Revelacao, RespostaChute } from "@/lib/tipos";

export const dynamic = "force-dynamic";

const TAMANHO_MAXIMO_TEXTO = 200;
const consumir = criarLimitador(10);

// Sem espaços, para "jorge benjor" casar com "Jorge Ben Jor"
const semEspacos = (s: string) => normalizar(s).replace(/ /g, "");
const ARTISTAS_DO_CATALOGO = new Set(musicas.map((m) => semEspacos(m.respostaArtista)));

/**
 * Aliases que valem como título. Muitos aliases do catálogo são nome de
 * artista ("legião", "tom jobim"), da época em que serviam para a busca. Como
 * só o título conta, são ignorados os aliases feitos só de palavras do artista
 * da música e os iguais ao nome de qualquer artista do catálogo.
 */
function aliasesDeTitulo(musica: MusicaCadastrada): string[] {
  const palavrasArtista = new Set(normalizar(musica.respostaArtista).split(" "));
  return musica.aliases.filter((alias) => {
    const palavras = normalizar(alias).split(" ").filter(Boolean);
    return !palavras.every((p) => palavrasArtista.has(p)) && !ARTISTAS_DO_CATALOGO.has(semEspacos(alias));
  });
}

/** Acerta se o título bater com o título da música do dia ou com um alias de título */
function acertou(palpiteTitulo: string, doDia: MusicaCadastrada): boolean {
  const palpite = normalizarTitulo(palpiteTitulo);
  if (!palpite) return false;
  return [doDia.respostaTitulo, ...aliasesDeTitulo(doDia)].some(
    (t) => normalizarTitulo(t) === palpite,
  );
}

function erro(status: number, mensagem: string, headers?: HeadersInit) {
  return Response.json({ erro: mensagem }, { status, headers });
}

async function revelar(musica: MusicaCadastrada): Promise<Revelacao> {
  const base = { titulo: musica.respostaTitulo, artista: musica.respostaArtista };
  try {
    const { artworkUrl, trackViewUrl } = await buscarFaixa(musica);
    return { ...base, artworkUrl, trackViewUrl };
  } catch (e) {
    // Sem iTunes ainda dá para revelar título e artista
    console.error("Falha ao buscar capa/link no reveal:", e);
    return { ...base, artworkUrl: null, trackViewUrl: null };
  }
}

/**
 * POST /api/chutar
 * { palpiteTitulo, palpiteArtista } -> { correto, revelar? }. Acerta quem
 * manda o título (ou um alias) da música do dia, depois de normalizarTitulo.
 * O artista não conta; o reveal mostra sempre a versão do dia.
 * { desistir: true } -> { revelar }.
 * { categoria } opcional escolhe o jogo da categoria; sem ela, o jogo geral.
 */
export async function POST(request: Request) {
  const limite = consumir(ipDaRequisicao(request));
  if (!limite.permitido) {
    return erro(429, "Muitas tentativas. Espere um pouco.", {
      "Retry-After": String(limite.esperarSegundos),
    });
  }

  let corpo: PedidoChute;
  try {
    corpo = (await request.json()) as PedidoChute;
  } catch {
    return erro(400, "Corpo JSON inválido.");
  }
  if (typeof corpo !== "object" || corpo === null) return erro(400, "Corpo JSON inválido.");

  const { palpiteTitulo, palpiteArtista, desistir, data: dataPedida } = corpo;

  // Sem categoria, vale o jogo geral do dia
  const leitura = lerCategoria(corpo.categoria);
  if (!leitura.ok) return erro(leitura.status, leitura.erro);

  // A data só escolhe entre os desafios ainda abertos; o padrão é hoje
  const data = dataPedida ?? dataUTC();
  if (typeof data !== "string" || !datasAceitas().includes(data)) {
    return erro(400, "Este desafio já foi encerrado.");
  }

  let doDia: MusicaCadastrada | null;
  try {
    doDia = musicaDoDia(data, leitura.categoria);
  } catch (e) {
    console.error("Falha ao escolher a música do dia:", e);
    return erro(500, "Erro interno.");
  }
  if (!doDia) return erro(404, "Ainda não há músicas nesta categoria.");

  const semCache = { headers: { "Cache-Control": "no-store" } };

  if (desistir === true) {
    const resposta: RespostaChute = { revelar: await revelar(doDia) };
    return Response.json(resposta, semCache);
  }

  if (
    typeof palpiteTitulo !== "string" ||
    !palpiteTitulo.trim() ||
    palpiteTitulo.length > TAMANHO_MAXIMO_TEXTO
  ) {
    return erro(400, "palpiteTitulo inválido.");
  }
  // O artista não conta para o acerto; só é validado como texto opcional
  if (
    palpiteArtista !== undefined &&
    (typeof palpiteArtista !== "string" || palpiteArtista.length > TAMANHO_MAXIMO_TEXTO)
  ) {
    return erro(400, "palpiteArtista inválido.");
  }

  const correto = acertou(palpiteTitulo, doDia);

  const resposta: RespostaChute = correto
    ? { correto: true, revelar: await revelar(doDia) }
    : { correto: false };
  return Response.json(resposta, semCache);
}
