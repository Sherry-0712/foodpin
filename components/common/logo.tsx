import Link from "next/link";

import { BRAND } from "@/lib/constants/brand";
import { cn } from "@/lib/utils";

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-mark.webp" alt="" aria-hidden width={32} height={32} className="size-8 rounded-lg" />
      <span className="flex items-baseline gap-1.5">
        <span className="text-lg">{BRAND.name}</span>
        <span className="text-xs font-medium text-muted-foreground">{BRAND.englishName}</span>
      </span>
    </Link>
  );
}
