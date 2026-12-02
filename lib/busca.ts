import Fuse from "fuse.js";
import { normalizar } from "./jogo";
import type { ItemCatalogo } from "./tipos";

export function rotuloMusica(item: ItemCatalogo): string {
  return `${item.titulo} – ${item.artista}`;
}

/** Campos já normalizados: o Fuse compara sem acento, caixa ou pontuação */
interface ItemIndexado {
  item: ItemCatalogo;
  titulo: string;
  artista: string;
  aliases: string[];
  /** "titulo artista", para buscas que misturam os dois */
  completo: string;
}

/** Monta o índice uma vez e devolve a função de busca */
export function criarBusca(catalogo: ItemCatalogo[]): (texto: string) => ItemCatalogo[] {
  const fuse = new Fuse<ItemIndexado>(
    catalogo.map((item) => ({
      item,
      titulo: normalizar(item.titulo),
      artista: normalizar(item.artista),
      aliases: item.aliases.map(normalizar),
      completo: normalizar(`${item.titulo} ${item.artista}`),
    })),
    {
      keys: [{ name: "titulo", weight: 2 }, "artista", "aliases", "completo"],
      threshold: 0.3,
      ignoreLocation: true,
    },
  );

  return (texto) => {
    const consulta = normalizar(texto);
    if (!consulta) return [];
    return fuse.search(consulta).map((r) => r.item.item);
  };
}
