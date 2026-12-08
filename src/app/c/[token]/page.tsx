import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase/admin";
import type { Edition } from "@/lib/types";
import { editionLabel, firstName, fmtDateLong, fmtTime } from "@/lib/format";
import { MANUAL_SENDER } from "@/lib/site";
import { IconCheck, IconNavigation, IconUsers, IconWhatsApp } from "@/components/icons";

export const metadata: Metadata = { title: "Sua presença na Super Quarta", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Row = {
  status: string;
  edition_id: string;
  person: { full_name: string } | null;
  edition: Edition | null;
};
type Guest = { person: { full_name: string; company: string | null; job_title: string | null } | null };

/** Página pessoal de quem está na lista. Link: /c/<código>. Sem login; o código é o acesso. */
export default async function PersonalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{16}$/.test(token)) notFound();

  const db = adminClient();
  const { data } = await db
    .from("rsvps")
    .select("status, edition_id, person:people(full_name), edition:editions(*)")
    .eq("access_token", token)
    .maybeSingle();
  const r = data as unknown as Row | null;
  if (!r?.edition || !r.person) notFound();
  const e = r.edition;
  const name = firstName(r.person.full_name);
  const ok = r.status === "confirmado";

  let list: Guest["person"][] = [];
  if (ok) {
    const { data: g } = await db
      .from("rsvps")
      .select("person:people(full_name, company, job_title)")
      .eq("edition_id", r.edition_id).eq("status", "confirmado").eq("kind", "convidado")
      .limit(2000);
    list = ((g ?? []) as unknown as Guest[])
      .map((x) => x.person)
      .filter(Boolean)
      .sort((a, b) => a!.full_name.localeCompare(b!.full_name, "pt-BR"));
  }

  const q = encodeURIComponent(e.maps_query || e.address || e.venue_name || "");
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${q}`;
  const wazeUrl = `https://waze.com/ul?q=${q}&navigate=yes`;

  return (
    <main className="min-h-svh bg-paper text-ink">
      <section className="relative isolate overflow-hidden text-white">
        <Image src="/img/deck-lagoa.jpg" alt="" fill priority sizes="100vw" quality={75} className="-z-20 object-cover object-bottom" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0b1f45_0%,rgb(18_48_106/0.94)_40%,rgb(28_70_140/0.7)_75%,rgb(11_31_69/0.85)_100%)]" />
        <div className="mx-auto max-w-md px-5 pb-12 pt-[max(40px,env(safe-area-inset-top))] text-center">
          <Image src="/img/logo-fmg.png" alt="Floripa Mil Grau" width={900} height={329} className="mx-auto h-auto w-24" />
          {ok && (
            <div className="pop mx-auto mt-8 grid size-20 place-items-center rounded-full bg-white text-sky-950 shadow-[0_18px_40px_-12px_rgb(6_18_48/0.6)]">
              <IconCheck size={40} strokeWidth={2.6} />
            </div>
          )}
          <h1 className="mt-7 text-[32px] font-medium leading-[1.08] tracking-[-0.02em]">
            Olá, <span className="accent-serif text-accent-light">{name}</span>!
          </h1>
          <p className="mx-auto mt-4 max-w-sm text-[17px] leading-relaxed text-white/90">
            {ok ? (
              <>Você está <strong className="font-semibold text-white">confirmado</strong> para a Super Quarta {e.title}.</>
            ) : r.status === "aguardando" ? (
              <>Seu pedido para a Super Quarta {e.title} ainda está em análise. A gente avisa por aqui.</>
            ) : (
              <>Dessa vez seu nome não está na lista da Super Quarta {e.title}.</>
            )}
          </p>
          {ok && (
            <p className="mt-3 text-[15px] text-white/80">
              {editionLabel(e.number)} · {fmtDateLong(e.starts_at)}, a partir das {fmtTime(e.starts_at)}
            </p>
          )}
        </div>
      </section>

      {ok && (
        <section className="mx-auto max-w-2xl px-5 pt-10" aria-labelledby="chegar">
          <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">Como chegar</p>
          <h2 id="chegar" className="mt-2 text-[28px] font-medium leading-[1.1] tracking-[-0.02em]">{e.venue_name ?? "Local"}</h2>
          {e.address && <p className="mt-1 text-[15px] text-ink-soft">{e.address}</p>}
          {e.access_notes && (
            <p className="mt-4 flex gap-3 rounded-2xl border border-line bg-white p-4 text-[15px] leading-snug">
              <IconNavigation size={20} className="mt-0.5 shrink-0 text-accent" />
              {e.access_notes}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-3">
            {[
              [mapsUrl, "/img/app-google-maps.png", "Google Maps"],
              [wazeUrl, "/img/app-waze.png", "Waze"],
            ].map(([href, icon, label]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                className="flex h-14 items-center justify-center gap-2.5 rounded-full border border-line bg-white text-[15px] font-medium transition-colors hover:border-accent/50 active:scale-[0.98]">
                <Image src={icon} alt="" width={28} height={28} className="size-7 rounded-md" />
                {label}
              </a>
            ))}
          </div>
        </section>
      )}

      {ok && list.length > 0 && (
        <section className="mx-auto max-w-2xl px-5 pt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">Lista de confirmados</p>
              <h2 className="mt-2 text-[28px] font-medium leading-[1.1] tracking-[-0.02em]">
                Quem vai estar <span className="accent-serif text-accent">lá</span>
              </h2>
            </div>
            <p className="flex items-center gap-2 text-[15px] text-ink-soft">
              <IconUsers size={18} className="text-accent" />
              <strong className="tabular text-xl font-semibold text-ink">{list.length}</strong> confirmados
            </p>
          </div>
          <ol className="mt-5 overflow-hidden rounded-[24px] border border-line bg-white">
            {list.map((p, i) => (
              <li key={i} className="border-b border-line/70 px-5 py-3 last:border-0">
                <span className="block font-medium leading-snug">{p!.full_name}</span>
                {(p!.company || p!.job_title) && (
                  <span className="block text-[14px] text-ink-soft">{[p!.company, p!.job_title].filter(Boolean).join(" · ")}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mx-auto max-w-2xl px-5 pb-20 pt-10">
        <a href={`https://wa.me/${MANUAL_SENDER.whatsapp}?text=${encodeURIComponent(`Oi! Sou ${r.person.full_name}, tenho uma dúvida sobre a Super Quarta ${editionLabel(e.number)}:`)}`}
          target="_blank" rel="noopener noreferrer"
          className="flex h-14 w-full items-center justify-center gap-3 rounded-full bg-[#25d366] text-[16px] font-medium text-[#062b16] active:scale-[0.98]">
          <IconWhatsApp size={22} /> Falar com a organização
        </a>
      </section>
    </main>
  );
}
