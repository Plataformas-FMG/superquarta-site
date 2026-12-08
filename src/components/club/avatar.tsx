import Image from "next/image";

const initials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
};

/** Foto do membro (URL assinada do bucket privado) ou iniciais. */
export function Avatar({ name, src, size = 56, className = "" }: { name: string; src: string | null; size?: number; className?: string }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-navy-700 to-navy-800 font-black text-blue-soft ring-2 ring-white/10 ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {src ? (
        <Image src={src} alt="" fill sizes={`${size}px`} unoptimized className="object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
    </span>
  );
}
