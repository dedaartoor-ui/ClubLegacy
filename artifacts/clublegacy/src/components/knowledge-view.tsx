import { History, ExternalLink } from "lucide-react";
import type { Knowledge } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Pill, TermTag } from "@/components/kit";
import { fmtDate } from "@/lib/club";

export function TypeBadge({ type }: { type: string }) {
  return type === "guide" ? <Pill tone="neutral">Task Guide</Pill> : <Pill tone="accent">Learning Journal</Pill>;
}

export function KnowledgeMeta({ k }: { k: Knowledge }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground/80">{k.author}</span>
      <span>{k.position}</span>
      <TermTag term={k.term} />
      <span>Created {fmtDate(k.createdAt)}</span>
      {k.updatedAt && k.updatedAt !== k.createdAt && <span>Updated {fmtDate(k.updatedAt)}</span>}
    </div>
  );
}

export function HistoricalNotice({ k }: { k: Knowledge }) {
  if (!k.historical) return null;
  return (
    <div className="flex gap-3 rounded-xl border border-[hsl(40_50%_78%)] bg-[hsl(42_70%_95%)] p-3 text-sm text-[hsl(32_60%_26%)]">
      <History className="mt-0.5 h-4 w-4 shrink-0" />
      <span>From the {k.term} term. This record is read-only history: useful context, not confirmed current procedure.</span>
    </div>
  );
}

function Section({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <section>
      <div className="eyebrow mb-1.5">{label}</div>
      <p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">{text}</p>
    </section>
  );
}

export function KnowledgeBody({ k }: { k: Knowledge }) {
  if (k.type === "journal") {
    return (
      <div className="space-y-5">
        <Section label="What happened" text={k.happened} />
        <Section label="What was learned" text={k.learned} />
        <Section label="What future executives should know" text={k.advice} />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <Section label="Purpose" text={k.purpose} />
      {!!k.steps?.length && (
        <section>
          <div className="eyebrow mb-2">Steps</div>
          <ol className="space-y-2">
            {k.steps.map((s, i) => (
              <li key={i} className="flex gap-3 rounded-xl border bg-background/60 p-3">
                <span className="term-tag flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">{i + 1}</span>
                <span className="whitespace-pre-wrap text-sm leading-relaxed">{s}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <Section label="Important deadlines" text={k.deadlines} />
      <Section label="Common mistakes and tips" text={k.tips} />
      {!!k.links?.filter(Boolean).length && (
        <section>
          <div className="eyebrow mb-1.5">Resources</div>
          <ul className="space-y-1">
            {k.links.filter(Boolean).map((l, i) => (
              <li key={i}><a href={l} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 break-all text-sm text-primary underline-offset-4 hover:underline">{l}<ExternalLink className="h-3 w-3 shrink-0" /></a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function KnowledgeDialog({ k, onOpenChange }: { k: Knowledge | null; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={!!k} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto rounded-2xl">
        {k && (
          <div className="space-y-5">
            <div className="space-y-3 pr-6">
              <div className="flex flex-wrap gap-2"><TypeBadge type={k.type} /><Pill tone="muted">{k.category}</Pill>{k.historical && <Pill tone="warn">Historical</Pill>}</div>
              <DialogTitle className="font-display text-2xl font-medium leading-tight">{k.title}</DialogTitle>
              <DialogDescription asChild><div><KnowledgeMeta k={k} /></div></DialogDescription>
            </div>
            <HistoricalNotice k={k} />
            <KnowledgeBody k={k} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
