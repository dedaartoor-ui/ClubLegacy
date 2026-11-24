import { useState } from "react";
import { Check, Inbox, X } from "lucide-react";
import type { Member, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, EmptyState, PageHeader, Pill, TermTag } from "@/components/kit";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtDate, initials, useClubAction } from "@/lib/club";

function RequestCard({ ws, m }: { ws: Workspace; m: Member }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [pos, setPos] = useState(m.positionId);
  const [term, setTerm] = useState(m.termId);
  const [rej, setRej] = useState(false);
  const positions = ws.positions.filter((p) => p.active || p.id === m.positionId);
  const terms = ws.terms.filter((t) => t.active || t.id === m.termId);
  return (
    <div className="surface p-5" data-testid={"card-request-" + m.id}>
      <div className="flex flex-wrap items-start gap-4">
        <Avatar className="h-10 w-10"><AvatarFallback className="bg-accent text-sm font-semibold text-accent-foreground">{initials(m.name)}</AvatarFallback></Avatar>
        <div className="min-w-0 flex-1">
          <div className="font-semibold" data-testid={"text-applicant-" + m.id}>{m.name}</div>
          <div className="text-sm text-muted-foreground">{m.email}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">Requested <span className="font-medium">{m.position}</span><TermTag term={m.term} /><span className="text-xs text-muted-foreground">on {fmtDate(m.createdAt)}</span></div>
          {m.message && <p className="mt-3 rounded-xl bg-background/70 p-3 text-sm italic text-muted-foreground">"{m.message}"</p>}
        </div>
      </div>
      <div className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div><Label className="text-xs">Assign position</Label>
          <Select value={pos} onValueChange={setPos}><SelectTrigger className="mt-1" data-testid={"select-request-position-" + m.id}><SelectValue placeholder="Position" /></SelectTrigger><SelectContent>{positions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div><Label className="text-xs">Assign term</Label>
          <Select value={term} onValueChange={setTerm}><SelectTrigger className="mt-1 font-mono" data-testid={"select-request-term-" + m.id}><SelectValue placeholder="Term" /></SelectTrigger><SelectContent>{terms.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={pending} onClick={() => setRej(true)} data-testid={"button-reject-" + m.id}><X /> Reject</Button>
          <Button disabled={pending} onClick={() => run({ action: "approveMember", id: m.id, positionId: pos || undefined, termId: term || undefined }, m.name + " approved")} data-testid={"button-approve-" + m.id}><Check /> Approve</Button>
        </div>
      </div>
      <Confirm open={rej} onOpenChange={setRej} destructive title={"Reject " + m.name + "?"} confirmLabel="Reject" description="They'll see a Rejected status and won't get access to private club information."
        onConfirm={async () => { if (await run({ action: "rejectMember", id: m.id }, "Request rejected")) setRej(false); }} />
    </div>
  );
}

function Requests({ ws }: { ws: Workspace }) {
  const pending = ws.members.filter((m) => m.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rejected = ws.members.filter((m) => m.status === "rejected");
  return (
    <>
      <PageHeader eyebrow="Admin Requests" title="Membership requests" description="Check each applicant's role and term. You can correct them before approving; approval assigns the matching onboarding." />
      {!pending.length ? <EmptyState icon={<Inbox />} title="No requests waiting" description="When someone asks to join, they'll appear here for review." /> : <div className="grid gap-4">{pending.map((m) => <RequestCard key={m.id} ws={ws} m={m} />)}</div>}
      {!!rejected.length && (
        <section className="mt-10"><div className="eyebrow mb-3">Previously rejected</div>
          <div className="surface divide-y">{rejected.map((m) => <div key={m.id} className="flex flex-wrap items-center gap-3 p-4 text-sm"><span className="font-medium">{m.name}</span><span className="text-muted-foreground">{m.email}</span><span className="flex-1" /><span>{m.position}</span><TermTag term={m.term} /><Pill tone="danger">Rejected</Pill></div>)}</div>
        </section>
      )}
    </>
  );
}

export default function RequestsPage() {
  return <ClubRoute adminOnly render={(ws) => <Requests ws={ws} />} />;
}
