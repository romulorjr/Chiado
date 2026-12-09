import { PONTOS_POR_ETAPA, dataUTC } from "@/lib/jogo";
import { lerCategoria } from "@/lib/servidor/catalogo";
import { datasAceitas } from "@/lib/servidor/datas";
import { criarLimitador, ipDaRequisicao } from "@/lib/servidor/limite";
import { rankingDisponivel, salvarPontos, topDoDia } from "@/lib/servidor/ranking";
import type { PedidoRanking } from "@/lib/tipos";

export const dynamic = "force-dynamic";

const TAMANHO_MAXIMO_NOME = 20;
const DATA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;
// 0 = perdeu ou desistiu; os demais são os pontos possíveis da escada
const PONTOS_VALIDOS = new Set<number>([0, ...PONTOS_POR_ETAPA]);

const consumirEnvio = criarLimitador(5);
const consumirLeitura = criarLimitador(60);

function erro(status: number, mensagem: string, headers?: HeadersInit) {
  return Response.json({ erro: mensagem }, { status, headers });
}

/** Tira espaços extras e caracteres de controle; mantém letras com acento e emoji */
function limparNome(valor: string): string {
  return valor
    .replace(/[\p{C}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * GET /api/ranking?categoria=MPB[&data=YYYY-MM-DD]
 * Top 10 do dia: [{ nome, pontos, posicao }]. Sem data, usa hoje (UTC).
 */
export async function GET(request: Request) {
  const limite = consumirLeitura(ipDaRequisicao(request));
  if (!limite.permitido) {
    return erro(429, "Muitas consultas. Espere um pouco.", {
      "Retry-After": String(limite.esperarSegundos),
    });
  }

  const params = new URL(request.url).searchParams;
  const leitura = lerCategoria(params.get("categoria"));
  if (!leitura.ok) return erro(leitura.status, leitura.erro);

  const data = params.get("data") || dataUTC();
  if (!DATA_VALIDA.test(data)) return erro(400, "Data inválida.");
  if (!rankingDisponivel()) return erro(503, "Ranking indisponível.");

  try {
    const itens = await topDoDia(leitura.categoria, data);
    return Response.json(itens, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("Falha ao ler o ranking:", e);
    return erro(503, "Ranking indisponível.");
  }
}

/**
 * POST /api/ranking { nome, pontos, categoria, data } -> { sucesso: true }
 * Na v1 os pontos vêm do cliente e só passam por checagem de valor. Cada IP
 * entra uma vez por categoria e dia (409 na segunda vez).
 */
export async function POST(request: Request) {
  const ip = ipDaRequisicao(request);
  const limite = consumirEnvio(ip);
  if (!limite.permitido) {
    return erro(429, "Muitos envios. Espere um pouco.", {
      "Retry-After": String(limite.esperarSegundos),
    });
  }

  let corpo: PedidoRanking;
  try {
    corpo = (await request.json()) as PedidoRanking;
  } catch {
    return erro(400, "Corpo JSON inválido.");
  }
  if (typeof corpo !== "object" || corpo === null) return erro(400, "Corpo JSON inválido.");

  // Campo-isca: o formulário real nunca preenche. Finge sucesso para o robô.
  if (typeof corpo.site === "string" && corpo.site !== "") {
    return Response.json({ sucesso: true });
  }

  const leitura = lerCategoria(corpo.categoria);
  if (!leitura.ok) return erro(leitura.status, leitura.erro);

  if (typeof corpo.nome !== "string") return erro(400, "Apelido é obrigatório.");
  const nome = limparNome(corpo.nome);
  if (!nome) return erro(400, "Apelido é obrigatório.");
  if ([...nome].length > TAMANHO_MAXIMO_NOME) {
    return erro(400, `Apelido com no máximo ${TAMANHO_MAXIMO_NOME} caracteres.`);
  }

  const { pontos, data } = corpo;
  if (typeof pontos !== "number" || !Number.isInteger(pontos) || pontos < 0 || pontos > 100) {
    return erro(400, "Pontos devem ser um inteiro entre 0 e 100.");
  }
  if (!PONTOS_VALIDOS.has(pontos)) return erro(400, "Pontuação impossível.");

  // Só o desafio ainda aberto (hoje, ou ontem até 6h depois da virada)
  if (typeof data !== "string" || !datasAceitas().includes(data)) {
    return erro(400, "Este desafio já foi encerrado.");
  }
  if (!rankingDisponivel()) return erro(503, "Ranking indisponível.");

  try {
    const resultado = await salvarPontos(leitura.categoria, data, nome, pontos, ip);
    if (resultado === "repetido") {
      return erro(409, "Você já entrou no ranking desta categoria hoje.");
    }
    return Response.json({ sucesso: true });
  } catch (e) {
    console.error("Falha ao salvar no ranking:", e);
    return erro(503, "Ranking indisponível.");
  }
}
