"use client";

import { useEffect, useState } from "react";
import { IconArrowRight } from "@/components/icons";

/** Barra fixa no rodapé do celular: aparece depois do hero e some quando o formulário está na tela. */
export function StickyCta({ label = "Confirmar presença" }: { label?: string }) {
  const [heroGone, setHeroGone] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("topo");
    const form = document.getElementById("confirmar");
    const obs: IntersectionObserver[] = [];
    if (hero) {
      const o = new IntersectionObserver(([e]) => setHeroGone(!e.isIntersecting), { threshold: 0 });
      o.observe(hero);
      obs.push(o);
    }
    if (form) {
      const o = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { threshold: 0 });
      o.observe(form);
      obs.push(o);
    }
    return () => obs.forEach((o) => o.disconnect());
  }, []);

  const show = heroGone && !formVisible;

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
      }`}
      style={{ background: "linear-gradient(to top, rgb(246 248 251 / 0.97) 55%, rgb(246 248 251 / 0))" }}
    >
      <a
        href="#confirmar"
        tabIndex={show ? 0 : -1}
        className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-sky-950 text-[16px] font-medium text-white shadow-[0_12px_28px_-12px_rgb(11_31_69/0.8)] active:scale-[0.98]"
      >
        {label} <IconArrowRight size={20} />
      </a>
    </div>
  );
}
