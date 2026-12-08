import Image from "next/image";

import { avatarUrl } from "@/lib/demo-accounts";

/** Foto profil karakter akun demo. Dekoratif bila nama sudah tertulis di dekatnya (alt kosong). */
export default function UserAvatar({
  username,
  size = 32,
  className = "",
  testId,
}: {
  username: string;
  size?: number;
  className?: string;
  testId?: string;
}) {
  return (
    <Image
      src={avatarUrl(username)}
      alt=""
      width={size}
      height={size}
      id={testId} data-testid={testId}
      className={`shrink-0 rounded-full ${className}`}
    />
  );
}
