import { useState } from "react";
import { Plus, Vote } from "lucide-react";
import type { Proposal, ProposalStatus, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, EmptyState, FieldError, PageHeader, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { fmtDate, PROPOSAL_LABEL, useClubAction } from "@/lib/club";

const tone = (s: ProposalStatus) => (({ open: "accent", supported: "success", opposed: "danger", tied: "warn", implemented: "success", not_implemented: "muted" }) as const)[s];
export function StatusPill({ s }: { s: ProposalStatus }) { return <Pill tone={tone(s)}>{PROPOSAL_LABEL[s]}</Pill>; }

const FIELDS = [
  ["title", "Proposal title"], ["currentPractice", "Current practice"], ["reason", "Why should it change?"], ["replacement", "Proposed replacement"], ["benefits", "Expected benefits"],
] as const;

function Tally({ p }: { p: Proposal }) {
  const cast = p.support + p.oppose + p.abstain;
  const w = (n: number) => (p.eligibleCount ? (n / p.eligibleCount) * 100 : 0) + "%";
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        <div className="bg-[hsl(160_35%_38%)]" style={{ width: w(p.support) }} /><div className="bg-destructive" style={{ width: w(p.oppose) }} /><div className="bg-muted-foreground/40" style={{ width: w(p.abstain) }} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span data-testid={"text-support-" + p.id}>Support {p.support}</span><span>Oppose {p.oppose}</span><span>Abstain {p.abstain}</span><span>{cast} of {p.eligibleCount} eligible voted</span>
      </div>
    </div>
  );
}

