import type { Metadata } from "next";
import { requireStaff } from "@/lib/staff";
import { WhatsappBoard, type WaData } from "@/components/staff/whatsapp-board";

export const metadata: Metadata = { title: "WhatsApp" };
export const dynamic = "force-dynamic";

export default async function WhatsappPage() {
  const { supabase, isStaff, canEdit } = await requireStaff();
  if (!isStaff) return null;

  const [settings, team, templates, outbox, requests, convs, optOuts, editions] = await Promise.all([
    supabase.from("whatsapp_settings").select("*").eq("id", true).single(),
    supabase.from("whatsapp_team").select("phone_e164, name").order("name"),
    supabase.from("whatsapp_templates").select("id, edition_id, kind, body, send_at, active, queued_at").order("send_at", { ascending: true, nullsFirst: true }),
    supabase.from("whatsapp_outbox").select("id, edition_id, to_phone, kind, status, attempts, error, scheduled_for, sent_at, created_at, rsvp:rsvps(person:people(full_name))").order("created_at", { ascending: false }).limit(300),
    supabase.from("whatsapp_requests").select("id, status, data, decided_by, decided_at, created_at, edition_id").order("created_at", { ascending: false }).limit(100),
    supabase.from("whatsapp_conversations").select("id, jid, kind, tokens_in, tokens_out, updated_at, messages:whatsapp_messages(role, author_name, text, created_at)").order("updated_at", { ascending: false }).limit(40),
    supabase.from("whatsapp_opt_out").select("phone_e164, created_at").order("created_at", { ascending: false }),
    supabase.from("editions").select("id, number, title").order("number", { ascending: false }),
  ]);

  const data: WaData = {
    settings: settings.data,
    team: team.data ?? [],
    templates: templates.data ?? [],
    outbox: (outbox.data ?? []) as unknown as WaData["outbox"],
    requests: requests.data ?? [],
    conversations: ((convs.data ?? []) as unknown as WaData["conversations"]).map((c) => ({
      ...c, messages: [...c.messages].sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-30),
    })),
    optOuts: optOuts.data ?? [],
    editions: editions.data ?? [],
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-8">
      <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">Mensagens automáticas</p>
      <h1 className="mt-1 text-[34px] font-medium leading-tight">
        Whats<span className="accent-serif text-accent">App</span>
      </h1>
      <WhatsappBoard data={data} canEdit={canEdit} />
    </main>
  );
}
