/**
 * Monta a mensagem de uma pessoa: {nome} vira o primeiro nome, {link} o link pessoal,
 * e {data} {local} {como_chegar} {programacao} {site} {pix} viram os trechos da edição.
 * Chave desconhecida fica como está.
 */
export const fillTemplate = (tpl: string, fullName: string, link: string, blocks: Record<string, string> = {}) => {
  const all: Record<string, string> = { ...blocks, nome: fullName.trim().split(/\s+/)[0] ?? "", link };
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in all ? all[k] : m));
};
