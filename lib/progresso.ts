import { estadoInicial } from "./jogo";
import { CATEGORIAS, SLUG_CATEGORIA, type Categoria, type EstadoJogo } from "./tipos";

const PREFIXO_V4 = "songless-br:v4:";
const PREFIXO_V3 = "songless-br:v3:";
const PREFIXO_V2 = "songless-br:v2:";

function chave(data: string, categoria: Categoria): string {
  return `${PREFIXO_V4}${SLUG_CATEGORIA[categoria]}:${data}`;
}

/**
 * Nome usado na chave da v3 -> slug da v4. A v3 gravava o nome exato da
 * categoria ("MPB", "Rock Nacional") e "geral" para o jogo geral.
 * Ordem importa: "MPB" vem antes de "geral", para o progresso de MPB ganhar
 * quando os dois existirem. "Rock Nacional" não está aqui: é descartado.
 */
const MIGRACAO_V3: [string, string][] = [
  ...CATEGORIAS.map((c): [string, string] => [c, SLUG_CATEGORIA[c]]),
  ["geral", SLUG_CATEGORIA.MPB],
];

let migrado = false;

/**
 * Migra uma vez por carregamento de página: v3 -> v4 conforme MIGRACAO_V3;
 * o resto da v3 (Rock Nacional) e toda a v2 são apagados. Nunca sobrescreve
 * uma chave v4 que já exista.
 */
function migrar() {
  if (migrado) return;
  migrado = true;
  try {
    const chaves = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(
      (k): k is string => k !== null,
    );
    for (const k of chaves) {
      if (k.startsWith(PREFIXO_V2)) localStorage.removeItem(k);
    }
    const v3 = chaves.filter((k) => k.startsWith(PREFIXO_V3));
    for (const [nome, slug] of MIGRACAO_V3) {
      for (const k of v3) {
        const resto = k.slice(PREFIXO_V3.length);
        const separador = resto.lastIndexOf(":");
        if (resto.slice(0, separador) !== nome) continue;
        const destino = `${PREFIXO_V4}${slug}:${resto.slice(separador + 1)}`;
        const valor = localStorage.getItem(k);
        if (valor !== null && localStorage.getItem(destino) === null) {
          localStorage.setItem(destino, valor);
        }
      }
    }
    for (const k of v3) localStorage.removeItem(k);
  } catch {
    // localStorage indisponível: nada a migrar
  }
}

export function carregarEstado(data: string, categoria: Categoria): EstadoJogo {
  migrar();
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