function Detail({ ws, p, onClose }: { ws: Workspace; p: Proposal; onClose: () => void }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [choice, setChoice] = useState<"support" | "oppose" | "abstain" | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [dec, setDec] = useState({ decision: "implemented" as "implemented" | "not_implemented", notes: "", date: "" });
  const isAdmin = ws.club.isAdmin;
  return (
    <div className="space-y-6">
      <div className="space-y-2 pr-6">
        <StatusPill s={p.status} />
        <DialogTitle className="font-display text-2xl font-medium leading-tight">{p.title}</DialogTitle>
        <DialogDescription>Proposed by {p.author} ({p.position}) on {fmtDate(p.createdAt)}</DialogDescription>
      </div>
      {([["Current practice", p.currentPractice], ["Why it should change", p.reason], ["Proposed replacement", p.replacement], ["Expected benefits", p.benefits]] as const).map(([l, t]) => (
        <section key={l}><div className="eyebrow mb-1">{l}</div><p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">{t}</p></section>
      ))}
      <div className="rounded-xl border bg-background/60 p-4"><div className="eyebrow mb-3">Votes</div><Tally p={p} />
        {p.voterPositions?.length ? <p className="mt-3 text-sm text-muted-foreground">Eligible positions: {p.voterPositions.join(", ")}</p> : null}
        {p.myVote && <p className="mt-3 text-sm">You voted <span className="font-semibold capitalize">{p.myVote}</span>. Votes can't be changed.</p>}
      </div>
      {p.status === "open" && p.canVote && (
        <div>
          <div className="eyebrow mb-2">Cast your vote</div>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" onClick={() => setChoice("support")} data-testid="button-vote-support">Support</Button>
            <Button variant="outline" onClick={() => setChoice("oppose")} data-testid="button-vote-oppose">Oppose</Button>
            <Button variant="outline" onClick={() => setChoice("abstain")} data-testid="button-vote-abstain">Abstain</Button>
          </div>
        </div>
      )}
      {p.status === "open" && !p.canVote && !p.myVote && <p className="text-sm text-muted-foreground">Voting is limited to approved members holding the selected positions when the proposal opened. The voter list is fixed; requests approved afterward aren't added.</p>}
      {isAdmin && p.status === "open" && <Button variant="outline" onClick={() => setCloseOpen(true)} data-testid="button-close-voting">Close voting</Button>}
      {(p.status === "implemented" || p.status === "not_implemented") && (
        <div className="rounded-xl border bg-secondary/50 p-4 text-sm">
          <div className="eyebrow mb-1">Administrator decision</div>
          <p className="font-medium">{PROPOSAL_LABEL[p.status]}{p.implementationDate ? " · " + fmtDate(p.implementationDate) : ""}</p>
          {p.notes && <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{p.notes}</p>}
        </div>
      )}
      {isAdmin && p.status === "supported" && (
        <div className="rounded-xl border p-4">
          <div className="eyebrow mb-3">Record decision</div>
          <p className="mb-3 text-xs text-muted-foreground">Voting is advisory. Record what the club actually did; ClubLegacy doesn't change procedures itself.</p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(["implemented", "not_implemented"] as const).map((v) => <Button key={v} variant={dec.decision === v ? "default" : "outline"} onClick={() => setDec({ ...dec, decision: v })} data-testid={"button-decision-" + v}>{PROPOSAL_LABEL[v]}</Button>)}
          </div>
          <Textarea rows={2} placeholder="Short explanation (optional)" value={dec.notes} onChange={(e) => setDec({ ...dec, notes: e.target.value })} maxLength={4000} data-testid="input-decision-notes" />
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <div><Label className="text-xs">Implementation date (optional)</Label><Input type="date" className="mt-1" value={dec.date} onChange={(e) => setDec({ ...dec, date: e.target.value })} data-testid="input-implementation-date" /></div>
            <Button disabled={pending} data-testid="button-record-decision" onClick={async () => { if (await run({ action: "recordDecision", id: p.id, decision: dec.decision, notes: dec.notes.trim() || undefined, implementationDate: dec.date || undefined }, "Decision recorded")) onClose(); }}>Record decision</Button>
          </div>
        </div>
      )}
      <Confirm open={!!choice} onOpenChange={(o) => !o && setChoice(null)} title={"Vote " + (choice ?? "") + "?"} confirmLabel="Submit vote"
        description="Votes are final. You won't be able to change it after submitting."
        onConfirm={async () => { if (choice && (await run({ action: "vote", id: p.id, choice }, "Vote recorded"))) setChoice(null); }} />
      <Confirm open={closeOpen} onOpenChange={setCloseOpen} title="Close voting now?" confirmLabel="Close voting"
        description={"The result is calculated from votes already cast (" + (p.support + p.oppose + p.abstain) + " of " + p.eligibleCount + "). No one else will be able to vote."}
        onConfirm={async () => { if (await run({ action: "closeVoting", id: p.id }, "Voting closed")) setCloseOpen(false); }} />
    </div>
  );
}

function Improvements({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [tab, setTab] = useState("open");
  const [sel, setSel] = useState<string | null>(() => new URLSearchParams(window.location.search).get("p"));
  const [creating, setCreating] = useState(false);
  const blank = { title: "", currentPractice: "", reason: "", replacement: "", benefits: "" };
  const [f, setF] = useState(blank);
  const [voterPositionIds, setVoterPositionIds] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const activePositions = ws.positions.filter((position) => position.active);
  const sorted = [...ws.proposals].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const list = sorted.filter((p) => (tab === "open" ? p.status === "open" : p.status !== "open"));
  const current = ws.proposals.find((p) => p.id === sel) ?? null;
  const submit = async () => {
    if (FIELDS.some(([k]) => !f[k].trim())) { setErr("All five fields are required."); return; }
    if (!voterPositionIds.length) { setErr("Select at least one position that can vote."); return; }
    setErr(null);
    const proposal = { title: f.title.trim(), currentPractice: f.currentPractice.trim(), reason: f.reason.trim(), replacement: f.replacement.trim(), benefits: f.benefits.trim() };
    if (await run({ action: "createProposal", proposal, voterPositionIds }, "Proposal opened for voting")) {
      setF(blank); setVoterPositionIds([]); setCreating(false);
    }
  };
  const startCreating = () => { setF(blank); setVoterPositionIds([]); setErr(null); setCreating(true); };
  return (
    <>
      <PageHeader eyebrow="Process Improvements" title="Change how the club works" description="Proposals are visible to club members. The proposer chooses which positions can vote; approved, active members in those positions are fixed as voters when it opens. Each may vote once; results are advisory."
        actions={<Button onClick={startCreating} data-testid="button-create-proposal"><Plus /> Create Proposal</Button>} />
      <Tabs value={tab} onValueChange={setTab} className="mb-5"><TabsList><TabsTrigger value="open" data-testid="tab-open">Open ({ws.proposals.filter((p) => p.status === "open").length})</TabsTrigger><TabsTrigger value="history" data-testid="tab-history">History ({ws.proposals.filter((p) => p.status !== "open").length})</TabsTrigger></TabsList></Tabs>
      {!list.length ? (
        <EmptyState icon={<Vote />} title={tab === "open" ? "No proposals open for voting" : "No decided proposals yet"} description={tab === "open" ? "Notice a practice that keeps causing trouble? Propose a change and choose which positions can vote." : "Closed proposals and their outcomes will be kept here for future teams."} />
      ) : (
        <div className="grid gap-3">
          {list.map((p) => (
            <button key={p.id} onClick={() => setSel(p.id)} className="surface surface-hover p-5 text-left" data-testid={"card-proposal-" + p.id}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><StatusPill s={p.status} />{p.status === "open" && p.canVote && <Pill tone="accent">Your vote needed</Pill>}</div>
              <div className="text-lg font-medium">{p.title}</div>
              <div className="mb-4 text-xs text-muted-foreground">{p.author} · {p.position} · {fmtDate(p.createdAt)}</div>
              <Tally p={p} />
            </button>
          ))}
        </div>
      )}
      <Dialog open={!!current} onOpenChange={(o) => !o && setSel(null)}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto rounded-2xl">{current && <Detail ws={ws} p={current} onClose={() => setSel(null)} />}</DialogContent>
      </Dialog>
      <Dialog open={creating} onOpenChange={(o) => !o && !pending && setCreating(false)}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader><DialogTitle className="font-display text-2xl font-medium">Create Proposal</DialogTitle><DialogDescription>Your name, position, and the date are recorded automatically.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <fieldset className="rounded-xl border p-4">
              <legend className="px-1 text-sm font-medium">Who can vote?</legend>
              <p className="mb-3 text-sm text-muted-foreground">Choose one or more positions. Approved, active members in those positions when voting opens will be eligible; this voter list is fixed.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {activePositions.map((position) => (
                  <label key={position.id} className="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm hover:bg-muted/50" data-testid={"row-voter-position-" + position.id}>
                    <Checkbox checked={voterPositionIds.includes(position.id)}
                      onCheckedChange={(checked) => setVoterPositionIds((current) => checked
                        ? [...current, position.id]
                        : current.filter((id) => id !== position.id))}
                      aria-label={"Allow " + position.name + " to vote"} data-testid={"checkbox-voter-position-" + position.id} />
                    <span>{position.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {FIELDS.map(([k, l]) => (
              <div key={k}><Label htmlFor={"p-" + k}>{l}</Label>
                {k === "title" ? <Input id={"p-" + k} className="mt-1.5" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={200} data-testid={"input-proposal-" + k} />
                  : <Textarea id={"p-" + k} rows={3} className="mt-1.5" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={10000} data-testid={"input-proposal-" + k} />}
              </div>
            ))}
            <FieldError>{err}</FieldError>
          </div>
          <DialogFooter><Button variant="ghost" onClick={() => setCreating(false)} disabled={pending}>Cancel</Button><Button onClick={submit} disabled={pending} data-testid="button-submit-proposal">{pending ? "Submitting..." : "Open for voting"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function ImprovementsPage() {
  return <ClubRoute render={(ws) => <Improvements ws={ws} />} />;
}
