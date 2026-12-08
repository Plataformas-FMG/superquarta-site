import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getConfirmed, getEditionBySlug } from "@/lib/data";
import { editionLabel, fmtDateLong, fmtTime, siteUrl } from "@/lib/format";
import { IconArrowLeft, IconCalendar, IconCheck, IconUsers, IconWhatsApp } from "@/components/icons";

export const metadata: Metadata = { title: "Presença confirmada", robots: { index: false } };

const gcalDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export default async function ConfirmedPage({
  params, searchParams,
}: { params: Promise<{ slug: string }>; searchParams: Promise<{ n?: string }> }) {
  const { slug } = await params;
  const { n } = await searchParams;
  const e = await getEditionBySlug(slug);
  if (!e) notFound();

  // a lista de presença só abre pra quem confirmou (cookie gravado no envio do formulário)
  const confirmedHere = (await cookies()).get(`sq_ok_${e.id}`)?.value === "1";
  const list = confirmedHere ? await getConfirmed(e.id) : [];

  const name = (n ?? "").replace(/[^\p{L}\s'-]/gu, "").slice(0, 30);
  const end = e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 8 * 3600_000).toISOString();
  const details = `${e.title} · Super Quarta ${editionLabel(e.number)}\n${e.access_notes ?? ""}\n${siteUrl()}/edicoes/${e.slug}`;
  const gcal =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent(`Super Quarta ${editionLabel(e.number)} · ${e.title}`)}` +
    `&dates=${gcalDate(e.starts_at)}/${gcalDate(end)}` +
    `&details=${encodeURIComponent(details)}` +
    `&location=${encodeURIComponent([e.venue_name, e.address].filter(Boolean).join(" · "))}`;

  const shareUrl = `${siteUrl()}/${name ? `?convite=${encodeURIComponent(name)}` : ""}`;
  const shareText =
    `Bora na Super Quarta ${editionLabel(e.number)}? 🔵\n` +
    `${fmtDateLong(e.starts_at)}, a partir das ${fmtTime(e.starts_at)}, na ${e.venue_name}.\n` +
    `Negócios e conexões com a melhor vista da Lagoa. Confirme seu nome na lista: ${shareUrl}`;

  return (
    <main className="min-h-svh bg-paper text-ink">
      <section className="relative isolate overflow-hidden text-white">
        <Image src="/img/deck-lagoa.jpg" alt="" fill priority sizes="100vw" quality={75} className="-z-20 object-cover object-bottom" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0b1f45_0%,rgb(18_48_106/0.94)_40%,rgb(28_70_140/0.7)_75%,rgb(11_31_69/0.85)_100%)]" />

        <div className="mx-auto flex max-w-md flex-col px-5 pb-10 pt-[max(20px,env(safe-area-inset-top))]">
          <Link href="/" className="inline-flex h-11 items-center gap-2 self-start text-[14px] font-medium text-white/80 hover:text-white">
            <IconArrowLeft size={18} /> Voltar
          </Link>

          <div className="py-8 text-center">
            <div className="pop mx-auto grid size-20 place-items-center rounded-full bg-white text-sky-950 shadow-[0_18px_40px_-12px_rgb(6_18_48/0.6)]">
              <IconCheck size={40} strokeWidth={2.6} />
            </div>
            <h1 className="mt-7 text-[34px] font-medium leading-[1.05] tracking-[-0.02em]">
              {name ? <>Confirmado, <span className="accent-serif text-accent-light">{name}</span>!</> : <>Presença <span className="accent-serif text-accent-light">confirmada</span>!</>}
            </h1>
            <p className="mx-auto mt-4 max-w-sm text-[16px] leading-relaxed text-white/85">
              Seu nome está na lista da Super Quarta {editionLabel(e.number)}. Esperamos você{" "}
              <strong className="font-semibold text-white">{fmtDateLong(e.starts_at)}</strong>, a partir das{" "}
              <strong className="font-semibold text-white">{fmtTime(e.starts_at)}</strong>.
            </p>
            {e.access_notes && (
              <p className="glass glass-sky mx-auto mt-5 max-w-sm rounded-2xl p-4 text-[14px] leading-snug">{e.access_notes}</p>
            )}
          </div>

          <div className="space-y-3">
            <a href={gcal} target="_blank" rel="noopener noreferrer"
              className="flex h-14 w-full items-center justify-center gap-3 rounded-full bg-white text-[16px] font-medium text-sky-950 active:scale-[0.98]">
              <IconCalendar size={20} /> Adicionar ao Google Agenda
            </a>
            <a href={`/edicoes/${e.slug}/calendario.ics`}
              className="glass glass-sky flex h-14 w-full items-center justify-center gap-3 rounded-full text-[15px] font-medium text-white active:scale-[0.98]">
              <IconCalendar size={20} /> iPhone / outro calendário
            </a>
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer"
              className="flex h-14 w-full items-center justify-center gap-3 rounded-full bg-[#25d366] text-[16px] font-medium text-[#062b16] active:scale-[0.98]">
              <IconWhatsApp size={22} /> Chamar alguém no WhatsApp
            </a>
          </div>
        </div>
      </section>

      {list.length > 0 && (
        <section className="mx-auto max-w-2xl px-5 pb-20 pt-14">
          <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">Lista de presença</p>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-[32px] font-medium leading-[1.08] tracking-[-0.02em]">
              Quem vai estar <span className="accent-serif text-accent">lá</span>
            </h2>
            <p className="flex items-center gap-2 text-[15px] text-ink-soft">
              <IconUsers size={18} className="text-accent" />
              <strong className="tabular text-xl font-semibold text-ink">{list.length}</strong> confirmados
            </p>
          </div>
          <ol className="mt-6 grid gap-x-10 sm:grid-cols-2">
            {list.map((p, i) => (
              <li key={i} className="flex items-baseline gap-4 border-b border-line py-3.5">
                <span className="tabular w-6 shrink-0 text-right text-[13px] font-medium text-ink-soft/70">{i + 1}</span>
                <span className="min-w-0">
                  <span className="block font-medium leading-snug">{p.full_name}</span>
                  {p.company && <span className="block truncate text-[14px] text-ink-soft">{p.company}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}
