import { getStaffEdition } from "@/lib/staff";
import { editionLabel } from "@/lib/format";
import { EditionTabs } from "@/components/staff/edition-tabs";

export default async function EditionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ n: string }> }) {
  const { n } = await params;
  const e = await getStaffEdition(n);
  return (
    <>
      <div className="border-b border-[#dbe3f3] bg-white">
        <div className="mx-auto max-w-5xl px-4 pt-4">
          <p className="text-lg font-black uppercase leading-tight">
            {editionLabel(e.number)} · {e.title}
          </p>
          <EditionTabs n={e.number} />
        </div>
      </div>
      {children}
    </>
  );
}
