import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { LogOut, Plus, Trash2 } from "lucide-react";
import type { NamedRecord, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, FieldError, PageHeader, Pill, TermTag } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { normalizeTerm, useClubAction, validateTerm } from "@/lib/club";

export const LEAVE_WARNING = "Leaving this club will remove your access to its private information. Your previously submitted journals, guides, and published handovers will remain available to future executives in your position.";

function Card({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <section className="surface p-6"><h2 className="text-xl font-medium">{title}</h2>{description && <p className="mb-5 mt-1 text-sm text-muted-foreground">{description}</p>}{!description && <div className="mb-5" />}{children}</section>;
}

function ClubInfo({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [f, setF] = useState({ name: ws.club.name, university: ws.club.university, description: ws.club.description });
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setF({ name: ws.club.name, university: ws.club.university, description: ws.club.description }), [ws.club.name, ws.club.university, ws.club.description]);
  const ro = !ws.club.isAdmin;
  return (
    <Card title="Club information" description={ro ? "Only administrators can edit club details." : undefined}>
      <div className="grid gap-4 md:grid-cols-2">
        <div><Label>Club name</Label><Input className="mt-1.5" value={f.name} disabled={ro} maxLength={150} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="input-settings-name" /></div>
        <div><Label>University</Label><Input className="mt-1.5" value={f.university} disabled={ro} maxLength={150} onChange={(e) => setF({ ...f, university: e.target.value })} data-testid="input-settings-university" /></div>
        <div className="md:col-span-2"><Label>Description</Label><Textarea className="mt-1.5" rows={3} value={f.description} disabled={ro} maxLength={4000} onChange={(e) => setF({ ...f, description: e.target.value })} data-testid="input-settings-description" /></div>
      </div>
      <FieldError>{err}</FieldError>
      {!ro && <div className="mt-4 flex justify-end"><Button disabled={pending} data-testid="button-save-club" onClick={async () => {
        if (!f.name.trim() || !f.university.trim()) { setErr("Name and university are required."); return; }
        setErr(null); await run({ action: "updateClub", name: f.name.trim(), university: f.university.trim(), description: f.description.trim() }, "Club details saved");
      }}>Save changes</Button></div>}
    </Card>
  );
}

function Positions({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [name, setName] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  return (
    <Card title="Executive positions" description="Positions define who can read which knowledge. Inactive positions keep their history but can't be assigned.">
      <div className="divide-y rounded-xl border">
        {ws.positions.map((p: NamedRecord) => (
          <div key={p.id} className="flex flex-wrap items-center gap-3 p-3" data-testid={"row-position-" + p.id}>
            <Input className="h-9 min-w-[160px] flex-1" value={edits[p.id] ?? p.name} onChange={(e) => setEdits({ ...edits, [p.id]: e.target.value })} maxLength={100} />
            {edits[p.id] !== undefined && edits[p.id] !== p.name && <Button size="sm" disabled={pending || !edits[p.id].trim()} onClick={async () => { if (await run({ action: "savePosition", id: p.id, name: edits[p.id].trim(), active: p.active }, "Position renamed")) { const n = { ...edits }; delete n[p.id]; setEdits(n); } }}>Save</Button>}
            <label className="flex items-center gap-2 text-sm text-muted-foreground"><Switch checked={p.active} disabled={pending} onCheckedChange={(v) => run({ action: "savePosition", id: p.id, name: p.name, active: v }, v ? "Position activated" : "Position deactivated")} data-testid={"switch-position-" + p.id} />{p.active ? "Active" : "Inactive"}</label>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New position, e.g. VP Sponsorship" maxLength={100} data-testid="input-new-position" />
        <Button disabled={pending || !name.trim()} onClick={async () => { if (await run({ action: "savePosition", name: name.trim(), active: true }, "Position added")) setName(""); }} data-testid="button-add-position"><Plus /> Add</Button></div>
    </Card>
  );
}

function Terms({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [closing, setClosing] = useState<NamedRecord | null>(null);
  const sorted = [...ws.terms].sort((a, b) => b.name.localeCompare(a.name));
  return (
    <Card title="Executive terms" description="Ending a term freezes its knowledge as read-only history. A term cannot be reopened.">
      <div className="divide-y rounded-xl border">
        {sorted.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 p-3" data-testid={"row-term-" + t.id}>
            <TermTag term={t.name} className="text-sm" />
            {t.active ? <div className="flex items-center gap-2"><Pill tone="success">Active</Pill><Button size="sm" variant="outline" onClick={() => setClosing(t)} data-testid={"button-close-term-" + t.id}>End term</Button></div> : <Pill tone="muted">Ended</Pill>}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2"><Input className="font-mono" value={name} onChange={(e) => setName(e.target.value)} placeholder="2027–2028" data-testid="input-new-term" />
        <Button disabled={pending || !name.trim()} data-testid="button-add-term" onClick={async () => { const e = validateTerm(name); setErr(e); if (e) return; if (await run({ action: "saveTerm", name: normalizeTerm(name), active: true }, "Term added")) setName(""); }}><Plus /> Add</Button></div>
      <FieldError>{err}</FieldError>
      <Confirm open={!!closing} onOpenChange={(o) => !o && setClosing(null)} destructive title={"End the " + (closing?.name ?? "") + " term?"} confirmLabel="End term"
        description="Journals, guides, and handovers from this term become read-only history for successors. This can't be undone."
        onConfirm={async () => { if (closing && (await run({ action: "saveTerm", id: closing.id, name: closing.name, active: false }, "Term ended"))) setClosing(null); }} />
    </Card>
  );
}

function DeleteClub({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const warning = "This permanently deletes the club for everyone, including all memberships, join requests, journals, guides, handovers, onboarding progress, proposals and votes. This cannot be undone. User accounts and other clubs will not be deleted.";
  const changeOpen = (next: boolean) => { setOpen(next); if (!next) setName(""); };
  return (
    <section className="surface border-destructive/30 p-6">
      <h2 className="text-xl font-medium">Delete club</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{warning}</p>
      <Button variant="destructive" onClick={() => changeOpen(true)} data-testid="button-delete-club"><Trash2 /> Delete Club</Button>
      <Confirm open={open} onOpenChange={changeOpen} destructive title={"Permanently delete " + ws.club.name + "?"} confirmLabel="Permanently delete club"
        description={warning} confirmDisabled={pending || name !== ws.club.name}
        onConfirm={async () => {
          if (name !== ws.club.name) return;
          if (await run({ action: "deleteClub", name }, "Club permanently deleted")) { changeOpen(false); navigate("/clubs"); }
        }}>
        <div>
          <Label htmlFor="delete-club-name">Type {ws.club.name} to confirm</Label>
          <Input id="delete-club-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="mt-2" data-testid="input-delete-club-name" />
        </div>
      </Confirm>
    </section>
  );
}

function Settings({ ws }: { ws: Workspace }) {
  const { run } = useClubAction(ws.club.id);
  const [leaving, setLeaving] = useState(false);
  const [, navigate] = useLocation();
  const admins = ws.members.filter((m) => m.status === "active" && m.isAdmin);
  const soleAdmin = ws.club.isAdmin && admins.length <= 1;
  return (
    <>
      <PageHeader eyebrow="Club Settings" title="Settings" description={ws.club.name + " · " + ws.club.university} />
      <div className="grid gap-6">
        <ClubInfo ws={ws} />
        <section className="surface p-6">
          <h2 className="mb-4 text-xl font-medium">Your membership</h2>
          <div className="flex flex-wrap items-center gap-3 text-sm"><span className="font-semibold">{ws.me.position}</span><TermTag term={ws.me.term} />{ws.club.isAdmin && <Pill tone="accent">Administrator</Pill>}</div>
        </section>
        {ws.club.isAdmin && <DeleteClub ws={ws} />}
        {ws.club.isAdmin && <div className="grid gap-6 lg:grid-cols-2"><Positions ws={ws} /><Terms ws={ws} /></div>}
        <section className="surface border-destructive/30 p-6">
          <h2 className="text-xl font-medium">Leave club</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">{LEAVE_WARNING}</p>
          {soleAdmin && <p className="mb-4 rounded-xl border border-[hsl(40_50%_78%)] bg-[hsl(42_70%_95%)] p-3 text-sm text-[hsl(32_60%_26%)]">You're the only administrator. Transfer administrator authority to another active member before leaving. <Link href={"/clubs/" + ws.club.id + "/executives"} className="font-semibold underline">Manage Executives</Link></p>}
          <Button variant="destructive" disabled={soleAdmin} onClick={() => setLeaving(true)} data-testid="button-leave-club"><LogOut /> Leave Club</Button>
        </section>
      </div>
      <Confirm open={leaving} onOpenChange={setLeaving} destructive title={"Leave " + ws.club.name + "?"} confirmLabel="Leave Club" description={LEAVE_WARNING}
        onConfirm={async () => { if (await run({ action: "leaveClub" }, "You left " + ws.club.name)) { setLeaving(false); navigate("/clubs"); } }} />
    </>
  );
}

export default function SettingsPage() {
  return <ClubRoute render={(ws) => <Settings ws={ws} />} />;
}
