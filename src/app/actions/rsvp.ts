"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { pushRsvpToSheet } from "@/lib/sheets";
import { firstName } from "@/lib/format";
import { CLUB_COOKIE, CLUB_COOKIE_OPTIONS } from "@/lib/club";

export type RsvpState = {
  error?: string;
  fieldErrors?: Partial<Record<"full_name" | "phone" | "consent" | "invited_by", string>>;
  values?: Record<string, string>;
};

const ERRORS: Record<string, string> = {
  invalid_phone: "Esse WhatsApp não parece válido. Coloca com DDD, tipo (48) 99999-9999.",
  invalid_name: "Coloca teu nome completo, por favor.",
  consent_required: "Pra confirmar, precisa marcar o aceite dos dados.",
  rate_limited: "Muitas confirmações seguidas daqui. Espera uns minutinhos e tenta de novo.",
  rsvp_closed: "As confirmações dessa edição já fecharam. Fala com quem te convidou.",
  edition_not_found: "Não achamos essa edição. Atualiza a página e tenta de novo.",
};

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);

export async function submitRsvp(_prev: RsvpState, fd: FormData): Promise<RsvpState> {
  const values = {
    invited_by: str(fd, "invited_by", 120),
    full_name: str(fd, "full_name", 160),
    phone: str(fd, "phone", 40),
    instagram: str(fd, "instagram", 120),
    company: str(fd, "company", 160),
    job_title: str(fd, "job_title", 120),
    would_invite: str(fd, "would_invite", 500),
  };
  const editionId = str(fd, "edition_id", 60);
  const slug = str(fd, "edition_slug", 80);
  const editionNumber = Number(fd.get("edition_number") ?? 0);
  const consent = fd.get("consent") === "on";

  // --- anti-spam: honeypot + tempo mínimo de preenchimento ---
  const honeypot = str(fd, "website");
  const startedAt = Number(fd.get("t") ?? 0);
  const tooFast = !startedAt || Date.now() - startedAt < 2500;
  if (honeypot || tooFast) {
    // bot: finge sucesso, não grava nada
    redirect(`/edicoes/${slug}/confirmado`);
  }

  const fieldErrors: RsvpState["fieldErrors"] = {};
  if (values.full_name.split(/\s+/).filter(Boolean).length < 2) fieldErrors.full_name = "Nome e sobrenome, por favor.";
  if (values.phone.replace(/\D/g, "").length < 10) fieldErrors.phone = "WhatsApp com DDD.";
  if (!values.invited_by) fieldErrors.invited_by = "Conta pra gente quem te convidou.";
  if (!consent) fieldErrors.consent = "Obrigatório para confirmar.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "local";
  const rateKey = createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? ""}:${ip}`).digest("hex").slice(0, 32);

  const db = adminClient();
  const { data, error } = await db.rpc("submit_rsvp", {
    p_edition_id: editionId,
    p_full_name: values.full_name,
    p_phone: values.phone,
    p_instagram: values.instagram || null,
    p_company: values.company || null,
    p_job_title: values.job_title || null,
    p_invited_by: values.invited_by || null,
    p_would_invite: values.would_invite || null,
    p_consent: consent,
    p_source: "site",
    p_rate_key: rateKey,
  });

  if (error) {
    const key = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (!key) console.error("[rsvp]", error.message);
    return { error: key ? ERRORS[key] : "Deu ruim aqui do nosso lado. Tenta de novo em instantes.", values };
  }

  after(() =>
    pushRsvpToSheet({
      createdAt: new Date(),
      invitedBy: values.invited_by,
      fullName: values.full_name,
      phone: values.phone,
      instagram: values.instagram,
      company: values.company,
      jobTitle: values.job_title,
      consent,
      wouldInvite: values.would_invite,
      edition: editionNumber,
    }),
  );

  // Link do clube: entra direto só quem acabou de ser criado (ou já tem o
  // cookie dessa mesma pessoa). Confirmar com o WhatsApp de outra pessoa
  // não revela o link dela: esse caso recebe o link pela equipe.
  let club = false;
  try {
    const row = (data as { person_id: string; person_new: boolean }[] | null)?.[0];
    if (row) {
      const { data: p } = await db.from("people").select("access_token").eq("id", row.person_id).maybeSingle();
      const token = p?.access_token as string | undefined;
      const jar = await cookies();
      if (token && (row.person_new || jar.get(CLUB_COOKIE)?.value === token)) {
        jar.set(CLUB_COOKIE, token, CLUB_COOKIE_OPTIONS);
        club = true;
      }
    }
  } catch (e) {
    console.error("[rsvp] clube:", e);
  }

  revalidatePath("/");
  revalidatePath(`/edicoes/${slug}`);
  redirect(`/edicoes/${slug}/confirmado?n=${encodeURIComponent(firstName(values.full_name))}${club ? "&clube=1" : ""}`);
}
