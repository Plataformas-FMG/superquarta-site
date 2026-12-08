"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function EditionTabs({ n }: { n: number }) {
  const path = usePathname();
  const tabs = [
    ["Convidados", `/equipe/${n}`],
    ["Check-in", `/equipe/${n}/checkin`],
    ["Envio manual", `/equipe/${n}/envio`],
    ["Custos", `/equipe/${n}/custos`],
    ["Exportar", `/equipe/${n}/exportar`],
  ];
  return (
    <nav className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none]">
      <div className="inline-flex gap-1 rounded-full border border-line bg-white p-1 shadow-[0_10px_30px_-22px_rgb(11_31_69/0.6)]">
        {tabs.map(([label, href]) => {
          const active = path === href;
          return (
            <Link
              key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium transition-colors ${
                active ? "bg-sky-950 text-white" : "text-ink-soft hover:bg-paper hover:text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
