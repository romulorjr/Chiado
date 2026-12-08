import type { ReactNode } from "react";
import type { Categoria } from "@/lib/tipos";

const DESENHOS: Record<Categoria, ReactNode> = {
  MPB: (<><rect x="2" y="5" width="20" height="14" rx="1"/><path d="M12 6.8l8 5.2-8 5.2-8-5.2z"/><circle cx="12" cy="12" r="2.8"/><path d="M9.4 11.2c1.8-.3 3.7.3 5 1.6"/></>),
  Pagode: (<><ellipse cx="12" cy="8.5" rx="10.5" ry="5.5"/><path d="M1.5 8.5v7c0 3 4.7 5.5 10.5 5.5s10.5-2.5 10.5-5.5v-7"/><g strokeWidth="1.1"><ellipse cx="5.2" cy="15.1" rx="1.8" ry="0.9"/><ellipse cx="5.2" cy="17.1" rx="1.8" ry="0.9"/><ellipse cx="12" cy="16.5" rx="2.4" ry="0.9"/><ellipse cx="12" cy="18.5" rx="2.4" ry="0.9"/><ellipse cx="18.8" cy="15.1" rx="1.8" ry="0.9"/><ellipse cx="18.8" cy="17.1" rx="1.8" ry="0.9"/></g></>),
  Sertanejo: (<><path d="M7 14.5L8.2 7c.3-1.6 1.8-2 3.8-.8 2-1.2 3.5-.8 3.8.8L17 14.5M7.5 11.8c3 1 6 1 9 0"/><path d="M1.5 11c1 2 2.8 3.5 5.5 3.5 3 1.2 7 1.2 10 0 2.7 0 4.5-1.5 5.5-3.5 0 5-4.5 7.5-10.5 7.5S1.5 16 1.5 11z"/></>),
  Funk: (<><path d="M4 2c0 6 4 10.5 8 11.5C16 12.5 20 8 20 2" strokeWidth="2.6" strokeDasharray="2.2 2.6"/><circle cx="12" cy="18" r="4.5"/><path d="M13.5 16.5h-2a1 1 0 000 2h1a1 1 0 010 2h-2M12 15.4v1.1M12 20.5v1.1"/></>),
  Trap: (<><rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="7" r="2"/><circle cx="12" cy="15.5" r="4.5"/><circle cx="12" cy="15.5" r="1.3"/></>),
  Pop: (<><path d="M4 16v-4a8 8 0 0116 0v4"/><rect x="2.5" y="14" width="5" height="7.500" rx="2"/><rect x="16.500" y="14" width="5" height="7.500" rx="2"/></>),
};

export default function IconeCategoria({ categoria }: { categoria: Categoria }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {DESENHOS[categoria]}
    </svg>
  );
}
