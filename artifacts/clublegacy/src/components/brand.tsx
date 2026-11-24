import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("h-8 w-8 shrink-0", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="hsl(var(--primary))" />
      <rect x="14" y="17" width="26" height="8" rx="4" fill="hsl(var(--primary-foreground))" opacity=".55" />
      <rect x="19" y="28" width="26" height="8" rx="4" fill="hsl(var(--primary-foreground))" opacity=".8" />
      <rect x="24" y="39" width="26" height="8" rx="4" fill="hsl(var(--primary-foreground))" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-[1.2rem] font-semibold tracking-tight">ClubLegacy</span>
    </span>
  );
}

export const TAGLINE = "Your experience ends. Your knowledge doesn't.";
