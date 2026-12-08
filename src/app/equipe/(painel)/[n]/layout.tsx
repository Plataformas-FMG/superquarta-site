import { getStaffEdition } from "@/lib/staff";
import { editionLabel, fmtDateLong } from "@/lib/format";
import { EditionTabs } from "@/components/staff/edition-tabs";

export default async function EditionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ n: string }> }) {
  const { n } = await params;
  const e = await getStaffEdition(n);
  return (
    <>
      <div className="mx-auto max-w-5xl px-4 pt-6">
        <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">
          {editionLabel(e.number)} · {fmtDateLong(e.starts_at).replace(/^./, (c) => c.toUpperCase())}
        </p>
        <h1 className="mt-2 text-[30px] font-medium leading-[1.08] tracking-[-0.02em] sm:text-4xl">
          {e.title.replace(/\S+$/, "")}
          <span className="accent-serif text-accent">{e.title.match(/\S+$/)?.[0]}</span>
        </h1>
        <EditionTabs n={e.number} />
      </div>
      {children}
    </>
  );
}
