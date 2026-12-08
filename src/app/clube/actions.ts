"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { adminClient } from "@/lib/supabase/admin";
import { AVATAR_BUCKET, CLUB_COOKIE, getClubProfile, getClubToken } from "@/lib/club";
import { isDemo } from "@/lib/demo";

export type ProfileState = { ok?: boolean; error?: string };

const MAX_UPLOAD = 6 * 1024 * 1024;

export async function saveProfile(_prev: ProfileState, fd: FormData): Promise<ProfileState> {
  const token = await getClubToken();
  if (!(await getClubProfile(token))) return { error: "Teu acesso expirou. Abre de novo teu link do clube." };
  if (isDemo()) return { ok: true };

  const bio = String(fd.get("bio") ?? "").slice(0, 160);
  const share = fd.get("share_contact") === "on";
  const { data, error } = await adminClient().rpc("club_update_profile", {
    p_token: token, p_bio: bio, p_share_contact: share,
  });
  if (error || data !== true) {
    if (error) console.error("[clube] salvar perfil:", error.message);
    return { error: "Não salvou. Tenta de novo em instantes." };
  }
  revalidatePath("/clube");
  return { ok: true };
}

export async function uploadPhoto(fd: FormData): Promise<ProfileState> {
  const token = await getClubToken();
  const me = await getClubProfile(token);
  if (!me) return { error: "Teu acesso expirou. Abre de novo teu link do clube." };

  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Escolhe uma foto." };
  if (file.size > MAX_UPLOAD) return { error: "Foto grande demais. Tenta uma de até 6 MB." };
  if (isDemo()) return { ok: true };

  let webp: Buffer;
  try {
    webp = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 })
      .rotate() // respeita a orientação EXIF do celular
      .resize(512, 512, { fit: "cover", position: "attention" })
      .webp({ quality: 80 })
      .toBuffer(); // sharp não copia EXIF (GPS etc.) por padrão
  } catch {
    return { error: "Não consegui ler essa imagem. Tenta uma foto JPG ou PNG." };
  }

  const db = adminClient();
  const path = `${me.id}/${randomBytes(9).toString("base64url")}.webp`;
  const up = await db.storage.from(AVATAR_BUCKET).upload(path, webp, { contentType: "image/webp", upsert: false });
  if (up.error) {
    console.error("[clube] upload:", up.error.message);
    return { error: "Não subiu a foto. Tenta de novo." };
  }

  const { data, error } = await db.rpc("club_set_photo", { p_token: token, p_path: path });
  const row = (data as { ok: boolean; old_path: string | null }[] | null)?.[0];
  if (error || !row?.ok) {
    if (error) console.error("[clube] set photo:", error.message);
    await db.storage.from(AVATAR_BUCKET).remove([path]);
    return { error: "Não salvou a foto. Tenta de novo." };
  }
  if (row.old_path) await db.storage.from(AVATAR_BUCKET).remove([row.old_path]);

  revalidatePath("/clube");
  revalidatePath("/clube/perfil");
  return { ok: true };
}

export async function removePhoto(): Promise<ProfileState> {
  const token = await getClubToken();
  if (!(await getClubProfile(token))) return { error: "Teu acesso expirou. Abre de novo teu link do clube." };
  if (isDemo()) return { ok: true };
  const db = adminClient();
  const { data, error } = await db.rpc("club_set_photo", { p_token: token, p_path: null });
  const row = (data as { ok: boolean; old_path: string | null }[] | null)?.[0];
  if (error || !row?.ok) return { error: "Não removeu. Tenta de novo." };
  if (row.old_path) await db.storage.from(AVATAR_BUCKET).remove([row.old_path]);
  revalidatePath("/clube");
  revalidatePath("/clube/perfil");
  return { ok: true };
}

/** Sai do clube neste aparelho (apaga o cookie; o link pessoal continua valendo). */
export async function leaveClub() {
  (await cookies()).delete(CLUB_COOKIE);
  redirect("/clube");
}
