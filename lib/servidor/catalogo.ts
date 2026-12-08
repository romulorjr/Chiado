import musicasJson from "@/data/musicas.json";
import { numeroDoDia } from "@/lib/jogo";
import { ehCategoria, type Categoria, type MusicaCadastrada } from "@/lib/tipos";
import { hmac } from "./segredo";

export const musicas = musicasJson as MusicaCadastrada[];

const porCategoria = new Map<Categoria, MusicaCadastrada[]>();
for (const m of musicas) {
  const lista = porCategoria.get(m.categoria) ?? [];
  lista.push(m);
  porCategoria.set(m.categoria, lista);
}

function musicasDaCategoria(categoria: Categoria): MusicaCadastrada[] {
  return porCategoria.get(categoria) ?? [];
}

export function categoriaTemMusicas(categoria: Categoria): boolean {
  return musicasDaCategoria(categoria).length > 0;
}

/**
 * Lê a categoria vinda de query string ou corpo JSON. Ela é obrigatória e só
 * aceita os valores exatos de CATEGORIAS.
 */
export function lerCategoria(
  valor: unknown,
): { ok: true; categoria: Categoria } | { ok: false; status: 400 | 404; erro: string } {
  if (valor === undefined || valor === null || valor === "") {
    return { ok: false, status: 400, erro: "Categoria é obrigatória" };
  }
  if (!ehCategoria(valor)) return { ok: false, status: 400, erro: "Categoria inválida." };
  if (!categoriaTemMusicas(valor)) {
    return { ok: false, status: 404, erro: "Ainda não há músicas nesta categoria." };
  }
  return { ok: true, categoria: valor };
}

const ordens = new Map<string, number[]>();

/**
 * Ordem das músicas de uma categoria num ciclo de N dias (N = músicas da
 * categoria). Fisher-Yates com números tirados de HMAC(AUDIO_SECRET), com a
 * categoria e o ciclo na mensagem: cada música aparece uma vez por ciclo, cada
 * categoria tem a própria ordem, e nada disso dá para prever sem o segredo.
 */
function ordemDoCiclo(categoria: Categoria, tamanho: number, ciclo: number): number[] {
  const chave = `${categoria}|${ciclo}|${tamanho}`;
  const guardada = ordens.get(chave);
  if (guardada) return guardada;

  const ordem = Array.from({ length: tamanho }, (_, i) => i);
  for (let i = ordem.length - 1; i > 0; i--) {
    const j = hmac("ordem-categoria", `${categoria}:${ciclo}:${i}`).readUInt32BE(0) % (i + 1);
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  ordens.set(chave, ordem);
  return ordem;
}

/**
 * Música do desafio de uma categoria numa data YYYY-MM-DD.
 * Lança erro sem categoria (use lerCategoria antes); devolve null se a
 * categoria não tiver músicas.
 */
export function musicaDoDia(data: string, categoria: Categoria): MusicaCadastrada | null {
  if (!ehCategoria(categoria)) throw new Error("Categoria é obrigatória");
  const lista = musicasDaCategoria(categoria);
  const n = lista.length;
  if (n === 0) return null;
  const dia = numeroDoDia(data) - 1;
  const ciclo = Math.floor(dia / n);
  const posicao = ((dia % n) + n) % n;
  return lista[ordemDoCiclo(categoria, n, ciclo)[posicao]];
}
