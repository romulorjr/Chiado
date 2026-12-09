import Image from "next/image";
import EnviarRanking from "./EnviarRanking";
import { pontuacao } from "@/lib/jogo";
import type { Categoria, EstadoJogo, Revelacao } from "@/lib/tipos";

interface ResumoProps {
  categoria: Categoria;
  estado: EstadoJogo;
  /** Ausente enquanto o servidor ainda não revelou (ou se falhou) */
  revelacao?: Revelacao;
  revelando: boolean;
  onTentarRevelar: () => void;
}

function linkBuscaSpotify(titulo: string, artista: string): string {
  return `https://open.spotify.com/search/${encodeURIComponent(`${titulo} ${artista}`)}`;
}

export default function Resumo({
  categoria,
  estado,
  revelacao,
  revelando,
  onTentarRevelar,
}: ResumoProps) {
  const venceu = estado.status === "venceu";
  const pontos = pontuacao(estado);

  return (
    <section className="flex w-full flex-col items-center gap-5 text-center">
      <h2 className="text-3xl font-extrabold">
        {venceu ? `Sintonizou! +${pontos} pts` : "Não foi dessa vez"}
      </h2>

      {revelacao ? (
        <>
          {revelacao.artworkUrl && (
            <Image
              src={revelacao.artworkUrl}
              alt={`Capa de ${revelacao.titulo}`}
              width={160}
              height={160}
              className="rounded-lg shadow-lg"
            />
          )}
          <div>
            <p className="text-xl font-semibold">{revelacao.titulo}</p>
            <p>{revelacao.artista}</p>
          </div>
        </>
      ) : revelando ? (
        <p>Revelando a música…</p>
      ) : (
        <button
          type="button"
          onClick={onTentarRevelar}
          className="underline underline-offset-4"
        >
          Não deu para carregar a resposta. Tentar de novo
        </button>
      )}

      {revelacao && (
        <div className="flex w-full flex-col gap-3">
          {revelacao.trackViewUrl && (
            <a
              href={revelacao.trackViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-marfim py-3 text-xl font-bold text-tinta"
            >
              Ouvir no Apple Music
            </a>
          )}
          <a
            href={linkBuscaSpotify(revelacao.titulo, revelacao.artista)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border-2 border-marfim py-3 text-xl font-bold"
          >
            Procurar no Spotify
          </a>
        </div>
      )}

      <EnviarRanking categoria={categoria} data={estado.data} pontos={pontos} />

      <p>Música nova todo dia às 21h (Brasília).</p>
    </section>
  );
}
