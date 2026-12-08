import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getEditionBySlug } from "@/lib/data";
import { editionLabel, fmtDateLong, fmtTime, siteUrl } from "@/lib/format";
import { IconArrowLeft, IconArrowRight, IconCalendar, IconCheck, IconWhatsApp } from "@/components/icons";
import { clubLink, getClubProfile, getClubToken } from "@/lib/club";
import { ClubLinkCard } from "@/components/club/club-link-card";

export const metadata: Metadata = { title: "Presença confirmada", robots: { index: false } };

const gcalDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export default async function ConfirmedPage({
  params, searchParams,
}: { params: Promise<{ slug: string }>; searchParams: Promise<{ n?: string; clube?: string }> }) {
  const { slug } = await params;
  const { n, clube } = await searchParams;
  const e = await getEditionBySlug(slug);
  if (!e) notFound();

  // O link só aparece para quem o servidor acabou de colocar no clube (cookie httpOnly).
  const token = clube === "1" ? await getClubToken() : null;
  const member = token ? await getClubProfile(token) : null;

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
    `Negócios, networking e after na piscina. Confirma teu nome na lista: ${shareUrl}`;

  return (
    <main className="relative isolate min-h-svh overflow-hidden">
      <Image src="/img/vista-lagoa.jpg" alt="" fill sizes="100vw" quality={70} className="-z-20 object-cover opacity-40" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(4_10_34/0.7),#040a22_70%)]" />

      <div className="mx-auto flex min-h-svh max-w-md flex-col px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
        <Link href="/" className="inline-flex h-11 items-center gap-2 self-start text-[15px] font-semibold text-mist hover:text-white">
          <IconArrowLeft size={18} /> Voltar
        </Link>

        <div className="my-auto py-10 text-center">
          <div className="pop mx-auto grid size-24 place-items-center rounded-full bg-ok shadow-[0_18px_40px_-12px_rgb(23_166_115/0.8)]">
            <IconCheck size={48} strokeWidth={3} />
          </div>
          <h1 className="mt-7 text-[34px] font-black uppercase leading-[0.95] tracking-tight">
            {name ? <>Tás confirmado, <span className="text-blue">{name}</span>!</> : <>Presença <span className="text-blue">confirmada</span>!</>}
          </h1>
          <p className="mx-auto mt-4 max-w-sm text-[17px] leading-snug text-mist">
            Teu nome tá na lista da Super Quarta {editionLabel(e.number)}. Te esperamos{" "}
            <strong className="font-bold text-white">{fmtDateLong(e.starts_at)}</strong>, a partir das{" "}
            <strong className="font-bold text-white">{fmtTime(e.starts_at)}</strong>.
          </p>
          {e.access_notes && (
            <p className="mx-auto mt-5 max-w-sm rounded-2xl border border-gold/40 bg-gold/[0.07] p-4 text-[15px] font-semibold leading-snug text-[#ffe3a3]">
              {e.access_notes}
            </p>
          )}
        </div>

        <div className="space-y-3">
          <a href={gcal} target="_blank" rel="noopener noreferrer"
            className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-blue text-[17px] font-extrabold text-white shadow-[0_12px_28px_-10px_rgb(31_143_255/0.9)] active:scale-[0.98]">
            <IconCalendar size={22} /> Adicionar ao Google Agenda
          </a>
          <a href={`/edicoes/${e.slug}/calendario.ics`}
            className="flex h-14 w-full items-center justify-center gap-3 rounded-2xl border border-white/25 text-[16px] font-bold text-white active:scale-[0.98]">
            <IconCalendar size={20} /> iPhone / outro calendário
          </a>
          <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer"
            className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-[#25d366] text-[17px] font-extrabold text-[#062b16] active:scale-[0.98]">
            <IconWhatsApp size={24} /> Chamar alguém no WhatsApp
          </a>
        </div>

        {token && member ? (
          <div className="mt-8 space-y-3">
            <ClubLinkCard link={clubLink(token)} phone={member.phone_e164} />
            <Link href="/clube"
              className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-gold/50 text-[16px] font-extrabold text-gold active:scale-[0.98]">
              Ver quem mais vai no clube <IconArrowRight size={20} />
            </Link>
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-white/15 bg-navy-900/70 p-4 text-center text-[14px] leading-snug text-mist">
            Já tinha confirmado antes? Teu link do <Link href="/clube" className="font-bold text-white underline">clube</Link> continua o mesmo.
            Perdeu? Pede pra equipe que a gente te manda.
          </p>
        )}
      </div>
    </main>
  );
}
