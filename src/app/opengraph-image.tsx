import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getCurrentEdition } from "@/lib/data";
import { editionLabel, fmtDay, fmtMonthName, fmtTime } from "@/lib/format";

export const alt = "Super Quarta · Floripa Mil Grau";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function OgImage() {
  const [logo, photo, e] = await Promise.all([
    readFile(join(process.cwd(), "public/img/logo-og.png"), "base64"),
    readFile(join(process.cwd(), "public/img/deck-lagoa.jpg"), "base64"),
    getCurrentEdition().catch(() => null),
  ]);

  const line1 = e ? `${fmtDay(e.starts_at)} de ${fmtMonthName(e.starts_at)} · ${fmtTime(e.starts_at)}` : "Toda segunda quarta do mês";
  const line2 = e?.venue_name ?? "Florianópolis";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#040a22", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/jpeg;base64,${photo}`} alt="" width={1200} height={2133}
          style={{ position: "absolute", top: -900, left: 0, width: 1200, height: 2133, objectFit: "cover" }} />
        <div style={{ position: "absolute", inset: 0, display: "flex",
          background: "linear-gradient(90deg, rgba(4,10,34,0.97) 0%, rgba(4,10,34,0.85) 48%, rgba(4,10,34,0.15) 100%)" }} />
        <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 64px", width: 700 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${logo}`} alt="" width={520} height={253} />
          <div style={{ display: "flex", marginTop: 22, background: "#f5c14f", color: "#040a22", fontSize: 26, fontWeight: 800,
            letterSpacing: 6, padding: "10px 22px", textTransform: "uppercase", alignSelf: "flex-start" }}>
            {e ? `${editionLabel(e.number)} · ${e.title}` : "Negócios & networking"}
          </div>
          <div style={{ display: "flex", marginTop: 28, color: "#fff", fontSize: 40, fontWeight: 800 }}>{line1}</div>
          <div style={{ display: "flex", marginTop: 6, color: "#b9c8ea", fontSize: 30, fontWeight: 600 }}>{line2}</div>
        </div>
      </div>
    ),
    size,
  );
}
