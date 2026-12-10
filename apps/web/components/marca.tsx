import { cn } from "cn";
import Link from "next/link";

/** Logo: una navaja estilizada y el nombre. */
export function Marca({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 font-heading text-xl font-semibold tracking-tight",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-8 shrink-0 text-primary"
      >
        <rect width="32" height="32" rx="8" fill="currentColor" />
        <path
          d="M9 22.5 21.5 10c1.2-1.2 3-.9 3.6.5L12 23.5z"
          fill="var(--primary-foreground)"
        />
        <circle cx="10" cy="23" r="2.2" fill="var(--primary-foreground)" />
      </svg>
      Barbería Filo
    </Link>
  );
}
