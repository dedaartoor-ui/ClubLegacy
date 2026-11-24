import { useState, type ReactNode } from "react";
import { Link } from "wouter";
import { AlertTriangle, RotateCw } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
        <h1 className="text-3xl font-medium md:text-[2.15rem]" data-testid="text-page-title">{title}</h1>
        {description && <p className="mt-2 text-[0.95rem] leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function TermTag({ term, className }: { term: string; className?: string }) {
  return <span className={cn("term-tag inline-flex items-center rounded-md border bg-secondary/60 px-1.5 py-0.5 text-secondary-foreground", className)}>{term}</span>;
}

export function Pill({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "success" | "warn" | "danger" | "muted"; className?: string }) {
  const tones = {
    neutral: "bg-secondary text-secondary-foreground border-border",
    accent: "bg-accent text-accent-foreground border-primary/20",
    success: "bg-[hsl(160_30%_92%)] text-[hsl(160_40%_24%)] border-[hsl(160_25%_80%)]",
    warn: "bg-[hsl(42_70%_91%)] text-[hsl(32_60%_28%)] border-[hsl(40_50%_78%)]",
    danger: "bg-[hsl(356_60%_95%)] text-[hsl(356_55%_36%)] border-[hsl(356_45%_85%)]",
    muted: "bg-muted text-muted-foreground border-border",
  };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("surface flex flex-col items-center px-6 py-14 text-center", className)} data-testid="state-empty">
      {icon && <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground [&_svg]:h-5 [&_svg]:w-5">{icon}</div>}
      <h3 className="text-xl font-medium">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "We couldn't load this", message, onRetry, backHref }: { title?: string; message?: string; onRetry?: () => void; backHref?: string }) {
  return (
    <div className="surface flex flex-col items-center px-6 py-14 text-center" data-testid="state-error">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[hsl(356_60%_95%)] text-destructive"><AlertTriangle className="h-5 w-5" /></div>
      <h3 className="text-xl font-medium">{title}</h3>
      {message && <p className="mt-2 max-w-md text-sm text-muted-foreground">{message}</p>}
      <div className="mt-6 flex gap-2">
        {onRetry && <Button variant="outline" onClick={onRetry} data-testid="button-retry"><RotateCw /> Try again</Button>}
        {backHref && <Button asChild variant="ghost"><Link href={backHref}>Back to My Clubs</Link></Button>}
      </div>
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" data-testid="state-loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="surface p-5">
          <Skeleton className="mb-3 h-4 w-1/3" />
          <Skeleton className="mb-2 h-3 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div data-testid="state-loading">
      <Skeleton className="mb-3 h-3 w-24" />
      <Skeleton className="mb-8 h-9 w-72" />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="surface p-5"><Skeleton className="mb-3 h-3 w-20" /><Skeleton className="h-7 w-12" /></div>)}
      </div>
      <ListSkeleton rows={3} />
    </div>
  );
}

export function Confirm({ open, onOpenChange, title, description, confirmLabel, destructive, onConfirm, children, confirmDisabled }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description: ReactNode; confirmLabel: string; destructive?: boolean;
  onConfirm: () => Promise<unknown> | unknown; children?: ReactNode; confirmDisabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="font-display text-xl font-medium">{title}</AlertDialogTitle>
          <AlertDialogDescription asChild><div className="text-sm leading-relaxed text-muted-foreground">{description}</div></AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} data-testid="button-confirm-cancel">Cancel</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={busy || confirmDisabled}
            data-testid="button-confirm"
            onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}
          >
            {busy ? "Working..." : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function FieldError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="mt-1.5 text-xs font-medium text-destructive">{children}</p>;
}
