// Segunda leva de imagens: logo do Floripa Mil Grau e fotos extras da pasta mestra.
// Uso: node scripts/prep-images-2.mjs "<pasta mestra>" "<Desktop>"
import sharp from "sharp";
const [master, desktop] = process.argv.slice(2);
const out = "public/img/";
const jobs = [
  [desktop + "/LOGO FMG GRANDE.png", "logo-fmg.png", 900, "png", true],
  [desktop + "/LOGO FMG + MASCARA.PNG", "logo-fmg-mascara.png", 600, "png", true],
  [master + "/IMG_7248.JPG", "lagoa-panorama.jpg", 2000, "jpg"],
  [master + "/IMG_7335.JPG", "deck-mirante.jpg", 1200, "jpg"],
  [master + "/IMG_7333.JPG", "deck-guarda-corpo.jpg", 1200, "jpg"],
  [master + "/fxn 2026-09-16 1240493BC9DFCC28A1.jpg", "conversa.jpg", 1200, "jpg"],
  [master + "/IMG_7331.JPG", "roda.jpg", 1600, "jpg"],
  [master + "/IMG_7238.JPG", "casa-deck.jpg", 1200, "jpg"],
  [master + "/IMG_7239.JPG", "sol-mansao.jpg", 1200, "jpg"],
];
for (const [i, o, w, f, trim] of jobs) {
  let p = sharp(i).rotate();
  if (trim) p = p.trim();
  p = p.resize({ width: w, withoutEnlargement: true });
  p = f === "png" ? p.png({ compressionLevel: 9 }) : p.jpeg({ quality: 78, mozjpeg: true });
  const info = await p.toFile(out + o);
  console.log(o, info.width + "x" + info.height, Math.round(info.size / 1024) + "KB");
}
