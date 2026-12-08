import Link from "next/link";
import { requireStaff } from "@/lib/staff";
import { editionLabel, fmtDateLong } from "@/lib/format";
import { IconArrowRight } from "@/components/icons";

type Stat = {
  edition_id: string; number: number; title: string; starts_at: string;
  confirmados: number; aguardando: number; nao_vai: number; presentes: number; equipe: number; taxa_comparecimento: number | null;
};
type Recurring = { person_id: string; full_name: string; company: string | null; edicoes_confirmadas: number; edicoes_presente: number; ultima_edicao: number };

export default async function Dashboard() {
  const { supabase } = await requireStaff();
  const [{ data: stats }, { data: recurring }] = await Promise.all([
    supabase.from("edition_stats").select("*").order("number", { ascending: false }),
    supabase.from("recurring_people").select("*").order("edicoes_confirmadas", { ascending: false }).limit(50),
  ]);
  const list = (stats ?? []) as Stat[];
  const current = list[0];

  let inviters: [string, number][] = [];
  if (current) {
    const { data } = await supabase.from("rsvps").select("invited_by").eq("edition_id", current.edition_id).eq("status", "confirmado");
    const m = new Map<string, number>();
    (data ?? []).forEach((r: { invited_by: string | null }) => {
      const k = (r.invited_by ?? "—").trim().replace(/\s+/g, " ");
      const key = k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
      m.set(key, (m.get(key) ?? 0) + 1);
    });
    inviters = [...m].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
      {current && (
        <section>
          <h1 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Próxima edição</h1>
          <Link href={`/equipe/${current.number}`} className="mt-3 block rounded-2xl bg-navy-950 p-5 text-white shadow-[0_20px_40px_-24px_rgb(4_10_34/0.8)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-2xl font-black uppercase leading-tight">{editionLabel(current.number)} · {current.title}</p>
                <p className="mt-1 capitalize text-mist">{fmtDateLong(current.starts_at)}</p>
              </div>
              <IconArrowRight size={24} className="mt-1 shrink-0 text-gold" />
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3">
              {[
                ["Confirmados", current.confirmados],
                ["Presentes", current.presentes],
                ["Equipe", current.equipe],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.06] p-3">
                  <dd className="tabular text-3xl font-black">{v}</dd>
                  <dt className="text-[12px] font-semibold uppercase tracking-wider text-mist">{k}</dt>
                </div>
              ))}
            </dl>
          </Link>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Check-in", `/equipe/${current.number}/checkin`],
              ["Convidados", `/equipe/${current.number}`],
              ["Custos", `/equipe/${current.number}/custos`],
              ["Exportar", `/equipe/${current.number}/exportar`],
            ].map(([label, href]) => (
              <Link key={href} href={href} className="flex h-14 items-center justify-center rounded-xl border border-[#d3ddf0] bg-white text-[16px] font-extrabold hover:border-blue">
                {label}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Comparecimento por edição</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#dbe3f3] bg-white">
          <table className="w-full min-w-[520px] text-left text-[15px]">
            <thead className="border-b border-[#e6ecf7] text-[12px] uppercase tracking-wider text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-bold">Edição</th>
                <th className="px-3 py-3 text-right font-bold">Confirmados</th>
                <th className="px-3 py-3 text-right font-bold">Presentes</th>
                <th className="px-3 py-3 text-right font-bold">Taxa</th>
                <th className="px-3 py-3 text-right font-bold">Não vai</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {list.map((s) => (
                <tr key={s.edition_id} className="border-b border-[#eef2fa] last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/equipe/${s.number}`} className="font-bold hover:text-blue-strong">{editionLabel(s.number)} · {s.title}</Link>
                  </td>
                  <td className="px-3 py-3 text-right">{s.confirmados}</td>
                  <td className="px-3 py-3 text-right">{s.presentes}</td>
                  <td className="px-3 py-3 text-right font-bold">{s.taxa_comparecimento == null ? "—" : `${s.taxa_comparecimento}%`}</td>
                  <td className="px-3 py-3 text-right">{s.nao_vai}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        {inviters.length > 0 && (
          <section>
            <h2 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Quem mais convidou ({editionLabel(current!.number)})</h2>
            <ol className="mt-3 divide-y divide-[#eef2fa] rounded-2xl border border-[#dbe3f3] bg-white">
              {inviters.map(([name, n]) => (
                <li key={name} className="flex items-center justify-between px-4 py-3">
                  <span className="font-semibold">{name}</span>
                  <span className="tabular font-black text-blue-strong">{n}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <section>
          <h2 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Pessoas recorrentes</h2>
          {(recurring ?? []).length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-[#c9d5ef] p-5 text-ink-soft">
              Aparece aqui quem confirmou em 2 edições ou mais. Importe os CSVs das edições anteriores para enxergar o histórico.
            </p>
          ) : (
            <ol className="mt-3 divide-y divide-[#eef2fa] rounded-2xl border border-[#dbe3f3] bg-white">
              {(recurring as Recurring[]).map((r) => (
                <li key={r.person_id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.full_name}</span>
                    {r.company && <span className="block truncate text-sm text-ink-soft">{r.company}</span>}
                  </span>
                  <span className="tabular shrink-0 text-right text-sm text-ink-soft">
                    <strong className="text-base text-ink">{r.edicoes_confirmadas}</strong> edições · {r.edicoes_presente} presente
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
