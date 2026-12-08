import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditionPage } from "@/components/edition-page";
import { getConfirmed, getEditionBySlug, getSponsors } from "@/lib/data";
import { editionLabel, fmtDayMonth, fmtTime } from "@/lib/format";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const e = await getEditionBySlug((await params).slug);
  if (!e) return {};
  const title = `Super Quarta ${editionLabel(e.number)} · ${e.title}`;
  const description = `Quarta ${fmtDayMonth(e.starts_at)}, a partir das ${fmtTime(e.starts_at)} · ${e.venue_name ?? "Florianópolis"}.`;
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, url: `/edicoes/${e.slug}`, images: ["/opengraph-image"] },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function EditionRoute({ params }: { params: Promise<{ slug: string }> }) {
  const edition = await getEditionBySlug((await params).slug);
  if (!edition) notFound();
  const [sponsors, confirmed] = await Promise.all([getSponsors(edition.id), getConfirmed(edition.id)]);
  return <EditionPage edition={edition} sponsors={sponsors} confirmed={confirmed} />;
}
