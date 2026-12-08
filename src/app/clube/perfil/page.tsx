import Link from "next/link";
import { redirect } from "next/navigation";
import { clubLink, getClubProfile, getClubToken, signPhotos } from "@/lib/club";
import { phoneDisplay } from "@/lib/format";
import { ProfileForm } from "@/components/club/profile-form";
import { ClubLinkCard } from "@/components/club/club-link-card";
import { IconArrowLeft } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Meu perfil" };

export default async function ProfilePage() {
  const token = await getClubToken();
  const me = token ? await getClubProfile(token) : null;
  if (!token || !me) redirect("/clube");

  const photo = me.photo_url ? (await signPhotos([me.photo_url])).get(me.photo_url) ?? null : null;

  return (
    <>
      <Link href="/clube" className="inline-flex h-11 items-center gap-2 text-[15px] font-semibold text-mist hover:text-white">
        <IconArrowLeft size={18} /> Voltar pro clube
      </Link>

      <h1 className="mt-4 text-[32px] font-black uppercase leading-[0.95] tracking-tight">
        Meu <span className="text-blue">perfil</span>
      </h1>
      <p className="mt-3 text-[16px] leading-snug text-mist">
        <strong className="font-bold text-white">{me.full_name}</strong>
        {(me.job_title || me.company) && <> · {[me.job_title, me.company].filter(Boolean).join(" · ")}</>}
      </p>
      <p className="mt-1 text-[13px] text-mist">Nome, empresa e cargo vêm da tua confirmação. Pra corrigir, fala com a equipe.</p>

      <div className="mt-6">
        <ProfileForm
          name={me.full_name} photo={photo} bio={me.bio} shareContact={me.share_contact}
          phoneLabel={phoneDisplay(me.phone_e164)} instagram={me.instagram}
        />
      </div>

      <div className="mt-8">
        <ClubLinkCard link={clubLink(token)} phone={me.phone_e164} />
      </div>
    </>
  );
}
