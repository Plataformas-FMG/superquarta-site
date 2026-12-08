import type { Metadata } from "next";
import { EditionPage } from "@/components/edition-page";
import { getConfirmed, getCurrentEdition, getSponsors } from "@/lib/data";
import { editionLabel, fmtDayMonth, fmtTime } from "@/lib/format";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const e = await getCurrentEdition();
  if (!e) return {};
  const title = `Super Quarta ${editionLabel(e.number)} · ${e.title}`;
  const description = `Quarta ${fmtDayMonth(e.starts_at)}, a partir das ${fmtTime(e.starts_at)} · ${e.venue_name ?? "Florianópolis"}. Confirme sua presença: só entra quem está na lista.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, url: "/" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Home() {
  const edition = await getCurrentEdition();
  if (!edition) {
    return (
      <main className="grid min-h-svh place-items-center px-6 text-center">
        <div>
          <p className="text-3xl font-black uppercase">Super Quarta</p>
          <p className="mt-3 text-mist">A próxima edição vem aí. Fica de olho no @floripamilgrau.</p>
        </div>
      </main>
    );
  }
  const [sponsors, confirmed] = await Promise.all([getSponsors(edition.id), getConfirmed(edition.id)]);
  return <EditionPage edition={edition} sponsors={sponsors} confirmed={confirmed} />;
}
