import Link from "next/link";
import { Recycle } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("flex items-center gap-2 font-semibold text-lg", className)}
    >
      <span className="flex size-8 items-center justify-center rounded-md bg-brand text-brand-foreground">
        <Recycle className="size-5" aria-hidden />
      </span>
      <span>
        Scrap<span className="text-brand">Setu</span>
      </span>
    </Link>
  );
}
