import type { Metadata, Viewport } from "next";
import { Playfair_Display, Poppins } from "next/font/google";
import { siteUrl } from "@/lib/format";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-poppins",
  display: "swap",
});

const serif = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["italic"],
  variable: "--font-instrument",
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
  themeColor: "#0d2552",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${poppins.variable} ${serif.variable}`}>
      <body className="min-h-svh antialiased">{children}</body>
    </html>
  );
}
