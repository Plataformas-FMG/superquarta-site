import type { Metadata, Viewport } from "next";
import { Montserrat } from "next/font/google";
import { siteUrl } from "@/lib/format";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Super Quarta · Floripa Mil Grau", template: "%s · Super Quarta" },
  description:
    "Encontro mensal de negócios e networking do Floripa Mil Grau. Toda segunda quarta-feira do mês, em Florianópolis.",
  openGraph: { type: "website", locale: "pt_BR", siteName: "Super Quarta" },
};

export const viewport: Viewport = {
  themeColor: "#040a22",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={montserrat.variable}>
      <body className="min-h-svh antialiased">{children}</body>
    </html>
  );
}
