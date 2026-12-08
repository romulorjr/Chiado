import { Suspense } from "react";
import JogoComAbas from "@/components/JogoComAbas";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center gap-10 px-6 py-12">
      <header className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          Songless <span className="text-emerald-400">Brasil</span>
        </h1>
        <p className="mt-2 text-sm text-neutral-400">
          Adivinhe a música brasileira do dia. Cada erro libera mais alguns segundos.
        </p>
      </header>
      {/* useSearchParams (aba na URL) exige Suspense numa página pré-renderizada */}
      <Suspense fallback={<p className="text-neutral-400">Carregando…</p>}>
        <JogoComAbas />
      </Suspense>
    </main>
  );
}
