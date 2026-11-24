import { useState } from "react";
import { Link } from "wouter";
import { ArrowRight, BookOpen, ClipboardList, Inbox, Library, ListOrdered, Plus, Vote } from "lucide-react";
import type { Knowledge, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { EmptyState, Pill, TermTag } from "@/components/kit";
import { KnowledgeDialog, TypeBadge } from "@/components/knowledge-view";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { fmtDate, PROPOSAL_LABEL } from "@/lib/club";

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="surface p-5">
      <div className="eyebrow mb-2">{label}</div>
      <div className="font-display text-3xl" data-testid={"stat-" + label.toLowerCase().replace(/\s+/g, "-")}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Dashboard({ ws }: { ws: Workspace }) {
  const [open, setOpen] = useState<Knowledge | null>(null);
  const root = "/clubs/" + ws.club.id;
  const d = ws.dashboard;
  const recent = [...ws.knowledge].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
  const openProps = ws.proposals.filter((p) => p.status === "open").slice(0, 4);
  const first = ws.me.name.split(" ")[0];
  return (
    <>
      <div className="mb-8">
        <div className="eyebrow mb-2">{ws.club.name} · {ws.club.university}</div>
        <h1 className="text-3xl font-medium md:text-[2.4rem]" data-testid="text-welcome">Welcome back, {first}.</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>You're</span><span className="font-semibold text-foreground" data-testid="text-position">{ws.me.position}</span><span>for</span><TermTag term={ws.me.term} />
          {ws.club.isAdmin && <Pill tone="accent">Administrator</Pill>}
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Historical entries" value={d.historicalCount} hint={"From earlier " + ws.me.position + " terms"} />
        <Stat label="Role knowledge" value={d.knowledgeCount} hint={d.journalCount + " journals · " + d.guideCount + " guides"} />
        <Stat label="Open proposals" value={d.openProposals} hint="Club-wide" />
        <div className="surface p-5">
          <div className="eyebrow mb-2">Onboarding</div>
          {ws.onboarding ? (
            <>
              <div className="font-display text-3xl" data-testid="stat-onboarding">{Math.round(d.onboardingProgress)}%</div>
              <Progress value={d.onboardingProgress} className="mt-3 h-1.5" />
            </>
          ) : <div className="text-sm text-muted-foreground">No handover assigned yet.</div>}
        </div>
      </div>

      <div className="mb-8 flex flex-wrap gap-2">
        <Button asChild data-testid="button-quick-journal"><Link href={root + "/journals?new=journal"}><Plus /> Learning Journal</Link></Button>
        <Button asChild variant="outline" data-testid="button-quick-guide"><Link href={root + "/journals?new=guide"}><ListOrdered /> Task Guide</Link></Button>
        <Button asChild variant="outline"><Link href={root + "/onboarding"}><ClipboardList /> Onboarding</Link></Button>
        <Button asChild variant="outline"><Link href={root + "/library"}><Library /> Library</Link></Button>
        {ws.club.isAdmin && d.pendingRequests > 0 && <Button asChild variant="secondary"><Link href={root + "/requests"}><Inbox /> {d.pendingRequests} pending request{d.pendingRequests === 1 ? "" : "s"}</Link></Button>}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-medium">Recent {ws.me.position} knowledge</h2><Link href={root + "/library"} className="text-sm text-primary hover:underline">Library</Link></div>
          {recent.length ? (
            <div className="surface divide-y overflow-hidden">
              {recent.map((k) => (
                <button key={k.id} onClick={() => setOpen(k)} className="flex w-full items-start gap-3 p-4 text-left hover-elevate" data-testid={"row-recent-" + k.id}>
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary">{k.type === "guide" ? <ListOrdered className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{k.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><TypeBadge type={k.type} /><span>{k.author}</span><TermTag term={k.term} />{k.historical && <Pill tone="warn">Historical</Pill>}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : <EmptyState icon={<BookOpen />} title="Nothing recorded for this role yet" description="Your executive legacy starts here. Add your first learning to help future leaders." action={<Button asChild><Link href={root + "/journals?new=journal"}>Write a journal</Link></Button>} />}
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-medium">Open proposals</h2><Link href={root + "/improvements"} className="text-sm text-primary hover:underline">All</Link></div>
          {openProps.length ? (
            <div className="space-y-2">
              {openProps.map((p) => (
                <Link key={p.id} href={root + "/improvements?p=" + p.id} className="surface surface-hover block p-4" data-testid={"card-open-proposal-" + p.id}>
                  <div className="font-medium">{p.title}</div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{p.author} · {fmtDate(p.createdAt)}</span>
                    {p.canVote ? <span className="flex items-center gap-1 font-medium text-primary">Vote <ArrowRight className="h-3 w-3" /></span> : <Pill tone="muted">{PROPOSAL_LABEL[p.status]}</Pill>}
                  </div>
                </Link>
              ))}
            </div>
          ) : <EmptyState icon={<Vote />} title="No open proposals" description="If a practice isn't working, propose a better one." className="py-10" />}
        </section>
      </div>
      <KnowledgeDialog k={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  );
}

export default function DashboardPage() {
  return <ClubRoute render={(ws) => <Dashboard ws={ws} />} />;
}
