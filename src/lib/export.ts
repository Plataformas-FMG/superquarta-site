import type { GuestRow } from "@/lib/types";
import { editionLabel, phoneDisplay } from "@/lib/format";

export type ExportScope = "confirmados" | "presentes" | "todos";

export function filterGuests(rows: GuestRow[], scope: ExportScope, includeStaff: boolean) {
  return rows.filter((r) => {
    if (!includeStaff && r.kind === "equipe") return false;
    if (scope === "confirmados") return r.status === "confirmado";
    if (scope === "presentes") return !!r.checked_in_at;
    return true;
  });
}

export function whatsappText(rows: GuestRow[], editionNumber: number, editionTitle: string, scope: ExportScope) {
  const title = scope === "presentes" ? "Presentes" : scope === "confirmados" ? "Confirmados" : "Lista completa";
  const lines = rows.map((r, i) => `${i + 1}. ${r.person.full_name}${r.person.company ? ` - ${r.person.company}` : ""}`);
  return `*Super Quarta ${editionLabel(editionNumber)} · ${editionTitle}*\n*${title}*\n\n${lines.join("\n")}\n\n*Total: ${rows.length}*`;
}

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: GuestRow[]) {
  const head = ["Nome", "Empresa", "Cargo", "WhatsApp", "Instagram", "Status", "Tipo", "Quem convidou", "Convidaria", "Origem", "Confirmou em", "Chegou em"];
  const body = rows.map((r) =>
    [
      r.person.full_name, r.person.company, r.person.job_title, phoneDisplay(r.person.phone_e164),
      r.person.instagram ? `@${r.person.instagram}` : "", r.status, r.kind, r.invited_by, r.would_invite, r.source,
      r.created_at, r.checked_in_at,
    ].map(cell).join(","),
  );
  return "﻿" + [head.join(","), ...body].join("\r\n");
}
