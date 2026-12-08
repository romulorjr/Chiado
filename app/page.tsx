import { Suspense } from "react";
import JogoComAbas from "@/components/JogoComAbas";

export default function Home() {
  // useSearchParams (aba na URL) exige Suspense numa página pré-renderizada
  return (
    <Suspense fallback={<p className="p-6 text-center">Carregando…</p>}>
      <JogoComAbas />
    </Suspense>
  );
}
