import Image from "next/image";
import Link from "next/link";
import type { Edition, PublicConfirmed, PublicSponsor } from "@/lib/types";
import { editionLabel, fmtDay, fmtMonthName, fmtTime, fmtWeekday, nowMs } from "@/lib/format";
import { orgWhatsAppLink } from "@/lib/site";
import { RsvpForm } from "@/components/rsvp-form";
import { StickyCta } from "@/components/sticky-cta";
import { IconArrowRight, IconInstagram, IconNavigation, IconPin, IconUsers, IconWhatsApp } from "@/components/icons";

type Props = { edition: Edition; sponsors: PublicSponsor[]; confirmed: PublicConfirmed[] };

/** Título de seção: sans leve com uma palavra em serifa itálica. */
function Heading({ before, accent, after, id, className = "" }: { before?: string; accent: string; after?: string; id?: string; className?: string }) {
  return (
    <h2 id={id} className={`text-[34px] font-medium leading-[1.08] tracking-[-0.02em] text-ink sm:text-5xl ${className}`}>
      {before && <>{before} </>}
      <span className="accent-serif text-accent">{accent}</span>
      {after && <> {after}</>}
    </h2>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-4 text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">{children}</p>;
}

/** Botão pílula com o círculo da seta, no estilo da referência. */
function PillLink({
  href, children, icon, variant = "glass", external,
}: { href: string; children: React.ReactNode; icon: React.ReactNode; variant?: "solid" | "glass" | "dark" | "outline"; external?: boolean }) {
  const styles = {
    solid: "bg-white text-sky-950 hover:bg-[#eef5ff]",
    glass: "glass text-white hover:bg-white/20",
    dark: "bg-sky-950 text-white hover:bg-sky-900",
    outline: "border border-line bg-white text-ink hover:border-accent/50",
  }[variant];
  const dot = {
    solid: "bg-sky-950 text-white",
    glass: "bg-white/90 text-sky-950",
    dark: "bg-white text-sky-950",
    outline: "bg-sky-950 text-white",
  }[variant];
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`group inline-flex h-14 items-center gap-3 rounded-full pl-2 pr-6 text-[15px] font-medium transition-[background-color,border-color,transform] duration-300 active:scale-[0.98] ${styles}`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-transform duration-300 group-hover:translate-x-0.5 ${dot}`}>{icon}</span>
      {children}
    </a>
  );
}

function Photo({ src, alt, className = "", sizes }: { src: string; alt: string; className?: string; sizes: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[28px] bg-line ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} quality={75} className="object-cover" />
    </div>
  );
}

export function EditionPage({ edition: e, sponsors, confirmed }: Props) {
  const now = nowMs();
  const end = new Date(e.ends_at ?? e.starts_at).getTime() + 6 * 3600_000;
  const isPast = end < now;
  const canRsvp = e.rsvp_open && !isPast;
  const mapsQ = encodeURIComponent(e.maps_query || e.address || e.venue_name || "");
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQ}`;
  const wazeUrl = `https://waze.com/ul?q=${mapsQ}&navigate=yes`;
  const waUrl = orgWhatsAppLink(`Oi! Vim pelo site da Super Quarta ${editionLabel(e.number)} e queria tirar uma dúvida:`);

  const main = sponsors.filter((s) => s.tier === "super");
  const supporters = sponsors.filter((s) => s.tier !== "super");
  const talkTime = e.schedule.find((s) => /palestra/i.test(s.title))?.time;

  return (
    <main className="relative bg-paper text-ink">
      {/* ============ PRIMEIRA TELA: céu + deck ============ */}
      <section id="topo" className="relative isolate flex min-h-[100svh] flex-col overflow-hidden text-white">
        <Image
          src={e.cover_image || "/img/deck-lagoa.jpg"} alt="Deck com piscina e vista para a Lagoa da Conceição"
          fill priority sizes="(max-width: 767px) 100vw, 1px" quality={80} className="-z-20 object-cover object-bottom md:hidden"
        />
        <Image
          src="/img/lagoa-panorama.jpg" alt="Vista da Lagoa da Conceição a partir do mirante"
          fill priority sizes="(min-width: 768px) 100vw, 1px" quality={80} className="-z-20 hidden object-cover object-[50%_75%] md:block"
        />
        {/* céu: azul profundo no topo, abrindo até a foto; embaixo dissolve no fundo claro */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0b1f45_0%,rgb(18_48_106/0.94)_30%,rgb(28_70_140/0.7)_55%,rgb(36_87_166/0.15)_74%,rgb(246_248_251/0)_88%,#f6f8fb_100%)] md:bg-[linear-gradient(180deg,#0b1f45_0%,rgb(18_48_106/0.88)_35%,rgb(18_48_106/0.62)_62%,rgb(11_31_69/0.35)_86%,#f6f8fb_100%)]" />

        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-[max(18px,env(safe-area-inset-top))] sm:px-8">
          <Image src="/img/logo-fmg.png" alt="Floripa Mil Grau" width={900} height={329} priority className="h-9 w-auto sm:h-11" />
          <a href={waUrl} target="_blank" rel="noopener noreferrer" aria-label="Falar com a organização no WhatsApp" title="Falar com a organização"
            className="glass glass-sky grid size-11 place-items-center rounded-full text-white transition-colors hover:bg-white/20">
            <IconWhatsApp size={20} />
          </a>
        </header>

        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-start px-5 pb-8 pt-8 text-center md:justify-center md:pb-6 md:pt-4">
          <p className="rise glass rounded-full px-3.5 py-1 text-[10px] font-medium uppercase tracking-[0.2em] sm:text-[11px]">
            Edição {editionLabel(e.number)} · {e.title}
          </p>

          <h1 className="rise rise-2 mt-5 w-[min(68vw,380px,38svh)]">
            <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} priority sizes="(max-width: 600px) 68vw, 380px" className="h-auto w-full drop-shadow-[0_18px_30px_rgb(6_18_48/0.45)]" />
          </h1>

          <p className="rise rise-2 mt-4 max-w-xl text-[21px] font-light sm:max-w-3xl leading-[1.25] tracking-[-0.01em] sm:text-[28px]">
            Negócios e conexões com a melhor vista da <span className="accent-serif text-accent-light">Lagoa</span>
          </p>

          <p className="rise rise-3 mt-4 text-[17px] font-medium sm:text-[18px]">
            {fmtWeekday(e.starts_at).replace(/^./, (c) => c.toUpperCase()).replace("-Feira", "-feira")}, {Number(fmtDay(e.starts_at))} de {fmtMonthName(e.starts_at)}
          </p>
          <p className="rise rise-3 mt-1 text-[14px] text-white/80 sm:text-[15px]">
            A partir das {fmtTime(e.starts_at)}{e.venue_name ? ` · ${e.venue_name}` : ""}
          </p>

          <div className="rise rise-3 mt-6 flex w-full flex-col items-center gap-3">
            {canRsvp ? (
              <PillLink href="#confirmar" variant="solid" icon={<IconArrowRight size={18} />}>
                Confirmar presença
              </PillLink>
            ) : (
              <p className="glass rounded-full px-6 py-3 text-[15px] font-medium">
                {isPast ? "Essa edição já rolou. Fica de olho na próxima!" : "Confirmações encerradas."}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2.5">
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="glass glass-sky inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium hover:bg-white/20">
                <IconPin size={17} /> Google Maps
              </a>
              <a href={wazeUrl} target="_blank" rel="noopener noreferrer" className="glass glass-sky inline-flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-medium hover:bg-white/20">
                <IconNavigation size={17} /> Waze
              </a>
            </div>
          </div>

          {/* patrocínio principal já na primeira tela */}
          {main[0] && (
            <div className="rise rise-3 mt-7 flex items-center gap-4 rounded-full bg-sky-950/80 py-2 pl-5 pr-6 shadow-[0_12px_40px_-12px_rgb(6_18_48/0.6)] backdrop-blur">
              <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-white/70 sm:text-[11px]">Patrocínio</span>
              {main[0].logo_url ? (
                <Image src={main[0].logo_url} alt={main[0].name} width={300} height={100} priority className="h-8 w-auto sm:h-9" />
              ) : (
                <span className="font-semibold">{main[0].name}</span>
              )}
            </div>
          )}
        </div>

      </section>

      {/* ============ SOBRE ============ */}
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 md:pt-28">
        <div className="md:grid md:grid-cols-[1.05fr_1fr] md:items-center md:gap-16">
          <div>
            <Eyebrow>Toda segunda quarta-feira do mês</Eyebrow>
            <Heading before="Se você não for, só você não" accent="vai" />
            <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-ink-soft sm:text-[17px]">
              Lideranças e decisores da região, a melhor vista da Lagoa, almoço assinado pela Trattoria Carbone e open bar.
              Sem formalidade e sem crachá: um clima leve, pra você ficar à vontade e as conexões acontecerem naturalmente.
            </p>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-2 md:mt-0 md:grid-cols-[1.4fr_1fr] md:gap-3">
            <Photo src="/img/conversa.jpg" alt="Convidados conversando no deck" className="aspect-[3/4] md:row-span-2 md:aspect-auto" sizes="(max-width: 768px) 33vw, 30vw" />
            <Photo src="/img/sol-mansao.jpg" alt="A mansão sob o sol" className="aspect-[3/4]" sizes="(max-width: 768px) 33vw, 20vw" />
            <Photo src="/img/deck-mirante.jpg" alt="Deck com vista" className="aspect-[3/4] md:aspect-square" sizes="(max-width: 768px) 33vw, 20vw" />
          </div>
        </div>
      </section>

      {/* ============ PROGRAMAÇÃO ============ */}
      <section className="mx-auto max-w-6xl px-5 pt-16 sm:px-8 md:pt-24">
        <div className="md:grid md:grid-cols-[1fr_1.4fr] md:gap-16">
          <div>
            <Eyebrow>Programação</Eyebrow>
            <h2 className="text-[28px] font-medium leading-[1.1] tracking-[-0.02em] sm:text-4xl">
              Do almoço ao <span className="accent-serif text-accent">pôr do sol</span>
            </h2>
          </div>
          <ol className="mt-6 overflow-hidden rounded-3xl border border-line bg-white md:mt-0">
            {e.schedule.map((s, i) => (
              <li key={i} className="grid grid-cols-[5.25rem_1fr] items-baseline gap-3 border-b border-line px-4 py-3.5 last:border-b-0 sm:grid-cols-[7rem_1fr] sm:px-6">
                <span className="text-[13px] font-semibold uppercase tracking-wide text-accent">{s.time}</span>
                <div className="min-w-0">
                  <p className="text-[15px] font-medium leading-snug sm:text-[16px]">{s.title}</p>
                  {s.detail && <p className="mt-0.5 text-[13px] leading-snug text-ink-soft sm:text-[14px]">{s.detail}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ============ PALESTRANTE ============ */}
      {e.speaker_name && (
        <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8 md:pt-20">
          <div className="relative isolate mx-auto flex aspect-[10/11] max-w-md flex-col justify-end overflow-hidden rounded-[28px] bg-sky-950 p-6 text-white sm:p-8 md:max-w-none md:aspect-[5/2] md:p-12">
            <div className="absolute inset-y-0 right-0 -z-20 w-full md:w-[44%]">
              <Image
                src={e.speaker_photo || "/img/lagoa-panorama.jpg"} alt={e.speaker_photo ? e.speaker_name : ""} fill
                sizes="(max-width: 768px) 100vw, 520px" quality={78}
                className="object-cover object-[50%_18%] md:object-[50%_22%]"
              />
            </div>
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_31_69/0)_30%,rgb(11_31_69/0.85)_68%,#0b1f45_100%)] md:bg-[linear-gradient(90deg,#0b1f45_0%,#0b1f45_56%,rgb(11_31_69/0)_72%)]" />
            <div className="md:max-w-[46%]">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-white/70">Palestra{talkTime ? ` · ${talkTime}` : ""}</p>
              <h2 className="mt-2 text-[32px] font-medium leading-[1.02] tracking-[-0.02em] sm:text-5xl">
                {e.speaker_name.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="accent-serif text-accent-light">{e.speaker_name.split(" ").slice(-1)}</span>
              </h2>
              {e.speaker_role && <p className="mt-2 text-[15px] text-white/80">{e.speaker_role}</p>}
              {e.speaker_topic && <p className="mt-3 text-[16px] font-light leading-snug sm:text-[18px]">{e.speaker_topic}</p>}
            </div>
          </div>
        </section>
      )}

      {/* ============ COMO CHEGAR ============ */}
      <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 md:pt-28" aria-labelledby="local">
        <div className="relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-[28px] p-6 text-white sm:aspect-[21/9] sm:p-10">
          <Image src="/img/como-chegar.jpg" alt="Vista da Lagoa da Conceição e das dunas a partir do mirante" fill sizes="(max-width: 1200px) 100vw, 1150px" quality={75} className="-z-20 object-cover object-[50%_60%]" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(11_31_69/0)_25%,rgb(11_31_69/0.55)_60%,rgb(11_31_69/0.92)_100%)]" />
          <p className="text-[12px] font-medium uppercase tracking-[0.28em] text-white/75">Como chegar</p>
          <h2 id="local" className="mt-2 text-[30px] font-medium leading-[1.05] tracking-[-0.02em] sm:text-5xl">
            {e.venue_name?.endsWith("Lagoa") ? (
              <>{e.venue_name.replace(/Lagoa$/, "")}<span className="accent-serif text-accent-light">Lagoa</span></>
            ) : (
              e.venue_name ?? "Local"
            )}
          </h2>
          {e.address && <p className="mt-2 max-w-md text-[14px] leading-snug text-white/85 sm:text-[16px]">{e.address}</p>}
        </div>
        {e.access_notes && (
          <p className="mt-4 flex gap-3 rounded-2xl border border-line bg-white p-4 text-[15px] leading-snug">
            <IconNavigation size={20} className="mt-0.5 shrink-0 text-accent" />
            {e.access_notes}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
          {[
            [mapsUrl, "/img/app-google-maps.png", "Google Maps"],
            [wazeUrl, "/img/app-waze.png", "Waze"],
          ].map(([href, icon, label]) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer"
              className="flex h-14 items-center justify-center gap-2.5 rounded-full border border-line bg-white text-[15px] font-medium text-ink transition-colors hover:border-accent/50 active:scale-[0.98]">
              <Image src={icon} alt="" width={28} height={28} className="size-7 rounded-md" />
              {label}
            </a>
          ))}
        </div>
      </section>

      {/* ============ PATROCÍNIO ============ */}
      {sponsors.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-20 sm:px-8 md:pt-28">
          {main.length > 0 && <p className="mb-4 text-center text-[12px] font-medium uppercase tracking-[0.28em] text-ink-soft">Patrocínio</p>}
          {main.map((s) => (
            <div key={s.id} className="flex flex-col items-center gap-5 rounded-[28px] bg-[linear-gradient(160deg,#0b1f45,#12306a_60%,#2457a6)] px-6 py-10 text-center text-white sm:py-14">
              {s.logo_url ? (
                <Image src={s.logo_url} alt={s.name} width={600} height={200} className="h-auto w-[70%] max-w-[360px]" />
              ) : (
                <p className="text-3xl font-semibold">{s.name}</p>
              )}
              {s.url && (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[14px] text-white/80 underline-offset-4 hover:underline">
                  Conheça o {s.name}
                </a>
              )}
            </div>
          ))}
          {supporters.length > 0 && (
            <div className="mt-10">
              <p className="mb-4 text-center text-[12px] font-medium uppercase tracking-[0.28em] text-ink-soft">Apoio</p>
              <ul className="grid grid-cols-2 gap-3 sm:mx-auto sm:max-w-xl">
                {supporters.map((s) => {
                  const dark = /carbone/i.test(s.name);
                  const inner = s.logo_url ? (
                    <Image src={s.logo_url} alt={s.name} width={dark ? 338 : 700} height={dark ? 144 : 192} className={dark ? "h-full w-full object-contain" : "h-auto max-h-[38%] w-auto max-w-[78%] object-contain"} />
                  ) : (
                    <span className="text-[17px] font-medium">{s.name}</span>
                  );
                  const cls = `flex aspect-[338/144] items-center justify-center overflow-hidden rounded-2xl ${dark ? "bg-[#4b0d07]" : "border border-line bg-white"}`;
                  return (
                    <li key={s.id}>
                      {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a> : <div className={cls}>{inner}</div>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ============ CONFIRMADOS: a lista só abre depois de confirmar ============ */}
      {confirmed.length > 0 && (
        <section id="confirmados" className="mx-auto max-w-xl px-5 pt-20 text-center md:pt-28">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-[14px] text-ink-soft">
            <IconUsers size={18} className="text-accent" />
            <strong className="tabular font-semibold text-ink">{confirmed.length}</strong> pessoas já confirmaram
          </p>
          <p className="mx-auto mt-3 max-w-sm text-[14px] leading-snug text-ink-soft">
            A lista de quem vai aparece depois que você confirmar a sua presença.
          </p>
        </section>
      )}

      {/* ============ FORMULÁRIO ============ */}
      {canRsvp && (
        <section id="confirmar" className="mx-auto max-w-xl scroll-mt-4 px-4 pt-10 md:pt-14">
          <div className="px-1 text-center">
            <Eyebrow>Leva um minutinho</Eyebrow>
            <Heading before="Confirmar" accent="presença" />
            <p className="mx-auto mt-4 max-w-md text-[16px] leading-relaxed text-ink-soft">
              Só entra quem está na lista. Confirme aqui pra garantir seu nome no credenciamento.
            </p>
          </div>
          <div className="mt-8">
            <RsvpForm editionId={e.id} editionSlug={e.slug} editionNumber={e.number} open={canRsvp} />
          </div>
        </section>
      )}

      {/* ============ COLABORE ============ */}
      {e.contribution_note && (
        <section className="mx-auto max-w-xl px-5 pt-12">
          <div className="rounded-3xl border border-line bg-white p-6 text-center">
            <p className="text-[12px] font-medium uppercase tracking-[0.28em] text-ink-soft">Pix da raça</p>
            <p className="mt-2 text-[17px] leading-snug">{e.contribution_note}</p>
          </div>
        </section>
      )}

      {/* ============ RODAPÉ ============ */}
      <footer className="mt-24 bg-sky-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-5 pb-32 pt-14 text-center sm:px-8 md:flex-row md:justify-between md:pb-14 md:text-left">
          <div className="flex flex-col items-center gap-4 md:flex-row md:gap-6">
            <Image src="/img/logo-fmg-mascara.png" alt="Floripa Mil Grau" width={600} height={648} className="h-20 w-auto" />
            <p className="max-w-xs text-[15px] leading-relaxed text-white/75">
              A <strong className="font-semibold text-white">Super Quarta</strong> é um evento do Floripa Mil Grau.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[14px] text-white/80">
            <a href={waUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white">
              <IconWhatsApp size={17} /> Organização
            </a>
            <a href="https://instagram.com/floripamilgrau" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-white">
              <IconInstagram size={17} /> @floripamilgrau
            </a>
            <Link href="/edicoes" className="hover:text-white">Edições</Link>
            <Link href="/equipe" className="hover:text-white">Equipe</Link>
          </div>
        </div>
      </footer>

      {canRsvp && <StickyCta />}
    </main>
  );
}
