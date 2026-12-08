"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removePhoto, saveProfile, uploadPhoto, type ProfileState } from "@/app/clube/actions";
import { Avatar } from "@/components/club/avatar";
import { IconCheck } from "@/components/icons";

type Props = {
  name: string;
  photo: string | null;
  bio: string | null;
  shareContact: boolean;
  phoneLabel: string;
  instagram: string | null;
};

/** Reduz a foto no próprio celular antes de subir (o servidor ainda recorta em 512×512). */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    return blob ?? file;
  } catch {
    return file; // formato que o navegador não abre: o servidor tenta
  }
}

export function ProfileForm({ name, photo, bio, shareContact, phoneLabel, instagram }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoMsg, setPhotoMsg] = useState<ProfileState>({});
  const [uploading, startUpload] = useTransition();
  const [state, action, saving] = useActionState(saveProfile, {});
  const [bioLen, setBioLen] = useState(bio?.length ?? 0);
  const [share, setShare] = useState(shareContact);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoMsg({});
    setPreview(URL.createObjectURL(file));
    startUpload(async () => {
      const fd = new FormData();
      fd.append("photo", await shrink(file), "foto.jpg");
      const res = await uploadPhoto(fd);
      setPhotoMsg(res);
      if (res.error) setPreview(null);
      else router.refresh();
    });
  }

  function onRemove() {
    setPhotoMsg({});
    startUpload(async () => {
      const res = await removePhoto();
      setPhotoMsg(res);
      if (!res.error) {
        setPreview(null);
        router.refresh();
      }
    });
  }

  const shownPhoto = preview ?? photo;

  return (
    <div className="space-y-6">
      <section className="flex items-center gap-5 rounded-2xl border border-white/10 bg-navy-900/60 p-4">
        <Avatar name={name} src={shownPhoto} size={104} className={uploading ? "opacity-60" : ""} />
        <div className="min-w-0 flex-1">
          <input ref={fileRef} type="file" accept="image/*" onChange={onPick} className="sr-only" id="foto" />
          <label htmlFor="foto" aria-disabled={uploading}
            className={`flex h-12 cursor-pointer items-center justify-center rounded-xl bg-blue px-4 text-[15px] font-extrabold text-white active:scale-[0.98] ${uploading ? "pointer-events-none opacity-60" : ""}`}>
            {uploading ? "Enviando…" : shownPhoto ? "Trocar foto" : "Pôr foto"}
          </label>
          {shownPhoto && !uploading && (
            <button type="button" onClick={onRemove} className="mt-1 h-10 w-full text-[14px] font-bold text-mist underline underline-offset-4">
              Remover foto
            </button>
          )}
          <p aria-live="polite" className={`mt-1 text-[13px] font-semibold ${photoMsg.error ? "text-[#ff9c9f]" : "text-ok"}`}>
            {photoMsg.error ?? (photoMsg.ok ? "Foto salva!" : "")}
          </p>
        </div>
      </section>

      <form action={action} className="space-y-6">
        <label className="block">
          <span className="text-[15px] font-bold">Uma linha sobre ti</span>
          <span className="mt-0.5 block text-[13px] text-mist">O que tu faz ou que tipo de conexão tu procura.</span>
          <textarea
            name="bio" defaultValue={bio ?? ""} maxLength={160} rows={3} onChange={(e) => setBioLen(e.target.value.length)}
            placeholder="Ex.: Tenho uma agência de turismo e busco parceiros em hotelaria."
            className="mt-2 w-full resize-none rounded-2xl border border-white/15 bg-navy-900/70 p-4 text-[16px] leading-snug text-white placeholder:text-mist/60 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/25"
          />
          <span className="tabular mt-1 block text-right text-[12px] text-mist">{bioLen}/160</span>
        </label>

        <label className={`flex cursor-pointer gap-3.5 rounded-2xl border p-4 transition-colors ${share ? "border-ok/60 bg-ok/10" : "border-white/15 bg-navy-900/60"}`}>
          <input type="checkbox" name="share_contact" checked={share} onChange={(e) => setShare(e.target.checked)} className="peer sr-only" />
          <span aria-hidden className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg border-2 peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-gold ${share ? "border-ok bg-ok" : "border-white/40"}`}>
            {share && <IconCheck size={18} strokeWidth={3} />}
          </span>
          <span className="min-w-0">
            <span className="block text-[16px] font-extrabold leading-snug">Liberar meu contato pro clube</span>
            <span className="mt-1 block text-[14px] leading-snug text-mist">
              Membros do clube vão ver meu WhatsApp {phoneLabel && <strong className="font-bold text-white">{phoneLabel}</strong>}
              {instagram && <> e Instagram <strong className="font-bold text-white">@{instagram}</strong></>} e poderão me chamar.
              Posso desligar quando quiser. Sem isso, só nome, empresa, cargo, foto e bio aparecem.
            </span>
          </span>
        </label>

        <button disabled={saving}
          className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-blue text-[17px] font-extrabold text-white shadow-[0_12px_28px_-10px_rgb(31_143_255/0.9)] active:scale-[0.98] disabled:opacity-60">
          {saving ? "Salvando…" : "Salvar perfil"}
        </button>
        <p aria-live="polite" className={`-mt-3 text-center text-[14px] font-semibold ${state.error ? "text-[#ff9c9f]" : "text-ok"}`}>
          {state.error ?? (state.ok && !saving ? "Perfil salvo!" : "")}
        </p>
      </form>
    </div>
  );
}
