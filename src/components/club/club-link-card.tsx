"use client";

import { useState } from "react";
import { IconCheck, IconCopy, IconWhatsApp } from "@/components/icons";

/** "Teu link do clube": copiar e mandar pra si mesmo no WhatsApp. */
export function ClubLinkCard({ link, phone, title = "Teu link do clube" }: { link: string; phone: string | null; title?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const t = document.createElement("textarea");
      t.value = link;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const wa = phone?.replace(/\D/g, "") ?? "";
  const text = `Meu link pessoal do clube da Super Quarta (não compartilhar): ${link}`;

  return (
    <div className="rounded-2xl border border-blue/40 bg-navy-900/80 p-4 text-left">
      <p className="text-[13px] font-extrabold uppercase tracking-[0.22em] text-gold">{title}</p>
      <p className="mt-2 text-[15px] leading-snug text-mist">
        É tua entrada no clube, sem senha: vê quem vai, põe foto e troca contato. Guarda ele e não passa adiante.
      </p>
      <p className="mt-3 select-all break-all rounded-xl bg-navy-950/80 px-3 py-2.5 font-mono text-[13px] text-blue-soft">{link}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={copy}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 text-[15px] font-extrabold text-white active:scale-[0.98]">
          {copied ? <><IconCheck size={18} /> Copiado</> : <><IconCopy size={18} /> Copiar</>}
        </button>
        <a href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#25d366] px-2 text-center text-[14px] font-extrabold leading-tight text-[#062b16] active:scale-[0.98]">
          <IconWhatsApp size={18} className="shrink-0" /> Mandar pra mim
        </a>
      </div>
    </div>
  );
}
