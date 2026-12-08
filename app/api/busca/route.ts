import { MINIMO_CARACTERES_BUSCA as MINIMO_CARACTERES, normalizar } from "@/lib/jogo";
import { criarLimitador, ipDaRequisicao } from "@/lib/servidor/limite";
import type { RespostaBusca, ResultadoBusca } from "@/lib/tipos";

export const dynamic = "force-dynamic";

const TAMANHO_MAXIMO_TERMO = 100;
const LIMITE_RESULTADOS = 15;
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 5 * 60 * 1000;
// Teto para o Map não crescer sem fim; ao passar, sai a entrada mais antiga
const CACHE_MAXIMO = 1000;

const consumir = criarLimitador(30);
const cache = new Map<string, { expira: number; resultados: ResultadoBusca[] }>();

interface ResultadoITunes {
  trackName?: string;
  artistName?: string;
}

async function buscarNaITunes(termo: string): Promise<ResultadoBusca[]> {
  const params = new URLSearchParams({
    term: termo,
    country: "BR",
    media: "music",
    entity: "song",
    limit: String(LIMITE_RESULTADOS),
  });
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
  try {
    const resposta = await fetch(`https://itunes.apple.com/search?${params}`, {
      signal: controle.signal,
      cache: "no-store",
    });
    if (!resposta.ok) throw new Error(`iTunes respondeu ${resposta.status}`);
    const json = (await resposta.json()) as { results?: ResultadoITunes[] };

    // A iTunes repete a mesma faixa em vários álbuns; mostra cada par uma vez
    const vistos = new Set<string>();
    const resultados: ResultadoBusca[] = [];
    for (const r of json.results ?? []) {
      if (!r.trackName || !r.artistName) continue;
      const chave = `${normalizar(r.trackName)}|${normalizar(r.artistName)}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      resultados.push({ titulo: r.trackName, artista: r.artistName });
    }
    return resultados;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /api/busca?termo=X
 * Autocomplete com o acervo da iTunes, não com o catálogo do jogo. Devolve só
 * { resultados: [{ titulo, artista }] }. Falha ou timeout da iTunes vira lista
 * vazia com status 200.
 */
export async function GET(request: Request) {
  const limite = consumir(ipDaRequisicao(request));
  if (!limite.permitido) {
    return Response.json(
      { erro: "Muitas buscas. Espere um pouco." },
      { status: 429, headers: { "Retry-After": String(limite.esperarSegundos) } },
    );
  }

  const termo = (new URL(request.url).searchParams.get("termo") ?? "")
    .trim()
    .slice(0, TAMANHO_MAXIMO_TERMO);
  const chave = normalizar(termo);
  const vazio: RespostaBusca = { resultados: [] };
  if (chave.length < MINIMO_CARACTERES) return Response.json(vazio);

  const agora = Date.now();
  const guardado = cache.get(chave);
  if (guardado && guardado.expira > agora) {
    return Response.json({ resultados: guardado.resultados } satisfies RespostaBusca);
  }

  try {
    const resultados = await buscarNaITunes(termo);
    cache.delete(chave);
    cache.set(chave, { expira: agora + CACHE_TTL_MS, resultados });
    if (cache.size > CACHE_MAXIMO) cache.delete(cache.keys().next().value!);
    return Response.json({ resultados } satisfies RespostaBusca);
  } catch (e) {
    console.error("Falha na busca da iTunes:", e);
    return Response.json(vazio);
  }
}
