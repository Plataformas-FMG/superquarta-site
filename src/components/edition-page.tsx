import Image from "next/image";
import Link from "next/link";
import type { Edition, PublicConfirmed, PublicSponsor } from "@/lib/types";
import { editionLabel, fmtDay, fmtMonthName, fmtTime, fmtWeekday } from "@/lib/format";
import { nowMs } from "@/lib/format";
import { RsvpForm } from "@/components/rsvp-form";
import { StickyCta } from "@/components/sticky-cta";
import {
  IconArrowRight, IconCalendar, IconClock, IconInstagram, IconMic, IconNavigation, IconPin, IconUsers,
} from "@/components/icons";

type Props = { edition: Edition; sponsors: PublicSponsor[]; confirmed: PublicConfirmed[] };

function SectionTitle({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <h2 id={id} className="mb-6 flex items-center gap-4 text-[13px] font-extrabold uppercase tracking-[0.32em] text-gold">
      <span className="shrink-0">{children}</span>
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent" />
    </h2>
  );
}

function Ribbon({ text }: { text: string }) {
  const items = Array.from({ length: 10 }, (_, i) => (
    <span key={i} className="flex items-center gap-6 pr-6">
      {text}
      <span aria-hidden className="size-1.5 rounded-full bg-navy-950/70" />
    </span>
  ));
  return (
    <div aria-hidden className="relative -mx-6 -rotate-[4deg] overflow-hidden bg-gradient-to-r from-gold-deep via-gold to-[#ffe08a] py-2.5 shadow-[0_10px_30px_-10px_rgb(245_193_79/0.6)]">
      <div className="ribbon-track flex w-max whitespace-nowrap text-[13px] font-extrabold uppercase tracking-[0.28em] text-navy-950">
        {items}
        {items}
      </div>
    </div>
  );
}

