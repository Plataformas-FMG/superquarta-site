"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase/browser";
import { waConfigureWebhook, waDecide, waSendTest, waStatus, type WaStatus } from "@/app/actions/whatsapp";

type Settings = {
  enabled: boolean; test_mode: boolean; admin_phone: string; official_group_jid: string | null; team_group_jid: string | null;
  bot_enabled_private: boolean; bot_enabled_group: boolean; bot_paused: boolean; max_per_minute: number;
  connection_state: string | null; connection_at: string | null;
};
type Template = { id: string; edition_id: string; kind: string; body: string; send_at: string | null; active: boolean; queued_at: string | null };
type Outbox = { id: string; edition_id: string | null; to_phone: string; kind: string; status: string; attempts: number; error: string | null; scheduled_for: string; sent_at: string | null; created_at: string; rsvp: { person: { full_name: string } } | null };
type Req = { id: string; status: string; data: Record<string, string | null>; decided_by: string | null; decided_at: string | null; created_at: string; edition_id: string };
type Conv = { id: string; jid: string; kind: string; tokens_in: number; tokens_out: number; updated_at: string; messages: { role: string; author_name: string | null; text: string; created_at: string }[] };

export type WaData = {
  settings: Settings | null;
  team: { phone_e164: string; name: string }[];
  templates: Template[];
  outbox: Outbox[];
  requests: Req[];
  conversations: Conv[];
  optOuts: { phone_e164: string; created_at: string }[];
  editions: { id: string; number: number; title: string }[];
};

const card = "rounded-[28px] border border-line bg-white p-5 shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)] sm:p-6";
const eyebrow = "text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft";
const input = "h-11 w-full rounded-2xl border border-line bg-white px-3.5 text-[15px] outline-none focus:border-accent";
const btn = "inline-flex h-10 items-center justify-center rounded-full px-4 text-[14px] font-medium transition-colors disabled:opacity-50";
const btnDark = `${btn} bg-sky-950 text-white hover:bg-sky-900`;
const btnLight = `${btn} border border-line bg-white text-ink hover:bg-paper`;

const KIND: Record<string, string> = {
  confirmacao: "Confirmação", lembrete_2d: "Lembrete 2 dias", vespera: "Véspera", dia_evento: "Dia do evento", pos_evento: "Pós-evento (foi)", pos_ausente: "Pós-evento (faltou)",
};
const kindLabel = (k: string) => (k.startsWith("teste_") ? `Teste · ${KIND[k.slice(6)] ?? k.slice(6)}` : KIND[k] ?? k);
const STATUS_CLS: Record<string, string> = {
  enviado: "border-ok/30 bg-[#effaf5] text-[#0f7a55]", pendente: "border-accent/30 bg-[#eef6ff] text-sky-700",
  erro: "border-danger/25 bg-[#fdf0f0] text-danger", pulado: "border-line bg-paper text-ink-soft",
  aberto: "border-accent/30 bg-[#eef6ff] text-sky-700", aprovado: "border-ok/30 bg-[#effaf5] text-[#0f7a55]", recusado: "border-danger/25 bg-[#fdf0f0] text-danger",
};
const Pill = ({ s }: { s: string }) => <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${STATUS_CLS[s] ?? "border-line"}`}>{s}</span>;

const TZ = "America/Sao_Paulo";
const fmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—");
/** ISO → valor de <input type="datetime-local"> no horário de Floripa (UTC−3, sem horário de verão). */
const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 16) : "");
const fromLocalInput = (v: string) => (v ? new Date(`${v}:00-03:00`).toISOString() : null);

function Toggle({ label, hint, on, onChange, disabled }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-[15px] font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-ink-soft">{hint}</span>}
      </span>
      <button
        type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? "bg-ok" : "bg-line"}`}
      >
        <span className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </label>
  );
}

const TABS = ["Conexão", "Mensagens", "Fila", "Pedidos", "Conversas", "Opt-outs"] as const;

