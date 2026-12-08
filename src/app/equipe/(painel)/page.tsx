import Link from "next/link";
import { requireStaff } from "@/lib/staff";
import { editionLabel, fmtBRL, fmtDateLong, fmtDateTime } from "@/lib/format";
import { inviterKey } from "@/lib/site";
import { IconArrowRight } from "@/components/icons";
import { InviterRanking, type InviterItem } from "@/components/staff/inviter-ranking";

type Stat = {
  edition_id: string; number: number; title: string; starts_at: string;
  confirmados: number; aguardando: number; nao_vai: number; presentes: number; equipe: number; taxa_comparecimento: number | null;
};
type Rsvp = { edition_id: string; person_id: string; invited_by: string | null; status: string; kind: string; checked_in_at: string | null; created_at: string; person: { full_name: string; company: string | null } | null };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const card = "rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">{children}</h2>;
}

function Kpi({ label, value, hint, tone = "ink" }: { label: string; value: string | number; hint?: string; tone?: "ink" | "accent" | "ok" }) {
  const color = { ink: "text-ink", accent: "text-accent", ok: "text-ok" }[tone];
  return (
    <div className={`${card} min-w-0 p-4 sm:p-5`}>
      <dt className="text-[13px] font-medium text-ink-soft">{label}</dt>
      <dd className={`tabular mt-1 font-medium leading-none tracking-[-0.02em] ${String(value).length > 6 ? "text-[22px] sm:text-[28px]" : "text-[34px]"} ${color}`}>{value}</dd>
      {hint && <p className="mt-2 text-[12px] text-ink-soft">{hint}</p>}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ edicao?: string }> }) {
  const { supabase } = await requireStaff();
  const { edicao } = await searchParams;

  const { data: stats } = await supabase.from("edition_stats").select("*").order("number", { ascending: false });
  const list = (stats ?? []) as Stat[];
  const all = edicao === "todas";
  const current = all ? undefined : list.find((s) => String(s.number) === edicao) ?? list[0];

  // convites e presença (de uma edição ou de todas)
  let q = supabase.from("rsvps").select("edition_id, person_id, invited_by, status, kind, checked_in_at, created_at, person:people(full_name, company)");
  if (current) q = q.eq("edition_id", current.edition_id);
  const { data: rsvpData } = await q;
  const rsvps = (rsvpData ?? []) as unknown as Rsvp[];

  const byInviter = new Map<string, InviterItem>();
  for (const r of rsvps) {
    if (r.kind === "equipe" || r.status !== "confirmado") continue;
    const k = inviterKey(r.invited_by);
    const v = byInviter.get(k) ?? { name: k, conf: 0, pres: 0, guests: [] };
    v.conf++;
    if (r.checked_in_at) v.pres++;
    v.guests.push({ name: r.person?.full_name ?? "—", company: r.person?.company?.trim() || null, present: Boolean(r.checked_in_at) });
    byInviter.set(k, v);
  }
  const inviters = [...byInviter.values()].sort((a, b) => b.conf - a.conf).slice(0, 10);
  inviters.forEach((v) => v.guests.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")));

  const latest = rsvps
    .filter((r) => r.kind !== "equipe" && r.status === "confirmado")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  // custos da edição escolhida
  let money: { previsto: number; entrada: number } | null = null;
  if (current) {
    const [{ data: costs }, { data: sps }] = await Promise.all([
      supabase.from("costs").select("total, status").eq("edition_id", current.edition_id),
      supabase.from("sponsors").select("amount").eq("edition_id", current.edition_id),
    ]);
    const previsto = (costs ?? []).filter((c) => c.status !== "cancelado").reduce((s, c) => s + Number(c.total), 0);
    const entrada = (sps ?? []).reduce((s, x) => s + Number(x.amount ?? 0), 0);
    if (previsto || entrada) money = { previsto, entrada };
  }

  const sum = (k: keyof Stat) => list.reduce((s, x) => s + Number(x[k] ?? 0), 0);
  const past = list.filter((s) => s.presentes > 0);
  const rate = (conf: number, pres: number) => (conf ? Math.round((pres / conf) * 100) : null);
  const allRate = rate(past.reduce((s, x) => s + x.confirmados, 0), past.reduce((s, x) => s + x.presentes, 0));
  const uniquePeople = new Set(rsvps.filter((r) => r.kind !== "equipe").map((r) => r.person_id)).size;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8">
      {/* cabeçalho */}
      <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">
        {all ? `${list.length} edições` : current && <>{editionLabel(current.number)} · {cap(fmtDateLong(current.starts_at))}</>}
      </p>
      <h1 className="mt-2 text-[34px] font-medium leading-[1.06] tracking-[-0.02em] sm:text-5xl">
        {all ? (
          <>Todas as <span className="accent-serif text-accent">edições</span></>
        ) : (
          current && <>{current.title.replace(/\S+$/, "")}<span className="accent-serif text-accent">{current.title.match(/\S+$/)?.[0]}</span></>
        )}
      </h1>

      {/* atalhos da edição */}
      {current && (
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link href={`/equipe/${current.number}/checkin`} className="group inline-flex h-12 items-center gap-3 rounded-full bg-sky-950 pl-1.5 pr-5 text-[15px] font-medium text-white transition-colors hover:bg-sky-900">
            <span className="grid size-9 place-items-center rounded-full bg-white text-sky-950 transition-transform group-hover:translate-x-0.5"><IconArrowRight size={18} /></span>
            Check-in
          </Link>
          {[
            ["Convidados", `/equipe/${current.number}`],
            ["Custos", `/equipe/${current.number}/custos`],
            ["Exportar", `/equipe/${current.number}/exportar`],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="inline-flex h-12 items-center rounded-full border border-line bg-white px-5 text-[15px] font-medium transition-colors hover:border-accent/50">
              {label}
            </Link>
          ))}
        </div>
      )}

      {/* números */}
      <dl className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {all ? (
          <>
            <Kpi label="Confirmações" value={sum("confirmados")} hint="somando todas as edições" />
            <Kpi label="Presenças" value={sum("presentes")} tone="ok" />
            <Kpi label="Comparecimento" value={allRate == null ? "—" : `${allRate}%`} tone="accent" hint="edições que já aconteceram" />
            <Kpi label="Pessoas diferentes" value={uniquePeople} hint="convidados, sem a equipe" />
          </>
        ) : (
          current && (
            <>
              <Kpi label="Confirmados" value={current.confirmados} />
              <Kpi label="Aguardando" value={current.aguardando} hint={`${current.nao_vai} disseram que não vão`} />
              <Kpi label="Presentes" value={current.presentes} tone="ok" hint={`+ ${current.equipe} da equipe`} />
              <Kpi
                label={money ? "Custo previsto" : "Comparecimento"}
                value={money ? fmtBRL(money.previsto) : current.taxa_comparecimento == null ? "—" : `${current.taxa_comparecimento}%`}
                tone="accent"
                hint={money ? `${fmtBRL(money.entrada)} de patrocínio` : undefined}
              />
            </>
          )
        )}
      </dl>

      {/* comparativo */}
      <section className="mt-12">
        <Eyebrow>Comparecimento por edição</Eyebrow>
        <div className={`${card} mt-4 overflow-x-auto`}>
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <thead className="text-[12px] uppercase tracking-wider text-ink-soft">
              <tr className="border-b border-line">
                <th className="px-5 py-4 font-semibold">Edição</th>
                <th className="px-3 py-4 text-right font-semibold">Confirmados</th>
                <th className="px-3 py-4 text-right font-semibold">Presentes</th>
                <th className="w-[30%] px-5 py-4 font-semibold">Comparecimento</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {list.map((s) => {
                const r = s.presentes ? rate(s.confirmados, s.presentes) : null;
                const sel = current?.edition_id === s.edition_id;
                return (
                  <tr key={s.edition_id} className={`border-b border-line/70 last:border-0 ${sel ? "bg-[#eef6ff]" : ""}`}>
                    <td className="px-5 py-3.5">
                      <Link href={`/equipe?edicao=${s.number}`} className="font-medium hover:text-accent">
                        {editionLabel(s.number)} · {s.title}
                      </Link>
                    </td>
                    <td className="px-3 py-3.5 text-right">{s.confirmados}</td>
                    <td className="px-3 py-3.5 text-right">{s.presentes || "—"}</td>
                    <td className="px-5 py-3.5">
                      {r == null ? (
                        <span className="text-[13px] text-ink-soft">ainda não aconteceu</span>
                      ) : (
                        <span className="flex items-center gap-3">
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper">
                            <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(r, 100)}%` }} />
                          </span>
                          <span className="w-10 text-right font-medium">{r}%</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <section>
          <Eyebrow>Quem mais convidou {current ? `· ${editionLabel(current.number)}` : "· geral"}</Eyebrow>
          {inviters.length === 0 ? (
            <p className={`${card} mt-4 p-5 text-ink-soft`}>Ninguém confirmado ainda.</p>
          ) : (
            <InviterRanking items={inviters} />
          )}
        </section>

        <section>
          <Eyebrow>Últimos 5 confirmados</Eyebrow>
          {latest.length === 0 ? (
            <p className={`${card} mt-4 p-5 text-ink-soft`}>Ninguém confirmado ainda.</p>
          ) : (
            <ol className={`${card} mt-4 divide-y divide-line/70`}>
              {latest.map((r) => (
                <li key={`${r.edition_id}-${r.person_id}`} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.person?.full_name ?? "—"}</span>
                    <span className="block truncate text-[13px] text-ink-soft">
                      {r.person?.company?.trim() || "sem empresa"} · conv. <span className="font-medium text-ink">{inviterKey(r.invited_by)}</span>
                    </span>
                  </span>
                  <span className="tabular shrink-0 text-[13px] text-ink-soft">{fmtDateTime(r.created_at)}</span>
                </li>
              ))}
            </ol>
          )}
          <Link href="/equipe/recorrentes" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-[14px] font-medium hover:border-accent/50">
            Pessoas recorrentes <IconArrowRight size={16} />
          </Link>
        </section>
      </div>
    </main>
  );
}
