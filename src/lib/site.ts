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
