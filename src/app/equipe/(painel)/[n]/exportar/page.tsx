import Link from "next/link";
import { getGuests, getStaffEdition } from "@/lib/staff";
import { filterGuests, whatsappText, type ExportScope } from "@/lib/export";
import { CopyBox } from "@/components/staff/copy-box";
import { IconDownload } from "@/components/icons";

export const metadata = { title: "Exportar" };

const eyebrow = "text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft";

export default async function ExportPage({
  params, searchParams,
}: { params: Promise<{ n: string }>; searchParams: Promise<{ lista?: string; equipe?: string }> }) {
  const e = await getStaffEdition((await params).n);
  const sp = await searchParams;
  const scope: ExportScope = sp.lista === "presentes" || sp.lista === "todos" ? sp.lista : "confirmados";
  const includeStaff = sp.equipe === "1";
  const rows = filterGuests(await getGuests(e.id), scope, includeStaff);
  const text = whatsappText(rows, e.number, e.title, scope);
  const q = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ lista: scope, equipe: includeStaff ? "1" : "0", ...patch });
    return `?${p}`;
  };

  return (
    <main className="mx-auto max-w-2xl px-4 pb-20 pt-6">
      <div className="flex flex-wrap gap-2">
        {(["confirmados", "presentes", "todos"] as ExportScope[]).map((s) => (
          <Link key={s} href={q({ lista: s })} aria-current={scope === s ? "page" : undefined}
            className={`flex h-10 items-center rounded-full border px-4 text-[14px] font-medium capitalize transition-colors ${scope === s ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white text-ink-soft hover:text-ink"}`}>
            {s}
          </Link>
        ))}
        <Link href={q({ equipe: includeStaff ? "0" : "1" })}
          className={`flex h-10 items-center rounded-full border px-4 text-[14px] font-medium transition-colors ${includeStaff ? "border-accent bg-accent text-white" : "border-line bg-white text-ink-soft hover:text-ink"}`}>
          {includeStaff ? "Com equipe" : "Sem equipe"}
        </Link>
      </div>

      <h2 className={`${eyebrow} mt-8`}>Texto pro WhatsApp</h2>
      <CopyBox text={text} />

      <h2 className={`${eyebrow} mt-10`}>Planilha</h2>
      <a href={`/equipe/${e.number}/exportar/csv${q({})}`}
        className="mt-4 flex h-14 items-center justify-center gap-2 rounded-full border border-line bg-white text-[16px] font-medium transition-colors hover:border-accent/50">
        <IconDownload size={20} /> Baixar CSV ({rows.length} pessoas)
      </a>
      <p className="mt-2 text-center text-[13px] text-ink-soft">O CSV tem telefone e Instagram: só compartilhe com a equipe.</p>
    </main>
  );
}
