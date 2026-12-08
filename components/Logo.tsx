import Link from "next/link";

export default function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} data-testid="header-logo" className="inline-flex items-center gap-2 text-lg font-bold">
      <span aria-hidden="true">🐱</span>
      <span>MeowBank</span>
    </Link>
  );
}
