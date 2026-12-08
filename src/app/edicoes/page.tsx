import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { listEditions } from "@/lib/data";
import { editionLabel, fmtDateLong, fmtTime } from "@/lib/format";
import { nowMs } from "@/lib/format";
import { IconArrowLeft, IconArrowRight } from "@/components/icons";

export const revalidate = 300;
export const metadata: Metadata = { title: "Edições", description: "Todas as edições da Super Quarta." };

export default async function EditionsPage() {
  const editions = await listEditions();
  const now = nowMs();
  return (
    <main className="mx-auto min-h-svh max-w-3xl px-5 pb-20 pt-[max(20px,env(safe-area-inset-top))]">
      <Link href="/" className="inline-flex h-11 items-center gap-2 text-[15px] font-semibold text-mist hover:text-white">
        <IconArrowLeft size={18} /> Próxima edição
      </Link>
      <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} className="mt-6 h-auto w-56" />
      <h1 className="mt-8 text-[13px] font-extrabold uppercase tracking-[0.32em] text-gold">Todas as edições</h1>
      <ul className="mt-5 divide-y divide-white/10">
        {editions.map((e) => {
          const past = new Date(e.starts_at).getTime() + 12 * 3600_000 < now;
          return (
            <li key={e.id}>
              <Link href={`/edicoes/${e.slug}`} className="group flex items-center gap-4 py-5">
                <span className="tabular w-14 shrink-0 text-2xl font-black text-blue">{editionLabel(e.number)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold uppercase leading-tight">{e.title}</span>
                  <span className="block text-[15px] capitalize text-mist">
                    {fmtDateLong(e.starts_at)} · {fmtTime(e.starts_at)} {past ? "· já rolou" : ""}
                  </span>
                </span>
                <IconArrowRight size={20} className="shrink-0 text-mist transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
