"use client";

import { useEffect, useRef, useState } from "react";

export type InviterItem = { name: string; conf: number; pres: number; guests: { name: string; company: string | null; present: boolean }[] };

/** Ranking "quem mais convidou". Passar o mouse (PC) ou tocar (celular) no nome abre a lista de convidados dessa pessoa. */
export function InviterRanking({ items }: { items: InviterItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const ref = useRef<HTMLOListElement>(null);
  const max = items[0]?.conf ?? 1;

  // toque fora fecha
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <ol ref={ref} className="mt-4 space-y-3.5 rounded-[28px] border border-line bg-white p-5 shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]">
      {items.map((v) => {
        const shown = open === v.name || hover === v.name;
        return (
          <li key={v.name} className="relative"
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(v.name)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}>
            <button type="button" onClick={() => setOpen(open === v.name ? null : v.name)} aria-expanded={shown} className="block w-full text-left">
              <span className="flex items-baseline justify-between gap-3 text-[15px]">
                <span className="truncate font-medium underline decoration-line decoration-dotted underline-offset-4">{v.name}</span>
                <span className="tabular shrink-0 text-ink-soft">
                  <strong className="font-semibold text-ink">{v.conf}</strong>
                  {v.pres > 0 && <> · {v.pres} foram</>}
                </span>
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-paper">
                <span className="block h-full rounded-full bg-sky-700" style={{ width: `${(v.conf / max) * 100}%` }} />
              </span>
            </button>
            {shown && (
              <div className="absolute inset-x-0 top-full z-20 pt-2">
                <ul className="max-h-72 overflow-y-auto rounded-2xl border border-line bg-white p-2 text-[14px] shadow-[0_24px_50px_-20px_rgb(11_31_69/0.45)]">
                  <li className="px-3 pb-1.5 pt-1 text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Convidados de {v.name}</li>
                  {v.guests.map((g, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-3 rounded-xl px-3 py-1.5 hover:bg-paper">
                      <span className="min-w-0">
                        <span className="font-medium">{g.name}</span>
                        {g.company && <span className="text-ink-soft"> · {g.company}</span>}
                      </span>
                      {g.present && <span className="shrink-0 text-[12px] font-medium text-[#0f7a55]">foi</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
