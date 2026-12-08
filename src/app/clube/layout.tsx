import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Clube", template: "%s · Clube Super Quarta" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ClubLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate min-h-svh overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(120%_80%_at_50%_0%,rgb(31_143_255/0.28),transparent_70%)]" />
      <div className="mx-auto max-w-xl px-4 pb-[max(32px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
        {children}
      </div>
    </main>
  );
}