export function WhatsappBoard({ data, canEdit = true }: { data: WaData; canEdit?: boolean }) {
  const supabase = useMemo(() => browserClient(), []);
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Conexão");
  const [s, setS] = useState<Settings | null>(data.settings);
  const [status, setStatus] = useState<WaStatus | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const edName = (id: string | null) => { const e = data.editions.find((x) => x.id === id); return e ? `#${String(e.number).padStart(2, "0")} ${e.title}` : "—"; };
  const openReqs = data.requests.filter((r) => r.status === "aberto").length;

  useEffect(() => { waStatus().then(setStatus).catch(() => setStatus(null)); }, []);

  async function save(patch: Partial<Settings>) {
    if (!s) return;
    const prev = s;
    setS({ ...s, ...patch });
    const { error } = await supabase.from("whatsapp_settings").update(patch).eq("id", true);
    if (error) { setS(prev); setNote(`Erro: ${error.message}`); }
  }

  if (!s) return <p className="mt-6 text-ink-soft">Configuração do WhatsApp não encontrada.</p>;
  const connected = (status?.state ?? s.connection_state) === "open";

  return (
    <div className="mt-5">
      <nav className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <div className="inline-flex gap-1 rounded-full border border-line bg-white p-1 shadow-[0_10px_30px_-22px_rgb(11_31_69/0.6)]">
          {TABS.map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium transition-colors ${tab === t ? "bg-sky-950 text-white" : "text-ink-soft hover:bg-paper hover:text-ink"}`}>
              {t}{t === "Pedidos" && openReqs > 0 && <span className="ml-1.5 rounded-full bg-accent px-1.5 text-[11px] text-white">{openReqs}</span>}
            </button>
          ))}
        </div>
      </nav>

      {!canEdit && (
        <p className="mt-4 rounded-2xl border border-line bg-white px-4 py-3 text-[14px] text-ink-soft">Seu acesso é só de visualização: botões e chaves ficam travados.</p>
      )}
      <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0">
      {note && (
        <p className="mt-4 rounded-2xl border border-line bg-white px-4 py-3 text-[14px]" onClick={() => setNote(null)}>{note}</p>
      )}

      {tab === "Conexão" && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <section className={card}>
            <p className={eyebrow}>Chip da Super Quarta</p>
            <div className="mt-3 flex items-center gap-3">
              <span className={`size-3 rounded-full ${connected ? "bg-ok" : "bg-danger"}`} />
              <span className="text-[20px] font-medium">{status === null ? "verificando…" : !status.configured ? "Evolution não configurada" : connected ? "Conectado" : `Desconectado (${status.state})`}</span>
            </div>
            <p className="mt-1 text-[13px] text-ink-soft">Última atualização: {fmt(s.connection_at)}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className={btnLight} disabled={pending} onClick={() => start(async () => setStatus(await waStatus()))}>Atualizar</button>
              <button className={btnDark} disabled={pending} onClick={() => start(async () => { const r = await waConfigureWebhook(); setNote(r.message); })}>Configurar webhook</button>
            </div>

            <div className="mt-6 grid gap-3">
              <label className="block">
                <span className="text-[13px] font-medium text-ink-soft">Grupo oficial (o bot pode responder lá)</span>
                <select className={`${input} mt-1`} value={s.official_group_jid ?? ""} onChange={(e) => save({ official_group_jid: e.target.value || null })}>
                  <option value="">— nenhum —</option>
                  {s.official_group_jid && !status?.groups.some((g) => g.id === s.official_group_jid) && <option value={s.official_group_jid}>{s.official_group_jid}</option>}
                  {status?.groups.map((g) => <option key={g.id} value={g.id}>{g.subject}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-[13px] font-medium text-ink-soft">Grupo da equipe (só comandos: aprovar, pendentes…)</span>
                <select className={`${input} mt-1`} value={s.team_group_jid ?? ""} onChange={(e) => save({ team_group_jid: e.target.value || null })}>
                  <option value="">— nenhum —</option>
                  {s.team_group_jid && !status?.groups.some((g) => g.id === s.team_group_jid) && <option value={s.team_group_jid}>{s.team_group_jid}</option>}
                  {status?.groups.map((g) => <option key={g.id} value={g.id}>{g.subject}</option>)}
                </select>
              </label>
            </div>
          </section>

          <section className={card}>
            <p className={eyebrow}>Chaves</p>
            <div className="mt-2 divide-y divide-line">
              <Toggle label="Envios automáticos" hint="Liga/desliga tudo: confirmações e mensagens programadas." on={s.enabled} onChange={(v) => save({ enabled: v })} />
              <Toggle label="Modo teste" hint="Só a equipe recebe (os demais ficam como “pulado”). Programadas mandam uma prévia para a equipe." on={s.test_mode} onChange={(v) => save({ test_mode: v })} />
              <Toggle label="Bot no privado" hint="Responde quem chamar o número no privado." on={s.bot_enabled_private} onChange={(v) => save({ bot_enabled_private: v })} />
              <Toggle label="Bot no grupo oficial" hint="Só responde perguntas sobre o evento ou quando for mencionado." on={s.bot_enabled_group} onChange={(v) => save({ bot_enabled_group: v })} />
              <Toggle label="Bot pausado" hint="O mesmo que mandar “pausar bot” no WhatsApp." on={s.bot_paused} onChange={(v) => save({ bot_paused: v })} />
            </div>
            <label className="mt-3 block">
              <span className="text-[13px] font-medium text-ink-soft">Mensagens por minuto (fila)</span>
              <input type="number" min={1} max={30} className={`${input} mt-1`} defaultValue={s.max_per_minute} onBlur={(e) => save({ max_per_minute: Math.min(30, Math.max(1, Number(e.target.value) || 6)) })} />
            </label>
            <p className="mt-4 text-[13px] text-ink-soft">
              Admin que recebe os pedidos: <strong>{s.admin_phone}</strong> · Equipe (recebe no modo teste e pode usar comandos): {data.team.map((t) => t.name).join(", ")}
            </p>
          </section>
        </div>
      )}

      {tab === "Mensagens" && <Templates templates={data.templates} edName={edName} team={data.team} onNote={setNote} />}

      {tab === "Fila" && <Queue outbox={data.outbox} edName={edName} />}

      {tab === "Pedidos" && (
        <section className={`${card} mt-5`}>
          <p className={eyebrow}>Pedidos pelo WhatsApp</p>
          {data.requests.length === 0 && <p className="mt-3 text-ink-soft">Nenhum pedido ainda.</p>}
          <ul className="mt-3 divide-y divide-line">
            {data.requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium">#{r.id} · {r.data.full_name} <Pill s={r.status} /></p>
                  <p className="text-[13px] text-ink-soft">
                    {[r.data.company, r.data.job_title, r.data.instagram && `@${String(r.data.instagram).replace(/^@/, "")}`, r.data.invited_by && `convidado por ${r.data.invited_by}`].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-[12px] text-ink-soft">{fmt(r.created_at)} · {edName(r.edition_id)}{r.decided_by ? ` · decidido por ${r.decided_by}` : ""}</p>
                </div>
                {r.status === "aberto" && (
                  <div className="flex gap-2">
                    <button className={btnDark} disabled={pending} onClick={() => start(async () => { const x = await waDecide(r.id, "aprovar"); setNote(x.message); router.refresh(); })}>Aprovar</button>
                    <button className={btnLight} disabled={pending} onClick={() => { if (confirm(`Recusar ${r.data.full_name}? A pessoa recebe uma mensagem educada.`)) start(async () => { const x = await waDecide(r.id, "recusar"); setNote(x.message); router.refresh(); }); }}>Recusar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "Conversas" && <Conversations conversations={data.conversations} />}

      {tab === "Opt-outs" && (
        <section className={`${card} mt-5`}>
          <p className={eyebrow}>Pediram para sair ({data.optOuts.length})</p>
          <ul className="mt-3 divide-y divide-line text-[14px]">
            {data.optOuts.map((o) => (
              <li key={o.phone_e164} className="flex items-center justify-between py-2.5">
                <span>{o.phone_e164}</span>
                <span className="flex items-center gap-3 text-ink-soft">
                  {fmt(o.created_at)}
                  <button className="text-[13px] underline" onClick={async () => { if (!confirm("Voltar a enviar mensagens para este número?")) return; await supabase.from("whatsapp_opt_out").delete().eq("phone_e164", o.phone_e164); router.refresh(); }}>remover</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      </fieldset>
    </div>
  );
}

function Templates({ templates, edName, team, onNote }: { templates: Template[]; edName: (id: string) => string; team: WaData["team"]; onNote: (s: string) => void }) {
  const supabase = useMemo(() => browserClient(), []);
  const router = useRouter();
  const editionIds = [...new Set(templates.map((t) => t.edition_id))];
  const [ed, setEd] = useState(editionIds[0] ?? "");
  const list = templates.filter((t) => t.edition_id === ed).sort((a, b) => Object.keys(KIND).indexOf(a.kind) - Object.keys(KIND).indexOf(b.kind));

  return (
    <div className="mt-5 grid gap-5">
      <select className={`${input} max-w-sm`} value={ed} onChange={(e) => setEd(e.target.value)}>
        {editionIds.map((id) => <option key={id} value={id}>{edName(id)}</option>)}
      </select>
      <p className="text-[13px] text-ink-soft">
        Variáveis: {"{nome} {data} {hora} {local} {site} {waze} {maps} {patrocinador} {palestrante} {programacao} {edicao}"}. Horários em Florianópolis.
      </p>
      {list.map((t) => <TemplateCard key={t.id} t={t} team={team} onNote={onNote} onSaved={() => router.refresh()} supabase={supabase} />)}
    </div>
  );
}

function TemplateCard({ t, team, onNote, onSaved, supabase }: { t: Template; team: WaData["team"]; onNote: (s: string) => void; onSaved: () => void; supabase: ReturnType<typeof browserClient> }) {
  const [body, setBody] = useState(t.body);
  const [when, setWhen] = useState(toLocalInput(t.send_at));
  const [active, setActive] = useState(t.active);
  const [testTo, setTestTo] = useState(team[0]?.phone_e164 ?? "");
  const [busy, start] = useTransition();
  const dirty = body !== t.body || when !== toLocalInput(t.send_at);

  async function persist(patch: Partial<Template>) {
    const { error } = await supabase.from("whatsapp_templates").update(patch).eq("id", t.id);
    if (error) onNote(`Erro: ${error.message}`); else onSaved();
  }

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[18px] font-medium">{KIND[t.kind] ?? t.kind}</p>
          <p className="text-[13px] text-ink-soft">
            {t.kind === "confirmacao" ? "Sai na hora em que a pessoa confirma." : t.queued_at ? `Fila gerada em ${fmt(t.queued_at)}` : t.send_at ? `Programada para ${fmt(t.send_at)}` : "Sem horário"}
          </p>
        </div>
        <Toggle label={active ? "Ativa" : "Desligada"} on={active} onChange={(v) => { setActive(v); persist({ active: v }); }} />
      </div>
      <textarea className="mt-3 min-h-48 w-full rounded-2xl border border-line p-3.5 text-[14px] leading-relaxed outline-none focus:border-accent" value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="mt-3 flex flex-wrap items-end gap-3">
        {t.kind !== "confirmacao" && (
          <label className="block">
            <span className="text-[13px] font-medium text-ink-soft">Envio</span>
            <input type="datetime-local" className={`${input} mt-1`} value={when} onChange={(e) => setWhen(e.target.value)} />
          </label>
        )}
        <button className={btnDark} disabled={!dirty} onClick={() => persist({ body, send_at: t.kind === "confirmacao" ? null : fromLocalInput(when), ...(when !== toLocalInput(t.send_at) ? { queued_at: null } : {}) })}>Salvar</button>
        <span className="flex-1" />
        <select className={`${input} w-auto`} value={testTo} onChange={(e) => setTestTo(e.target.value)}>
          {team.map((m) => <option key={m.phone_e164} value={m.phone_e164}>{m.name}</option>)}
        </select>
        <button className={btnLight} disabled={busy || dirty} title={dirty ? "Salve antes de testar" : ""} onClick={() => start(async () => {
          const who = team.find((m) => m.phone_e164 === testTo);
          const r = await waSendTest(t.id, testTo, who?.name ?? "");
          onNote(`${KIND[t.kind]}: ${r.message}`);
        })}>Enviar teste</button>
      </div>
    </section>
  );
}

function Queue({ outbox, edName }: { outbox: Outbox[]; edName: (id: string | null) => string }) {
  const [st, setSt] = useState("");
  const [kind, setKind] = useState("");
  const kinds = [...new Set(outbox.map((o) => o.kind))];
  const rows = outbox.filter((o) => (!st || o.status === st) && (!kind || o.kind === kind));
  const count = (x: string) => outbox.filter((o) => o.status === x).length;
  return (
    <section className={`${card} mt-5`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className={`${eyebrow} mr-auto`}>Fila · {count("enviado")} enviadas · {count("pendente")} pendentes · {count("erro")} erros · {count("pulado")} puladas</p>
        <select className={`${input} w-auto`} value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">Todos status</option>
          {["pendente", "enviado", "erro", "pulado"].map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select className={`${input} w-auto`} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Todos tipos</option>
          {kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}
        </select>
      </div>
      {rows.length === 0 && <p className="mt-4 text-ink-soft">Nada por aqui.</p>}
      <ul className="mt-3 divide-y divide-line text-[14px]">
        {rows.map((o) => (
          <li key={o.id} className="grid gap-0.5 py-2.5 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <span className="font-medium">{o.rsvp?.person.full_name ?? o.to_phone}</span>
              <span className="text-ink-soft"> · {kindLabel(o.kind)} · {edName(o.edition_id)}</span>
              {o.error && <p className="truncate text-[12px] text-ink-soft" title={o.error}>{o.error}</p>}
            </div>
            <div className="flex items-center gap-2 text-[12px] text-ink-soft">
              {fmt(o.sent_at ?? o.scheduled_for)} <Pill s={o.status} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Conversations({ conversations }: { conversations: Conv[] }) {
  const [open, setOpen] = useState<string | null>(conversations[0]?.id ?? null);
  const c = conversations.find((x) => x.id === open);
  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[280px_1fr]">
      <section className={`${card} !p-2`}>
        {conversations.length === 0 && <p className="p-3 text-ink-soft">Nenhuma conversa ainda.</p>}
        {conversations.map((x) => {
          const last = x.messages[x.messages.length - 1];
          const name = x.kind === "grupo" ? "Grupo" : x.messages.find((m) => m.role === "user" && m.author_name)?.author_name ?? x.jid.replace(/@.*/, "");
          return (
            <button key={x.id} onClick={() => setOpen(x.id)} className={`block w-full rounded-2xl px-3 py-2.5 text-left ${open === x.id ? "bg-paper" : "hover:bg-paper/60"}`}>
              <span className="block truncate text-[14px] font-medium">{name}</span>
              <span className="block truncate text-[12px] text-ink-soft">{last?.text ?? ""}</span>
            </button>
          );
        })}
      </section>
      {c && (
        <section className={card}>
          <p className="text-[12px] text-ink-soft">{c.jid} · tokens: {c.tokens_in.toLocaleString("pt-BR")} entrada / {c.tokens_out.toLocaleString("pt-BR")} saída</p>
          <div className="mt-3 grid gap-2">
            {c.messages.map((m, i) => (
              <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2 text-[14px] ${m.role === "assistant" ? "ml-auto bg-[#e7f7ee]" : "bg-paper"}`}>
                {m.role === "user" && c.kind === "grupo" && <span className="block text-[12px] font-medium text-sky-700">{m.author_name}</span>}
                {m.text}
                <span className="mt-0.5 block text-right text-[11px] text-ink-soft">{fmt(m.created_at)}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
