import Link from "next/link";
import Image from "next/image";
import { getClubEditions, getClubMembers, getClubProfile, getClubToken, pickEdition, signPhotos } from "@/lib/club";
import { editionLabel, fmtDayMonth, firstName } from "@/lib/format";
import { Avatar } from "@/components/club/avatar";
import { MemberList } from "@/components/club/member-list";
import { IconArrowRight, IconUsers } from "@/components/icons";
import { leaveClub } from "./actions";

export const dynamic = "force-dynamic";

export default async function ClubPage({ searchParams }: { searchParams: Promise<{ e?: string; erro?: string }> }) {
  const { e, erro } = await searchParams;
  const token = await getClubToken();
  const me = token ? await getClubProfile(token) : null;
  if (!token || !me) return <ClubGate badLink={erro === "link"} />;

  const editions = await getClubEditions(token);
  const current = pickEdition(editions, e);
  const [members, myPhoto] = await Promise.all([
    current ? getClubMembers(token, current.id) : Promise.resolve([]),
    me.photo_url ? signPhotos([me.photo_url]) : Promise.resolve(new Map<string, string>()),
  ]);
  const myPhotoUrl = me.photo_url ? myPhoto.get(me.photo_url) ?? null : null;
  const withContact = members.filter((m) => m.whatsapp && !m.is_me).length;

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} className="h-8 w-auto" />
          <span className="rounded-md bg-gold px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-navy-950">Clube</span>
        </Link>
        <Link href="/clube/perfil" aria-label="Editar meu perfil" className="flex h-11 items-center gap-2 rounded-full border border-white/15 bg-navy-900/70 pl-1 pr-3.5 text-[14px] font-bold">
          <Avatar name={me.full_name} src={myPhotoUrl} size={36} className="ring-0" />
          Perfil
        </Link>
      </header>

      <h1 className="mt-8 text-[32px] font-black uppercase leading-[0.95] tracking-tight">
        E aí, <span className="text-blue">{firstName(me.full_name)}</span>!
      </h1>
      <p className="mt-3 text-[16px] leading-snug text-mist">
        Aqui tá quem confirmou presença na Super Quarta. Bora fazer negócio antes, durante e depois do evento.
      </p>

      {(!me.photo_url || !me.share_contact) && (
        <Link href="/clube/perfil" className="mt-5 flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/[0.08] p-4 active:scale-[0.99]">
          <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-[#ffe3a3]">
            {!me.photo_url && !me.share_contact
              ? "Completa teu perfil: põe uma foto e libera teu WhatsApp pra galera te chamar."
              : !me.photo_url
                ? "Põe uma foto: fica mais fácil te reconhecerem no evento."
                : "Libera teu WhatsApp pra galera do clube conseguir te chamar."}
          </span>
          <IconArrowRight size={20} className="shrink-0 text-gold" />
        </Link>
      )}

      {editions.length > 1 && (
        <nav aria-label="Edições" className="-mx-4 mt-7 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {editions.map((ed) => {
            const active = ed.id === current?.id;
            return (
              <Link key={ed.id} href={`/clube?e=${ed.number}`} aria-current={active ? "page" : undefined} scroll={false}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] font-bold ${
                  active ? "border-blue bg-blue text-white" : "border-white/15 bg-navy-900/60 text-mist"
                }`}>
                {editionLabel(ed.number)} <span className="font-semibold opacity-80">{fmtDayMonth(ed.starts_at)}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {current ? (
        <section className="mt-6" aria-labelledby="lista">
          <h2 id="lista" className="mb-4 flex items-center gap-4 text-[13px] font-extrabold uppercase tracking-[0.28em] text-gold">
            <span className="shrink-0">{editionLabel(current.number)} · {current.title}</span>
            <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent" />
          </h2>
          <p className="mb-4 flex items-center gap-2 text-[14px] font-semibold text-mist">
            <IconUsers size={18} /> <span className="tabular">{members.length}</span> confirmados
            {withContact > 0 && <> · <span className="tabular">{withContact}</span> com WhatsApp liberado</>}
          </p>
          <MemberList members={members} me={me} editionLabel={editionLabel(current.number)} />
        </section>
      ) : (
        <p className="mt-8 rounded-2xl border border-white/10 p-6 text-center text-mist">Nenhuma edição publicada ainda.</p>
      )}

      <footer className="mt-10 border-t border-white/10 pt-6 text-[13px] leading-relaxed text-mist">
        <p>
          Só quem confirmou presença vê esta página. O WhatsApp e o Instagram de cada pessoa só aparecem se ela liberou no perfil.
        </p>
        <form action={leaveClub} className="mt-3">
          <button className="h-11 font-bold text-white underline underline-offset-4">Sair do clube neste aparelho</button>
        </form>
      </footer>
    </>
  );
}

function ClubGate({ badLink }: { badLink: boolean }) {
  return (
    <div className="flex min-h-[calc(100svh-48px)] flex-col">
      <Link href="/" className="self-start">
        <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} className="h-9 w-auto" />
      </Link>
      <div className="my-auto py-10">
        <span className="rounded-md bg-gold px-2 py-1 text-[12px] font-extrabold uppercase tracking-wider text-navy-950">Clube</span>
        <h1 className="mt-4 text-[34px] font-black uppercase leading-[0.95] tracking-tight">
          {badLink ? <>Esse link <span className="text-blue">não abriu</span></> : <>O clube é de quem <span className="text-blue">confirmou</span></>}
        </h1>
        <p className="mt-4 text-[17px] leading-snug text-mist">
          {badLink
            ? "O link pode estar incompleto ou já ter sido trocado. Confere se copiou ele inteiro."
            : "Quem confirma presença na Super Quarta ganha um link pessoal pra ver quem vai, colocar foto e trocar contato. Sem senha, sem cadastro."}
        </p>
        <p className="mt-4 text-[15px] leading-snug text-mist">
          Já confirmou e perdeu o link? Pede pra quem te convidou ou pra equipe da Super Quarta: a gente te manda de novo.
        </p>
      </div>
      <Link href="/#confirmar"
        className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-blue text-[17px] font-extrabold text-white shadow-[0_12px_28px_-10px_rgb(31_143_255/0.9)] active:scale-[0.98]">
        Confirmar presença <IconArrowRight size={22} />
      </Link>
    </div>
  );
}
