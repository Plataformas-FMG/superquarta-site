"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function EditionTabs({ n }: { n: number }) {
  const path = usePathname();
  const tabs = [
    ["Convidados", `/equipe/${n}`],
    ["Check-in", `/equipe/${n}/checkin`],
    ["Custos", `/equipe/${n}/custos`],
    ["Exportar", `/equipe/${n}/exportar`],
  ];
  return (
    <nav className="-mx-4 mt-2 flex overflow-x-auto px-4 [scrollbar-width:none]">
      {tabs.map(([label, href]) => {
        const active = path === href;
        return (
          <Link
            key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex h-12 shrink-0 items-center border-b-[3px] px-3.5 text-[15px] font-bold transition-colors ${
              active ? "border-blue text-ink" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
