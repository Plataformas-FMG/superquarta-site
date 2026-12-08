/** Troca {nome} (primeiro nome) e {link} na mensagem de confirmação manual. */
export const fillTemplate = (tpl: string, fullName: string, link: string) =>
  tpl.replaceAll("{nome}", fullName.trim().split(/\s+/)[0] ?? "").replaceAll("{link}", link);
