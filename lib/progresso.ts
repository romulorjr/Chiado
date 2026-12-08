import { estadoInicial } from "./jogo";
import type { Categoria, EstadoJogo } from "./tipos";

/** Nome do jogo geral (aba Top Hits) na chave do localStorage */
const JOGO_GERAL = "geral";
const PREFIXO_V3 = "songless-br:v3:";
const PREFIXO_V2 = "songless-br:v2:";

function chave(data: string, categoria?: Categoria): string {
  return `${PREFIXO_V3}${categoria ?? JOGO_GERAL}:${data}`;
}

function ler(chaveStorage: string, data: string): EstadoJogo | null {
  const salvo = localStorage.getItem(chaveStorage);
  if (!salvo) return null;
  const estado = JSON.parse(salvo) as EstadoJogo;
  return estado.data === data && Array.isArray(estado.tentativas) ? estado : null;
}

/**
 * Progresso de um jogo. No jogo geral, um progresso da v2 (anterior às
 * categorias, chave "songless-br:v2:<data>") é migrado para a chave da v3.
 */
export function carregarEstado(data: string, categoria?: Categoria): EstadoJogo {
  try {
    const atual = ler(chave(data, categoria), data);
    if (atual) return atual;
    if (!categoria) {
      const antigo = ler(PREFIXO_V2 + data, data);
      if (antigo) {
        salvarEstado(antigo);
        localStorage.removeItem(PREFIXO_V2 + data);
        return antigo;
      }
    }
  } catch {
    // localStorage indisponível ou JSON inválido: começa do zero
  }
  return estadoInicial(data);
}

export function salvarEstado(estado: EstadoJogo, categoria?: Categoria) {
  try {
    localStorage.setItem(chave(estado.data, categoria), JSON.stringify(estado));
  } catch {
    // Sem persistência (ex.: navegação privada); o jogo segue funcionando
  }
}
