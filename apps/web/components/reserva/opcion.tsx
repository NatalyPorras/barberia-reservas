import { cn } from "cn";
import { ChevronRight } from "lucide-react";

/** Tarjeta que se toca para elegir y pasar al siguiente paso. */
export function Opcion({
  elegida,
  onClick,
  children,
}: {
  elegida: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-muted sm:p-5",
        elegida && "border-primary ring-1 ring-primary",
      )}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight
        aria-hidden="true"
        className="size-5 shrink-0 text-muted-foreground"
      />
    </button>
  );
}
