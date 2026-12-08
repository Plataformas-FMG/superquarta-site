"use client";

import { useMemo, useState } from "react";
import type { ClubMember } from "@/lib/club";
import { firstName, stripAccents } from "@/lib/format";
import { Avatar } from "@/components/club/avatar";
import { IconInstagram, IconSearch, IconWhatsApp } from "@/components/icons";

type Me = { full_name: string; company: string | null };

export function MemberList({ members, me, editionLabel }: { members: ClubMember[]; me: Me; editionLabel: string }) {
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const term = stripAccents(q.trim());
    if (!term) return members;
    return members.filter((m) => {
      const hay = stripAccents(`${m.full_name} ${m.company ?? ""} ${m.job_title ?? ""} ${m.bio ?? ""}`);
      return term.split(/\s+/).every((t) => hay.includes(t));
    });
  }, [members, q]);

  const hello = (m: ClubMember) =>
    `Oi, ${firstName(m.full_name)}! Aqui é ${firstName(me.full_name)}${me.company ? `, da ${me.company}` : ""}. ` +
    `Te vi no clube da Super Quarta ${editionLabel} 🔵`;

  return (
    <div>
      {members.length > 6 && (
        <div className="relative">
          <IconSearch size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mist" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, empresa ou área" type="search"
            className="h-14 w-full rounded-2xl border border-white/15 bg-navy-900/70 pl-12 pr-4 text-[16px] text-white placeholder:text-mist/70 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/25"
          />
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {shown.map((m) => {
          const wa = m.whatsapp?.replace(/\D/g, "");
          const ig = m.instagram?.replace(/^@/, "");
          return (
            <li key={m.id} className={`rounded-2xl border p-4 ${m.is_me ? "border-gold/40 bg-gold/[0.06]" : "border-white/10 bg-navy-900/60"}`}>
              <div className="flex items-start gap-3.5">
                <Avatar name={m.full_name} src={m.photo} size={60} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[17px] font-extrabold leading-tight">
                    {m.full_name}
                    {m.is_me && <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-extrabold uppercase text-navy-950">Tu</span>}
                    {m.kind === "equipe" && <span className="rounded-md border border-blue-soft/40 px-1.5 py-0.5 text-[11px] font-bold uppercase text-blue-soft">Equipe</span>}
                  </p>
                  {(m.job_title || m.company) && (
                    <p className="mt-1 text-[14px] font-semibold leading-snug text-mist">
                      {[m.job_title, m.company].filter(Boolean).join(" · ")}
                    </p>
                  )}
                  {m.bio && <p className="mt-2 text-[15px] leading-snug text-white/90">{m.bio}</p>}
                </div>
              </div>
              {!m.is_me && (wa || ig) && (
                <div className="mt-3.5 flex gap-2">
                  {wa && (
                    <a href={`https://wa.me/${wa}?text=${encodeURIComponent(hello(m))}`} target="_blank" rel="noopener noreferrer"
                      className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#25d366] text-[15px] font-extrabold text-[#062b16] active:scale-[0.98]">
                      <IconWhatsApp size={20} /> Chamar no WhatsApp
                    </a>
                  )}
                  {ig && (
                    <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" aria-label={`Instagram de ${m.full_name}`}
                      className={`flex h-12 items-center justify-center gap-2 rounded-xl border border-white/20 text-[15px] font-bold text-white active:scale-[0.98] ${wa ? "w-12 shrink-0" : "flex-1"}`}>
                      <IconInstagram size={20} /> {!wa && <>@{ig}</>}
                    </a>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="rounded-2xl border border-white/10 p-6 text-center text-mist">
            {members.length ? "Ninguém com esse nome por aqui." : "Ainda não tem ninguém confirmado nessa edição."}
          </li>
        )}
      </ul>
    </div>
  );
}
