import Image from "next/image";

/** Ikon logo MeowBank (kucing di atas kartu). Dekoratif: nama merek selalu ditulis sebagai teks di sebelahnya. */
export default function BrandIcon({ className, priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/meowbank-icon.png"
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      priority={priority}
      className={className}
    />
  );
}
