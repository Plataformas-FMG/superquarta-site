/** Contato da organização (botão "Falar com a organização"). */
export const ORG_CONTACT = {
  name: "Pedro",
  // 48 9132-4770, com o 9 na frente pro WhatsApp
  whatsapp: "5548991324770",
};

export const orgWhatsAppLink = (text: string) =>
  `https://wa.me/${ORG_CONTACT.whatsapp}?text=${encodeURIComponent(text)}`;

/** Opções do "Quem te convidou?" (vindas do Google Forms atual). "Outro" abre campo livre. */
export const INVITERS = ["Clen", "Calvin", "Pedro", "Júlia", "Rafaela", "Natália", "Cibeli", "Deividy", "Grupo Emanoel", "Floripa Mil Grau"];
export const INVITER_OTHER = "outro";

/** Quem da equipe pode autorizar entrada na portaria. */
export const TEAM = ["Clen", "Calvin", "Pedro", "Júlia", "Rafaela", "Natália", "Cibeli", "Deividy"];

/** Planilha financeira da edição (Google Sheets), aberta pela aba Custos. */
export const COSTS_SHEET_URL = "https://docs.google.com/spreadsheets/d/1TWlC26IqIFz55SjUnU_YC7y9VYKxmUSyEgOPuG-UkTM/edit";

/** Normaliza "clen ", "CLEN" etc. num nome só, pra agrupar quem convidou. */
export function inviterKey(raw: string | null | undefined) {
  const k = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!k) return "Sem indicação";
  const known = [...INVITERS].find((o) => o.localeCompare(k, "pt-BR", { sensitivity: "base" }) === 0);
  return known ?? k.charAt(0).toUpperCase() + k.slice(1);
}

/** WhatsApp de onde a equipe manda as confirmações manuais (48 98821-9535). */
export const MANUAL_SENDER = { whatsapp: "5548988219535", display: "(48) 98821-9535" };
