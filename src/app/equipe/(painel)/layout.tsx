import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { logout } from "../login/actions";
import { IconLogout } from "@/components/icons";

export const metadata: Metadata = { title: "Equipe", robots: { index: false, follow: false } };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const { user, isStaff } = await requireStaff();

  return (
    <div className="min-h-svh bg-paper text-ink [color-scheme:light]">
      <header className="sticky top-0 z-30 border-b border-[#dbe3f3] bg-white/95 backdrop-blur pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/equipe" className="flex items-center gap-2.5">
            <span className="grid h-9 w-14 place-items-center rounded-lg bg-navy-950">
              <Image src="/img/logo-super-quarta.webp" alt="" width={900} height={438} className="h-auto w-11" />
            </span>
            <span className="text-[15px] font-extrabold uppercase tracking-wide">Equipe</span>
          </Link>
          <form action={logout} className="flex items-center gap-2">
            <span className="hidden max-w-[200px] truncate text-sm text-ink-soft sm:block">{user.email}</span>
            <button className="flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:bg-paper hover:text-ink" aria-label="Sair">
              <IconLogout size={18} /> Sair
            </button>
          </form>
        </div>
      </header>
      {isStaff ? (
        children
      ) : (
        <main className="mx-auto max-w-md px-5 py-16 text-center">
          <h1 className="text-2xl font-black">Sem acesso</h1>
          <p className="mt-3 text-ink-soft">
            O e-mail <strong>{user.email}</strong> não está autorizado. Peça para um admin te adicionar na tabela <code>staff</code>.
          </p>
        </main>
      )}
    </div>
  );
}
