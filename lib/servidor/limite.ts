/**
 * Rate limit em memória, janela fixa por IP. Vale por instância do servidor e
 * zera em cold start: na Vercel o limite efetivo pode ser maior. Para valer de
 * verdade, trocar por um store compartilhado (ex.: Upstash).
 */

const JANELA_MS = 60 * 1000;

interface Janela {
  inicio: number;
  contagem: number;
}

export type Consumo = { permitido: true } | { permitido: false; esperarSegundos: number };

/** Cria um limitador com contagem própria: `limite` requisições por IP por minuto */
export function criarLimitador(limite: number) {
  const janelas = new Map<string, Janela>();
  let ultimaLimpeza = 0;

  function limparVencidas(agora: number) {
    if (agora - ultimaLimpeza < JANELA_MS) return;
    ultimaLimpeza = agora;
    for (const [ip, janela] of janelas) {
      if (agora - janela.inicio >= JANELA_MS) janelas.delete(ip);
    }
  }

  /** Registra uma requisição. Devolve os segundos de espera se passou do limite. */
  return function consumir(ip: string, agora: number = Date.now()): Consumo {
    limparVencidas(agora);

    const janela = janelas.get(ip);
    if (!janela || agora - janela.inicio >= JANELA_MS) {
      janelas.set(ip, { inicio: agora, contagem: 1 });
      return { permitido: true };
    }
    if (janela.contagem >= limite) {
      return {
        permitido: false,
        esperarSegundos: Math.ceil((janela.inicio + JANELA_MS - agora) / 1000),
      };
    }
    janela.contagem++;
    return { permitido: true };
  };
}

/** IP do cliente. Na Vercel, o primeiro item de x-forwarded-for é o do cliente. */
export function ipDaRequisicao(request: Request): string {
  const encaminhado = request.headers.get("x-forwarded-for");
  const primeiro = encaminhado?.split(",")[0]?.trim();
  return primeiro || request.headers.get("x-real-ip") || "desconhecido";
}
