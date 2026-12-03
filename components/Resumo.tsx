import Image from "next/image";
import { TOTAL_ETAPAS, etapaAtual, pontuacao } from "@/lib/jogo";
import type { EstadoJogo, Revelacao } from "@/lib/tipos";

interface ResumoProps {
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
  estado,
  revelacao,
  revelando,
  onTentarRevelar,
}: ResumoProps) {
  const venceu = estado.status === "venceu";
  const pontos = pontuacao(estado);

  return (
    <section className="flex w-full flex-col items-center gap-5 text-center">
      <h2 className="text-2xl font-bold">
        {venceu ? "Acertou! 🎉" : "Não foi dessa vez"}
      </h2>

      {revelacao ? (
        <>
          {revelacao.artworkUrl && (
            <Image
              src={revelacao.artworkUrl}
              alt={`Capa de ${revelacao.titulo}`}
              width={240}
              height={240}
              className="rounded-lg shadow-lg"
            />
          )}
          <div>
            <p className="text-xl font-semibold">{revelacao.titulo}</p>
            <p className="text-neutral-400">{revelacao.artista}</p>
          </div>
        </>
      ) : revelando ? (
        <p className="text-neutral-400">Revelando a música…</p>
      ) : (
        <button
          type="button"
          onClick={onTentarRevelar}
          className="text-sm text-neutral-400 underline underline-offset-4 hover:text-neutral-200"
        >
          Não deu para carregar a resposta. Tentar de novo
        </button>
      )}

      <p className="text-lg">
        <span className="font-bold text-emerald-400">{pontos} pts</span>
        {venceu && (
          <span className="text-neutral-400">
            {" "}
            · tentativa {etapaAtual(estado.tentativas) + 1} de {TOTAL_ETAPAS}
          </span>
        )}
      </p>

      {revelacao && (
        <div className="flex flex-wrap justify-center gap-3">
          {revelacao.trackViewUrl && (
            <a
              href={revelacao.trackViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-rose-500 px-5 py-2 font-medium text-white hover:bg-rose-400"
            >
              Ouvir no Apple Music
            </a>
          )}
          <a
            href={linkBuscaSpotify(revelacao.titulo, revelacao.artista)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-500"
          >
            Procurar no Spotify
          </a>
        </div>
      )}

      <p className="text-sm text-neutral-500">Volte amanhã para uma nova música.</p>
    </section>
  );
}
