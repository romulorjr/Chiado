import { estadoInicial } from "./jogo";
import { SLUG_CATEGORIA, type Categoria, type EstadoJogo } from "./tipos";

const PREFIXO_V4 = "songless-br:v4:";
const PREFIXO_V3 = "songless-br:v3:";
const PREFIXO_V2 = "songless-br:v2:";

function chave(data: string, categoria: Categoria): string {
  return `${PREFIXO_V4}${SLUG_CATEGORIA[categoria]}:${data}`;
}

/**
 * Versões antigas não são migradas: a música do dia pode ter mudado entre as
 * versões, e o progresso apontaria para outra música. Para descartar o
 * progresso de novo no futuro, suba a versão (v5) e inclua a v4 aqui.
 */
const PREFIXOS_DESCARTADOS = [PREFIXO_V2, PREFIXO_V3];

let limpo = false;

/** Uma vez por carregamento de página, apaga todas as chaves das versões antigas */
function limparVersoesAntigas() {
  if (limpo) return;
  limpo = true;
  try {
    const antigas = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(
      (k): k is string => k !== null && PREFIXOS_DESCARTADOS.some((p) => k.startsWith(p)),
    );
    for (const k of antigas) localStorage.removeItem(k);
  } catch {
    // localStorage indisponível: nada a limpar
  }
}

/** Só lê; a chave v4 é criada por salvarEstado, na primeira jogada */
export function carregarEstado(data: string, categoria: Categoria): EstadoJogo {
  limparVersoesAntigas();
  try {
    const salvo = localStorage.getItem(chave(data, categoria));
    if (salvo) {
      const estado = JSON.parse(salvo) as EstadoJogo;
      if (estado.data === data && Array.isArray(estado.tentativas)) return estado;
    }
  } catch {
    // localStorage indisponível ou JSON inválido: começa do zero
  }
  return estadoInicial(data);
}

export function salvarEstado(estado: EstadoJogo, categoria: Categoria) {
  try {
    localStorage.setItem(chave(estado.data, categoria), JSON.stringify(estado));
  } catch {
    // Sem persistência (ex.: navegação privada); o jogo segue funcionando
  }
}
