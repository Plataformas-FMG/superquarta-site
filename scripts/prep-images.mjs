import sharp from "sharp";
const src = process.argv[2];
const out = "public/img/";
const jobs = [
  ["LOGO SUPER QUARTA.PNG", "logo-super-quarta.png", 1200, "png"],
  ["SUPER QUARTA - FOTO DECK.jpeg", "deck-lagoa.jpg", 1600, "jpg"],
  ["IMG_8492 (1).PNG", "equipe-deck.jpg", 1400, "jpg"],
  ["Super Quarta Edição Verão (09 12)@2x (1).png", "convite-03.jpg", 1400, "jpg"],
  ["Branca sem fundo.png", "sponsor-grupo-emanoel.png", 1000, "png"],
];
for (const [i, o, w, f] of jobs) {
  let p = sharp(src + "/" + i).rotate().resize({ width: w, withoutEnlargement: true });
  if (o.includes("emanoel")) p = sharp(src + "/" + i).trim().resize({ width: w, withoutEnlargement: true });
  p = f === "png" ? p.png({ compressionLevel: 9, palette: false }) : p.jpeg({ quality: 80, mozjpeg: true });
  const info = await p.toFile(out + o);
  console.log(o, info.width, info.height, Math.round(info.size / 1024) + "KB");
}