export function EditionPage({ edition: e, sponsors, confirmed }: Props) {
  const now = nowMs();
  const end = new Date(e.ends_at ?? e.starts_at).getTime() + 6 * 3600_000;
  const isPast = end < now;
  const canRsvp = e.rsvp_open && !isPast;
  const mapsQ = encodeURIComponent(e.maps_query || e.address || e.venue_name || "");
  const tiers = Array.from(
    sponsors.reduce((m, s) => m.set(s.tier_label || "Apoio", [...(m.get(s.tier_label || "Apoio") ?? []), s]), new Map<string, PublicSponsor[]>()),
  );
  const firstBatch = confirmed.slice(0, 15);
  const rest = confirmed.slice(15);

  return (
    <main className="relative">
      {/* ============ HERO ============ */}
      <section id="topo" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden">
        <Image
          src={e.cover_image || "/img/deck-lagoa.jpg"} alt="Deck com piscina e vista para a Lagoa da Conceição"
          fill priority sizes="100vw" quality={75} className="-z-20 object-cover object-[50%_72%]"
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(4_10_34/0.55)_0%,rgb(4_10_34/0.05)_28%,rgb(4_10_34/0.35)_52%,rgb(4_10_34/0.96)_78%,#040a22_100%)]" />

        <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 pt-[max(18px,env(safe-area-inset-top))]">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.3em] text-white/90">Floripa Mil Grau</span>
          <span className="rounded-full border border-white/30 bg-navy-950/40 px-3 py-1 text-[12px] font-bold tracking-wider text-white backdrop-blur-sm">
            Edição {editionLabel(e.number)}
          </span>
        </header>

        <div className="mx-auto mt-6 w-full max-w-5xl px-5">
          <h1 className="rise mx-auto w-[86%] max-w-[480px]">
            <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} priority sizes="(max-width: 600px) 86vw, 480px" className="h-auto w-full drop-shadow-[0_14px_30px_rgb(4_10_34/0.55)]" />
          </h1>
          <div className="rise rise-2 mt-5">
            <Ribbon text={e.title} />
          </div>
        </div>

        <div className="mx-auto mt-auto w-full max-w-5xl px-5 pb-10 pt-16">
          <div className="rise rise-3">
            <dl className="space-y-3.5 md:flex md:gap-12 md:space-y-0 md:whitespace-nowrap">
              <div className="flex items-center gap-3.5">
                <IconCalendar size={26} className="shrink-0 text-gold" />
                <div>
                  <dt className="sr-only">Data</dt>
                  <dd className="text-[22px] font-black uppercase leading-none tracking-tight">
                    {fmtDay(e.starts_at)} de {fmtMonthName(e.starts_at)}
                  </dd>
                  <dd className="mt-1 text-[12px] font-semibold uppercase tracking-[0.25em] text-mist">{fmtWeekday(e.starts_at)}</dd>
                </div>
              </div>
              <div className="flex items-center gap-3.5">
                <IconClock size={26} className="shrink-0 text-gold" />
                <div>
                  <dt className="sr-only">Horário</dt>
                  <dd className="text-[22px] font-black uppercase leading-none">A partir das {fmtTime(e.starts_at)}</dd>
                </div>
              </div>
              {e.venue_name && (
                <div className="flex items-center gap-3.5">
                  <IconPin size={26} className="shrink-0 text-gold" />
                  <div>
                    <dt className="sr-only">Local</dt>
                    <dd className="text-[22px] font-black uppercase leading-none">{e.venue_name.replace(/^Mansão\s+/i, "")}</dd>
                    <dd className="mt-1 text-[12px] font-semibold uppercase tracking-[0.25em] text-mist">
                      {/^Mansão/i.test(e.venue_name) ? "Mansão · Lagoa da Conceição" : "Florianópolis"}
                    </dd>
                  </div>
                </div>
              )}
            </dl>

            <div className="mt-8 md:w-[360px]">
              {canRsvp ? (
                <a href="#confirmar" className="group flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-blue text-lg font-extrabold text-white shadow-[0_14px_32px_-10px_rgb(31_143_255/0.95)] transition-[transform,background-color] duration-200 hover:bg-blue-strong active:scale-[0.98]">
                  Confirmar presença
                  <IconArrowRight size={22} className="transition-transform duration-300 group-hover:translate-x-1" />
                </a>
              ) : (
                <p className="rounded-2xl border border-white/20 bg-navy-900/70 p-4 text-center font-bold">
                  {isPast ? "Essa edição já rolou. Fica de olho na próxima!" : "Confirmações encerradas."}
                </p>
              )}
              {confirmed.length > 0 && (
                <a href="#confirmados" className="mt-3 flex items-center justify-center gap-2 text-[15px] font-semibold text-mist hover:text-white">
                  <IconUsers size={18} /> <span className="tabular">{confirmed.length}</span> já confirmaram
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ============ SOBRE + PROGRAMAÇÃO ============ */}
      <section className="mx-auto max-w-5xl px-5 pt-14 md:grid md:grid-cols-[1fr_1.1fr] md:gap-16 md:pt-24">
        <div>
          <p className="text-[26px] font-extrabold leading-[1.15] tracking-tight md:text-4xl">
            Encontro de <span className="text-blue-soft">negócios, networking e conexões</span> entre empresários e lideranças da Grande Florianópolis.
          </p>
          <p className="mt-4 text-[17px] leading-relaxed text-mist">
            Toda segunda quarta-feira do mês, o Floripa Mil Grau junta quem faz a Ilha andar. Almoço bom, conversa franca e aquele after que ninguém quer perder.
          </p>
          <p className="mt-6 rounded-2xl border border-gold/40 bg-gold/[0.07] p-4 text-[15px] font-semibold leading-snug text-[#ffe3a3]">
            Credenciamento obrigatório: só entra quem tá na lista.
          </p>
        </div>

        <div className="mt-14 md:mt-0">
          <SectionTitle>Programação</SectionTitle>
          <ol className="divide-y divide-white/10">
            {e.schedule.map((s, i) => (
              <li key={i} className="grid grid-cols-[6.5rem_1fr] gap-4 py-4 first:pt-0">
                <span className="pt-0.5 text-[15px] font-black uppercase leading-tight text-gold">{s.time}</span>
                <div>
                  <p className="text-[18px] font-bold leading-snug">{s.title}</p>
                  {s.detail && <p className="mt-1 text-[15px] leading-snug text-mist">{s.detail}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ============ PALESTRANTE ============ */}
      {e.speaker_name && (
        <section className="mx-auto max-w-5xl px-5 pt-16 md:pt-24">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-strong via-[#0a4fb8] to-navy-800 p-6 shadow-[0_30px_60px_-30px_rgb(11_111_224/0.8)] sm:p-10">
            <IconMic size={160} strokeWidth={1.2} className="pointer-events-none absolute -bottom-6 -right-8 text-white/10" />
            <p className="flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-[0.3em] text-gold">
              Palestra {e.schedule.find((s) => /palestra/i.test(s.title))?.time ? `· ${e.schedule.find((s) => /palestra/i.test(s.title))?.time}` : ""}
            </p>
            <h2 className="mt-3 text-[40px] font-black uppercase leading-[0.95] tracking-tight sm:text-6xl">{e.speaker_name}</h2>
            {e.speaker_role && <p className="mt-2 text-lg font-semibold text-blue-soft">{e.speaker_role}</p>}
            {e.speaker_topic && <p className="mt-5 max-w-xl text-[19px] font-semibold leading-snug text-white/95">{e.speaker_topic}</p>}
          </div>
        </section>
      )}

      {/* ============ FOTOS ============ */}
      <section className="pt-16 md:pt-24" aria-label="Fotos da Super Quarta">
        <div className="mx-auto max-w-5xl px-5">
          <SectionTitle>Como é a Super Quarta</SectionTitle>
        </div>
        <div className="mx-auto flex max-w-5xl snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:grid md:grid-cols-4 md:overflow-visible">
          {[
            ["/img/networking-1.jpg", "Convidados conversando no deck"],
            ["/img/mansao.jpg", "Networking em frente à mansão"],
            ["/img/vista-lagoa.jpg", "Vista da Lagoa da Conceição e das dunas"],
            ["/img/equipe-deck.jpg", "Equipe Floripa Mil Grau no deck"],
          ].map(([src, alt]) => (
            <div key={src} className="relative aspect-[3/4] w-[72%] shrink-0 snap-start overflow-hidden rounded-2xl bg-navy-800 md:w-auto">
              <Image src={src} alt={alt} fill sizes="(max-width: 768px) 72vw, 25vw" quality={70} className="object-cover" />
            </div>
          ))}
        </div>
      </section>

      {/* ============ LOCAL ============ */}
      <section className="mx-auto max-w-5xl px-5 pt-16 md:pt-24" aria-labelledby="local">
        <SectionTitle id="local">Como chegar</SectionTitle>
        <div className="md:grid md:grid-cols-2 md:gap-10">
          <div>
            <p className="text-[26px] font-black uppercase leading-tight">{e.venue_name}</p>
            {e.address && <p className="mt-2 text-[17px] leading-snug text-mist">{e.address}</p>}
            {e.access_notes && (
              <p className="mt-5 flex gap-3 rounded-2xl border border-gold/40 bg-gold/[0.07] p-4 text-[16px] font-semibold leading-snug text-[#ffe3a3]">
                <IconNavigation size={20} className="mt-0.5 shrink-0 text-gold" />
                {e.access_notes}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQ}`} target="_blank" rel="noopener noreferrer"
                className="flex h-14 items-center justify-center gap-2 rounded-xl bg-white text-[16px] font-extrabold text-navy-950 active:scale-[0.98]">
                <IconPin size={20} /> Google Maps
              </a>
              <a href={`https://waze.com/ul?q=${mapsQ}&navigate=yes`} target="_blank" rel="noopener noreferrer"
                className="flex h-14 items-center justify-center gap-2 rounded-xl border border-white/25 text-[16px] font-extrabold text-white active:scale-[0.98]">
                <IconNavigation size={20} /> Waze
              </a>
            </div>
          </div>
          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-navy-800 md:mt-0">
            <iframe
              title={`Mapa: ${e.venue_name ?? "local do evento"}`}
              src={`https://www.google.com/maps?q=${mapsQ}&output=embed`}
              loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              className="aspect-[4/3] h-auto w-full border-0 [filter:saturate(0.85)]"
            />
          </div>
        </div>
      </section>

      {/* ============ PATROCINADORES ============ */}
      {tiers.length > 0 && (
        <section className="mx-auto max-w-5xl px-5 pt-16 md:pt-24">
          <SectionTitle>Quem faz acontecer</SectionTitle>
          <div className="space-y-8">
            {tiers.map(([label, list]) => (
              <div key={label}>
                <h3 className="mb-3 text-[12px] font-bold uppercase tracking-[0.28em] text-mist">{label}</h3>
                <ul className={`grid gap-3 ${list.some((s) => s.tier === "super") ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}>
                  {list.map((s) => {
                    const inner = s.logo_url ? (
                      <Image src={s.logo_url} alt={s.name} width={360} height={120} className={`h-auto w-auto object-contain ${s.tier === "super" ? "max-h-20" : "max-h-12"}`} />
                    ) : (
                      <span className={`text-center font-black uppercase leading-tight tracking-tight ${s.tier === "super" ? "text-2xl" : "text-[17px]"}`}>{s.name}</span>
                    );
                    return (
                      <li key={s.id}>
                        {s.url ? (
                          <a href={s.url} target="_blank" rel="noopener noreferrer" className={`flex items-center justify-center rounded-2xl border border-white/10 bg-navy-900 px-4 ${s.tier === "super" ? "h-32" : "h-24"}`}>{inner}</a>
                        ) : (
                          <div className={`flex items-center justify-center rounded-2xl border border-white/10 bg-navy-900 px-4 ${s.tier === "super" ? "h-32" : "h-24"}`}>{inner}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ============ CONFIRMADOS ============ */}
      <section id="confirmados" className="mx-auto max-w-5xl scroll-mt-6 px-5 pt-16 md:pt-24">
        <SectionTitle>Quem já confirmou</SectionTitle>
        {confirmed.length === 0 ? (
          <p className="text-[17px] text-mist">Ninguém ainda. Bora ser o primeiro?</p>
        ) : (
          <>
            <p className="mb-5 text-[17px] text-mist">
              <strong className="tabular text-2xl font-black text-white">{confirmed.length}</strong> pessoas na lista. Olha quem vai estar lá:
            </p>
            <ol className="grid gap-x-8 sm:grid-cols-2">
              {firstBatch.map((p, i) => (
                <li key={i} className="flex items-baseline gap-3 border-b border-white/[0.08] py-3">
                  <span className="tabular w-7 shrink-0 text-right text-[13px] font-bold text-blue-soft/70">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block font-bold leading-snug">{p.full_name}</span>
                    {p.company && <span className="block truncate text-[14px] text-mist">{p.company}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {rest.length > 0 && (
              <details className="group mt-1">
                <summary className="flex h-12 cursor-pointer list-none items-center justify-center rounded-xl border border-white/15 text-[15px] font-bold text-white group-open:hidden">
                  Ver todos os {confirmed.length}
                </summary>
                <ol start={16} className="grid gap-x-8 sm:grid-cols-2">
                  {rest.map((p, i) => (
                    <li key={i} className="flex items-baseline gap-3 border-b border-white/[0.08] py-3">
                      <span className="tabular w-7 shrink-0 text-right text-[13px] font-bold text-blue-soft/70">{i + 16}</span>
                      <span className="min-w-0">
                        <span className="block font-bold leading-snug">{p.full_name}</span>
                        {p.company && <span className="block truncate text-[14px] text-mist">{p.company}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </>
        )}
      </section>

      {/* ============ FORMULÁRIO ============ */}
      {canRsvp && (
        <section id="confirmar" className="mx-auto max-w-xl scroll-mt-4 px-4 pt-16 md:pt-24">
          <div className="px-1">
            <h2 className="text-[34px] font-black uppercase leading-[0.95] tracking-tight sm:text-5xl">
              Confirmar <span className="text-blue">presença</span>
            </h2>
            <p className="mt-3 text-[17px] leading-snug text-mist">
              Leva um minutinho, ô querido. Só entra quem tá na lista, então confirma aqui pra garantir teu nome no credenciamento.
            </p>
          </div>
          <div className="mt-6">
            <RsvpForm editionId={e.id} editionSlug={e.slug} editionNumber={e.number} open={canRsvp} />
          </div>
        </section>
      )}

      {/* ============ COLABORE ============ */}
      {e.contribution_note && (
        <section className="mx-auto max-w-xl px-5 pt-14">
          <div className="rounded-2xl border border-white/10 bg-navy-900 p-5">
            <p className="text-[13px] font-extrabold uppercase tracking-[0.3em] text-gold">Pix da raça</p>
            <p className="mt-2 text-[17px] font-semibold leading-snug">{e.contribution_note}</p>
          </div>
        </section>
      )}

      <footer className="mx-auto mt-20 max-w-5xl border-t border-white/10 px-5 pb-32 pt-8 text-[14px] text-mist md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p>
            <strong className="font-extrabold text-white">Super Quarta</strong> é um evento do Floripa Mil Grau.
          </p>
          <div className="flex items-center gap-5">
            <a href="https://instagram.com/floripamilgrau" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-semibold hover:text-white">
              <IconInstagram size={18} /> @floripamilgrau
            </a>
            <Link href="/edicoes" className="font-semibold hover:text-white">Edições</Link>
            <Link href="/equipe" className="font-semibold hover:text-white">Equipe</Link>
          </div>
        </div>
      </footer>

      {canRsvp && <StickyCta />}
    </main>
  );
}
