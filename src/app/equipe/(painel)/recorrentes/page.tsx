import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Pessoas recorrentes" };

type Recurring = { person_id: string; full_name: string; company: string | null; edicoes_confirmadas: number; edicoes_presente: number; ultima_edicao: number };

export default async function RecurringPage() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("recurring_people").select("*").order("edicoes_confirmadas", { ascending: false }).limit(300);
  const list = (data ?? []) as Recurring[];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-8">
      <p className="text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft">Todas as edições</p>
      <h1 className="mt-2 text-[34px] font-medium leading-[1.06] tracking-[-0.02em] sm:text-5xl">
        Pessoas <span className="accent-serif text-accent">recorrentes</span>
      </h1>
      <p className="mt-3 text-ink-soft">Quem confirmou em 2 edições ou mais.</p>
      {list.length === 0 ? (
        <p className="mt-6 rounded-[28px] border border-line bg-white p-5 text-ink-soft">Ninguém ainda.</p>
      ) : (
        <ol className="mt-6 divide-y divide-line/70 rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]">
          {list.map((r) => (
            <li key={r.person_id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="min-w-0">
                <span className="block truncate font-medium">{r.full_name}</span>
                {r.company && <span className="block truncate text-[13px] text-ink-soft">{r.company}</span>}
              </span>
              <span className="tabular shrink-0 text-right text-[13px] text-ink-soft">
                <strong className="text-[15px] font-semibold text-ink">{r.edicoes_confirmadas}</strong> edições · {r.edicoes_presente} foi
              </span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
