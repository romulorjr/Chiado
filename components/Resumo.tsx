import Image from "next/image";
import { TOTAL_ETAPAS, etapaAtual, pontuacao } from "@/lib/jogo";
import type { EstadoJogo, MusicaDoDia } from "@/lib/tipos";

interface ResumoProps {
  musica: MusicaDoDia;
  estado: EstadoJogo;
}

export default function Resumo({ musica, estado }: ResumoProps) {
  const venceu = estado.status === "venceu";
  const pontos = pontuacao(estado);

  return (
    <section className="flex w-full flex-col items-center gap-5 text-center">
      <h2 className="text-2xl font-bold">
        {venceu ? "Acertou! 🎉" : "Não foi dessa vez"}
      </h2>

      {musica.capaUrl && (
        <Image
          src={musica.capaUrl}
          alt={`Capa de ${musica.titulo}`}
          width={240}
          height={240}
          className="rounded-lg shadow-lg"
        />
      )}

      <div>
        <p className="text-xl font-semibold">{musica.titulo}</p>
        <p className="text-neutral-400">{musica.artista}</p>
      </div>

      <p className="text-lg">
        <span className="font-bold text-emerald-400">{pontos} pts</span>
        {venceu && (
          <span className="text-neutral-400">
            {" "}
            · tentativa {etapaAtual(estado.tentativas) + 1} de {TOTAL_ETAPAS}
          </span>
        )}
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        {musica.appleMusicUrl && (
          <a
            href={musica.appleMusicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-rose-500 px-5 py-2 font-medium text-white hover:bg-rose-400"
          >
            Ouvir no Apple Music
          </a>
        )}
        <a
          href={musica.spotifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-500"
        >
          Procurar no Spotify
        </a>
      </div>

      <p className="text-sm text-neutral-500">Volte amanhã para uma nova música.</p>
    </section>
  );
}
