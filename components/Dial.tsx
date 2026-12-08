import { PONTOS_POR_ETAPA, TRECHOS_SEGUNDOS, formatarSegundos } from "@/lib/jogo";
import type { Tentativa } from "@/lib/tipos";

const ROTULO = { erro: "errou", pulo: "pulou", acerto: "acertou" } as const;

interface DialProps {
  tentativas: Tentativa[];
  /** Posição da agulha; -1 esconde */
  atual: number;
  /** Segundos já tocados */
  posicao?: number;
}

export default function Dial({ tentativas, atual, posicao = 0 }: DialProps) {
  return (
    <ol aria-label="Suas chances" className="grid w-full grid-cols-5 rounded-2xl border-[6px] border-tinta bg-luz p-1.5 text-tinta">
      {TRECHOS_SEGUNDOS.map((s, i) => {
        const inicio = i ? TRECHOS_SEGUNDOS[i - 1] : 0;
        const parte = Math.min(Math.max((posicao - inicio) / (s - inicio), 0), 1);
        return (
          <li key={s} aria-current={i === atual ? "step" : undefined} className={`flex flex-col items-center gap-1 rounded-[10px] py-2 ${i === atual ? "bg-marfim shadow-[inset_0_0_0_3px_var(--agulha)]" : ""}`}>
            <span aria-hidden="true" className={`h-5 ${i === atual ? "w-1 bg-agulha" : "w-0.5 bg-tinta"}`} />
            <b className="text-2xl font-extrabold">{formatarSegundos(s)}</b>
            <span className="text-[15px]">{tentativas[i] ? ROTULO[tentativas[i].tipo] : `${PONTOS_POR_ETAPA[i]} pts`}</span>
            <span aria-hidden="true" className="h-1 w-4/5">
              <span className="block h-full bg-agulha" style={{ width: `${parte * 100}%` }} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
