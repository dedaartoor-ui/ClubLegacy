import { useState } from "react";
import { Crown, Repeat, UserMinus, UsersRound } from "lucide-react";
import type { Member, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, EmptyState, PageHeader, Pill, TermTag } from "@/components/kit";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { initials, useClubAction } from "@/lib/club";

function Executives({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const active = ws.members.filter((m) => m.status === "active").sort((a, b) => a.position.localeCompare(b.position));
  const former = ws.members.filter((m) => m.status === "inactive");
  const [edit, setEdit] = useState<Member | null>(null);
  const [pos, setPos] = useState("");
  const [term, setTerm] = useState("");
  const [remove, setRemove] = useState<Member | null>(null);
  const [transfer, setTransfer] = useState<Member | null>(null);
  const isMe = (m: Member) => m.id === ws.me.id;
  return (
    <>
      <PageHeader eyebrow="Manage Executives" title="Executive team" description={active.length + " active members. Reassigning creates a new assignment; earlier knowledge keeps its original position and term."} />
      {!active.length ? <EmptyState icon={<UsersRound />} title="No active executives" /> : (
        <div className="surface divide-y overflow-hidden">
          {active.map((m) => (
            <div key={m.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:px-5" data-testid={"row-member-" + m.id}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar className="h-9 w-9"><AvatarFallback className="bg-secondary text-xs font-semibold">{initials(m.name)}</AvatarFallback></Avatar>
                <div className="min-w-0"><div className="flex items-center gap-2 font-medium">{m.name}{isMe(m) && <span className="text-xs text-muted-foreground">(you)</span>}{m.isAdmin && <Pill tone="accent"><Crown className="h-3 w-3" /> Admin</Pill>}</div><div className="truncate text-sm text-muted-foreground">{m.email}</div></div>
              </div>
              <div className="flex items-center gap-2 text-sm md:w-56"><span className="font-medium">{m.position}</span><TermTag term={m.term} /></div>
              <div className="flex flex-wrap gap-1">
                <Button size="sm" variant="outline" onClick={() => { setEdit(m); setPos(m.positionId); setTerm(m.termId); }} data-testid={"button-reassign-" + m.id}><Repeat /> Reassign</Button>
                {!m.isAdmin && <Button size="sm" variant="ghost" onClick={() => setTransfer(m)} data-testid={"button-transfer-" + m.id}><Crown /> Make admin</Button>}
                {!isMe(m) && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setRemove(m)} data-testid={"button-remove-" + m.id}><UserMinus /> Remove</Button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {!!former.length && (
        <section className="mt-10"><div className="eyebrow mb-3">Former executives</div>
          <div className="surface divide-y">{former.map((m) => <div key={m.id} className="flex flex-wrap items-center gap-3 p-4 text-sm"><span className="font-medium">{m.name}</span><span className="flex-1" /><span>{m.position}</span><TermTag term={m.term} /><Pill tone="muted">Former</Pill></div>)}</div>
        </section>
      )}
      <Dialog open={!!edit} onOpenChange={(o) => !o && !pending && setEdit(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle className="font-display text-2xl font-medium">Reassign {edit?.name}</DialogTitle><DialogDescription>Creates a new assignment and archives the current one. Their existing entries stay with {edit?.position} ({edit?.term}).</DialogDescription></DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label>Position</Label><Select value={pos} onValueChange={setPos}><SelectTrigger className="mt-1.5" data-testid="select-reassign-position"><SelectValue /></SelectTrigger><SelectContent>{ws.positions.filter((p) => p.active || p.id === pos).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Term</Label><Select value={term} onValueChange={setTerm}><SelectTrigger className="mt-1.5 font-mono" data-testid="select-reassign-term"><SelectValue /></SelectTrigger><SelectContent>{ws.terms.filter((t) => t.active || t.id === term).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setEdit(null)} disabled={pending}>Cancel</Button>
            <Button disabled={pending || !edit || (pos === edit.positionId && term === edit.termId)} data-testid="button-save-reassign" onClick={async () => { if (edit && (await run({ action: "updateMember", id: edit.id, positionId: pos, termId: term }, "Assignment updated"))) setEdit(null); }}>Save assignment</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Confirm open={!!remove} onOpenChange={(o) => !o && setRemove(null)} destructive title={"Remove " + (remove?.name ?? "") + "?"} confirmLabel="Remove member"
        description="Their access to private club information ends immediately and they lose future voting eligibility. Their journals, guides, handovers, and cast votes are preserved."
        onConfirm={async () => { if (remove && (await run({ action: "removeMember", id: remove.id }, "Member removed"))) setRemove(null); }} />
      <Confirm open={!!transfer} onOpenChange={(o) => !o && setTransfer(null)} title={"Make " + (transfer?.name ?? "") + " administrator?"} confirmLabel="Transfer authority"
        description="They'll be able to manage requests, executives, terms, settings, and proposal decisions. Administrator status still won't let them read other positions' knowledge."
        onConfirm={async () => { if (transfer && (await run({ action: "transferAdmin", id: transfer.id }, "Administrator authority transferred"))) setTransfer(null); }} />
    </>
  );
}

export default function ExecutivesPage() {
  return <ClubRoute adminOnly render={(ws) => <Executives ws={ws} />} />;
}
