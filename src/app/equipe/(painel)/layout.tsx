import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { getEditionsList, requireStaff } from "@/lib/staff";
import { logout } from "../login/actions";
import { EditionPicker } from "@/components/staff/edition-picker";
import { IconLogout, IconWhatsApp } from "@/components/icons";

export const metadata: Metadata = { title: "Equipe", robots: { index: false, follow: false } };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, isStaff, canEdit } = await requireStaff();
  const editions = isStaff ? await getEditionsList() : [];

  return (
    <div className="min-h-svh bg-[linear-gradient(180deg,#e4effc_0%,#f6f8fb_320px)] text-ink [color-scheme:light]">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-white/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          {/* logo volta sempre pro menu principal do painel */}
          <Link href="/equipe" className="flex min-w-0 items-center gap-2.5" aria-label="Voltar ao painel">
            <span className="grid h-10 w-[60px] shrink-0 place-items-center rounded-full bg-sky-950">
              <Image src="/img/logo-fmg.png" alt="" width={900} height={329} className="h-auto w-11" />
            </span>
            <span className="hidden text-[15px] font-medium leading-none sm:block">
              Super Quarta <span className="accent-serif text-accent">equipe</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            {isStaff && !canEdit && (
              <span className="hidden rounded-full bg-paper px-3 py-1 text-[12px] font-medium text-ink-soft sm:inline">só visualização</span>
            )}
            {isStaff && editions.length > 0 && (
              <Suspense>
                <EditionPicker editions={editions.map(({ number, title }) => ({ number, title }))} />
              </Suspense>
            )}
            {isStaff && (
              <Link href="/equipe/whatsapp" className="grid size-10 place-items-center rounded-full text-ink-soft transition-colors hover:bg-white hover:text-ink" aria-label="WhatsApp" title="WhatsApp">
                <IconWhatsApp size={19} />
              </Link>
            )}
            <form action={logout}>
              <button className="grid size-10 place-items-center rounded-full text-ink-soft transition-colors hover:bg-white hover:text-ink" aria-label={`Sair (${user.email})`} title={`Sair (${user.email})`}>
                <IconLogout size={19} />
              </button>
            </form>
          </div>
        </div>
      </header>
      {isStaff ? (
        children
      ) : (
        <main className="mx-auto max-w-md px-5 py-16 text-center">
          <h1 className="text-3xl font-medium">
            Sem <span className="accent-serif text-accent">acesso</span>
          </h1>
          <p className="mt-3 text-ink-soft">
            O e-mail <strong>{user.email}</strong> não está autorizado. Peça para um admin adicionar você na tabela <code>staff</code>.
          </p>
        </main>
      )}
    </div>
  );
}
