import musicasJson from "@/data/musicas.json";
import { numeroDoDia } from "@/lib/jogo";
import { ehCategoria, type Categoria, type MusicaCadastrada } from "@/lib/tipos";
import { hmac } from "./segredo";

export const musicas = musicasJson as MusicaCadastrada[];

const porId = new Map(musicas.map((m) => [m.id, m]));

export function buscarPorId(id: string): MusicaCadastrada | undefined {
  return porId.get(id);
}

const porCategoria = new Map<Categoria, MusicaCadastrada[]>();
for (const m of musicas) {
  const lista = porCategoria.get(m.categoria) ?? [];
  lista.push(m);
  porCategoria.set(m.categoria, lista);
}

/** Músicas do jogo: o catálogo inteiro (jogo geral) ou só as da categoria */
function musicasDoJogo(categoria?: Categoria): MusicaCadastrada[] {
  return categoria ? (porCategoria.get(categoria) ?? []) : musicas;
}

export function categoriaTemMusicas(categoria: Categoria): boolean {
  return musicasDoJogo(categoria).length > 0;
}

/**
 * Lê a categoria vinda de query string ou corpo JSON.
 * Ausente (undefined, null ou "") = jogo geral. Só aceita os valores exatos de CATEGORIAS.
 */
export function lerCategoria(
  valor: unknown,
): { ok: true; categoria?: Categoria } | { ok: false; status: 400 | 404; erro: string } {
  if (valor === undefined || valor === null || valor === "") return { ok: true };
  if (!ehCategoria(valor)) return { ok: false, status: 400, erro: "Categoria inválida." };
  if (!categoriaTemMusicas(valor)) {
    return { ok: false, status: 404, erro: "Ainda não há músicas nesta categoria." };
  }
  return { ok: true, categoria: valor };
}

const ordens = new Map<string, number[]>();

/**
 * Ordem das músicas de um jogo num ciclo de N dias (N = músicas do jogo).
 * Fisher-Yates com números tirados de HMAC(AUDIO_SECRET), então cada música
 * aparece uma vez por ciclo e a ordem não dá para prever sem o segredo.
 *
 * O jogo geral usa a mesma mensagem de antes das categorias ("ordem",
 * "ciclo:i"), para não mudar a música geral de nenhum dia. Cada categoria usa
 * um propósito próprio e o nome dela na mensagem: as ordens são independentes.
 */
function ordemDoCiclo(tamanho: number, ciclo: number, categoria?: Categoria): number[] {
  const chave = `${categoria ?? ""}|${ciclo}|${tamanho}`;
  const guardada = ordens.get(chave);
  if (guardada) return guardada;

  const ordem = Array.from({ length: tamanho }, (_, i) => i);
  for (let i = ordem.length - 1; i > 0; i--) {
    const sorteio = categoria
      ? hmac("ordem-categoria", `${categoria}:${ciclo}:${i}`)
      : hmac("ordem", `${ciclo}:${i}`);
    const j = sorteio.readUInt32BE(0) % (i + 1);
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
  }
  ordens.set(chave, ordem);
  return ordem;
}

/**
 * Música do desafio de uma data YYYY-MM-DD. Sem categoria, é o jogo geral.
 * Lança erro se a categoria não tiver músicas (use lerCategoria antes).
 */
export function musicaDoDia(data: string, categoria?: Categoria): MusicaCadastrada {
  const lista = musicasDoJogo(categoria);
  const n = lista.length;
  if (n === 0) throw new Error(`Sem músicas para a categoria ${categoria}`);
  const dia = numeroDoDia(data) - 1;
  const ciclo = Math.floor(dia / n);
  const posicao = ((dia % n) + n) % n;
  return lista[ordemDoCiclo(n, ciclo, categoria)[posicao]];
}
