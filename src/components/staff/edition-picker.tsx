"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { editionLabel } from "@/lib/format";

type Opt = { number: number; title: string };

/**
 * Seletor de edição no canto do painel.
 * Dentro de uma edição (/equipe/3/checkin) troca só o número e mantém a aba;
 * "Todas" leva pro painel geral com o consolidado.
 */
export function EditionPicker({ editions }: { editions: Opt[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();

  const m = path.match(/^\/equipe\/(\d+)(\/.*)?$/);
  const current = m ? m[1] : sp.get("edicao") ?? String(editions[0]?.number ?? "todas");

  function go(v: string) {
    if (v === "todas") return router.push("/equipe?edicao=todas");
    if (m) return router.push(`/equipe/${v}${m[2] ?? ""}`);
    router.push(`/equipe?edicao=${v}`);
  }

  return (
    <label className="relative flex items-center">
      <span className="sr-only">Edição</span>
      <select
        value={current}
        onChange={(e) => go(e.target.value)}
        className="h-10 max-w-[46vw] appearance-none truncate rounded-full border border-line bg-white pl-4 pr-9 text-[14px] font-medium text-ink shadow-[0_6px_18px_-12px_rgb(11_31_69/0.5)] transition-colors hover:border-accent/50 focus:border-accent focus:outline-none sm:max-w-none"
      >
        {editions.map((e) => (
          <option key={e.number} value={String(e.number)}>
            {editionLabel(e.number)} · {e.title}
          </option>
        ))}
        <option value="todas">Todas as edições</option>
      </select>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3 size-4 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="m6 9 6 6 6-6" />
      </svg>
    </label>
  );
}
