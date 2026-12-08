"use client";

import { useState } from "react";
import { IconCheck, IconCopy, IconWhatsApp } from "@/components/icons";

export function CopyBox({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }
  return (
    <div className="mt-3">
      <pre className="max-h-[50svh] overflow-auto whitespace-pre-wrap rounded-xl border border-[#dbe3f3] bg-white p-4 font-sans text-[14px] leading-relaxed">{text}</pre>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={copy} className="flex h-14 items-center justify-center gap-2 rounded-xl bg-navy-950 text-[16px] font-extrabold text-white active:scale-[0.98]">
          {copied ? <><IconCheck size={20} /> Copiado</> : <><IconCopy size={20} /> Copiar</>}
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
          className="flex h-14 items-center justify-center gap-2 rounded-xl bg-[#25d366] text-[16px] font-extrabold text-[#062b16] active:scale-[0.98]">
          <IconWhatsApp size={20} /> Enviar
        </a>
      </div>
    </div>
  );
}
