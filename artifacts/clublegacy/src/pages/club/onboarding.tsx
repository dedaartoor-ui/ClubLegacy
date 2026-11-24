import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowDown, ArrowUp, BookOpen, CheckCircle2, ClipboardList, FileText, Pencil, Plus, Send, Trash2 } from "lucide-react";
import type { ChecklistTask, Handover, Knowledge, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, EmptyState, FieldError, PageHeader, Pill, TermTag } from "@/components/kit";
import { KnowledgeDialog } from "@/components/knowledge-view";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { newId, useClubAction } from "@/lib/club";

function MyOnboarding({ ws, openK }: { ws: Workspace; openK: (k: Knowledge) => void }) {
  const { run } = useClubAction(ws.club.id);
  const [busy, setBusy] = useState<string | null>(null);
  const ob = ws.onboarding;
  if (!ob) {
    return <EmptyState icon={<ClipboardList />} title="No published handover yet" description={"A published checklist from the previous " + ws.me.position + " will appear here automatically. You don't need to prepare your own handover to receive it. Draft checklists remain private until published."}
      action={<Button asChild><Link href={"/clubs/" + ws.club.id + "/library"}>Open the Knowledge Library</Link></Button>} />;
  }
  const done = new Set(ob.completedTaskIds);
  const tasks = ob.handover.tasks;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="surface overflow-hidden">
        <div className="border-b p-5"><div className="eyebrow mb-1">Checklist from {ob.handover.author} · <TermTag term={ob.handover.term} /></div><h2 className="text-xl font-medium">{ob.handover.title}</h2></div>
        {!tasks.length ? <p className="p-5 text-sm text-muted-foreground">This checklist has no tasks.</p> : (
          <ol className="divide-y">
            {tasks.map((t, i) => {
              const k = t.knowledgeId ? ws.knowledge.find((x) => x.id === t.knowledgeId) : undefined;
              const c = done.has(t.id);
              return (
                <li key={t.id} className="flex gap-4 p-5" data-testid={"task-" + t.id}>
                  <Checkbox checked={c} disabled={busy === t.id} className="mt-1 h-5 w-5" aria-label={"Mark " + t.title + " complete"} data-testid={"checkbox-task-" + t.id}
                    onCheckedChange={async (v) => { setBusy(t.id); await run({ action: "completeTask", id: ob.assignmentId, taskId: t.id, completed: v === true }); setBusy(null); }} />
                  <div className="min-w-0 flex-1">
                    <div className={"font-medium " + (c ? "text-muted-foreground line-through" : "")}><span className="term-tag mr-2 text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>{t.title}</div>
                    {t.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{t.description}</p>}
                    {k && <Button variant="outline" size="sm" className="mt-3" onClick={() => openK(k)} data-testid={"button-linked-" + t.id}><BookOpen /> {k.title}</Button>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <aside className="surface h-fit p-5 lg:sticky lg:top-8">
        <div className="eyebrow mb-2">Your progress</div>
        <div className="font-display text-4xl" data-testid="text-progress">{Math.round(ob.progress)}%</div>
        <Progress value={ob.progress} className="mt-3 h-2" />
        <p className="mt-3 text-sm text-muted-foreground">{ob.completedTaskIds.length} of {tasks.length} tasks complete. Saved automatically, and separate from anyone else in your position.</p>
      </aside>
    </div>
  );
}

type Draft = { id?: string; title: string; tasks: ChecklistTask[]; published?: boolean };

function HandoverEditor({ ws, draft, onDone }: { ws: Workspace; draft: Draft; onDone: () => void }) {
  const { run, pending } = useClubAction(ws.club.id);
  const [d, setD] = useState<Draft>(draft);
  const [err, setErr] = useState<string | null>(null);
  const [confirmPub, setConfirmPub] = useState(false);
  useEffect(() => setD(draft), [draft]);
  const upd = (i: number, patch: Partial<ChecklistTask>) => setD({ ...d, tasks: d.tasks.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  const move = (i: number, dir: -1 | 1) => { const t = [...d.tasks]; const j = i + dir; if (j < 0 || j >= t.length) return; [t[i], t[j]] = [t[j], t[i]]; setD({ ...d, tasks: t }); };
  const validate = () => {
    if (!d.title.trim()) return "Give the checklist a title.";
    if (!d.tasks.length) return "Add at least one task.";
    if (d.tasks.some((t) => !t.title.trim())) return "Every task needs a title.";
    if (d.tasks.some((t) => !t.description.trim())) return "Every task needs a short description.";
    return null;
  };
  const save = async (published: boolean) => {
    const e = validate(); setErr(e); if (e) return false;
    const tasks = d.tasks.map((t) => ({ id: t.id, title: t.title.trim(), description: t.description.trim(), ...(t.knowledgeId ? { knowledgeId: t.knowledgeId } : {}) }));
    const r = await run({ action: "saveHandover", id: d.id, handover: { title: d.title.trim(), published, tasks } }, published ? "Handover published" : "Draft saved");
    if (r) onDone();
    return !!r;
  };
  return (
    <div className="surface p-5 md:p-7">
      <div className="mb-5"><Label htmlFor="ht">Checklist title</Label><Input id="ht" className="mt-1.5" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={200} data-testid="input-handover-title" /></div>
      <div className="eyebrow mb-2">Tasks for the next {ws.me.position}</div>
      <ol className="space-y-3">
        {d.tasks.map((t, i) => (
          <li key={t.id} className="rounded-xl border bg-background/60 p-4" data-testid={"handover-task-" + i}>
            <div className="flex items-start gap-3">
              <span className="term-tag mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">{i + 1}</span>
              <div className="grid flex-1 gap-2">
                <Input value={t.title} onChange={(e) => upd(i, { title: e.target.value })} placeholder="Task title" maxLength={200} data-testid={"input-task-title-" + i} />
                <Textarea rows={2} value={t.description} onChange={(e) => upd(i, { description: e.target.value })} placeholder="Short description" maxLength={4000} data-testid={"input-task-desc-" + i} />
                <Select value={t.knowledgeId ?? "none"} onValueChange={(v) => upd(i, { knowledgeId: v === "none" ? undefined : v })}>
                  <SelectTrigger data-testid={"select-task-link-" + i}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No linked entry</SelectItem>
                    {ws.knowledge.map((k) => <SelectItem key={k.id} value={k.id}>{(k.type === "guide" ? "Guide: " : "Journal: ") + k.title + " (" + k.term + ")"}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col">
                <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp /></Button>
                <Button variant="ghost" size="icon" disabled={i === d.tasks.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown /></Button>
                <Button variant="ghost" size="icon" onClick={() => setD({ ...d, tasks: d.tasks.filter((_, j) => j !== i) })} aria-label="Remove task" data-testid={"button-remove-task-" + i}><Trash2 /></Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <Button variant="outline" size="sm" className="mt-3" onClick={() => setD({ ...d, tasks: [...d.tasks, { id: newId(), title: "", description: "" }] })} data-testid="button-add-task"><Plus /> Add task</Button>
      <FieldError>{err}</FieldError>
      <div className="mt-6 flex flex-wrap justify-end gap-2 border-t pt-5">
        <Button variant="ghost" onClick={onDone} disabled={pending}>Cancel</Button>
        <Button variant="outline" onClick={() => save(!!d.published)} disabled={pending} data-testid="button-save-draft"><FileText /> {d.published ? "Save revisions" : "Save as draft"}</Button>
        <Button onClick={() => { const e = validate(); setErr(e); if (!e) setConfirmPub(true); }} disabled={pending} data-testid="button-publish"><Send /> Publish Handover</Button>
      </div>
      <Confirm open={confirmPub} onOpenChange={setConfirmPub} title="Publish this handover?" confirmLabel="Publish"
        description={"The checklist will be saved permanently with your position and term, and given to the next approved " + ws.me.position + ". You can still revise it while your term is active."}
        onConfirm={async () => { if (await save(true)) setConfirmPub(false); }} />
    </div>
  );
}

function PrepareHandover({ ws }: { ws: Workspace }) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const mine = ws.handovers.filter((h) => h.canEdit);
  const others = ws.handovers.filter((h) => !h.canEdit);
  const startNew = () => setEditing({ title: ws.me.position + " handover · " + ws.me.term, tasks: [{ id: newId(), title: "", description: "" }] });
  const edit = (h: Handover) => setEditing({ id: h.id, title: h.title, published: h.published, tasks: h.tasks.map((t) => ({ ...t })) });
  if (editing) return <HandoverEditor ws={ws} draft={editing} onDone={() => setEditing(null)} />;
  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-xl font-medium">Your handover</h2>{!mine.length && <Button onClick={startNew} data-testid="button-new-handover"><Plus /> Prepare Handover</Button>}</div>
        {!mine.length ? (
          <EmptyState icon={<Send />} title="Nothing prepared yet" description={"Build a checklist for whoever holds " + ws.me.position + " after you. Link each task to a journal or guide that explains it."} />
        ) : mine.map((h) => (
          <div key={h.id} className="surface mb-3 flex flex-col gap-3 p-5 sm:flex-row sm:items-center" data-testid={"card-handover-" + h.id}>
            <div className="flex-1"><div className="mb-1 flex gap-2">{h.published ? <Pill tone="success"><CheckCircle2 className="h-3 w-3" /> Published</Pill> : <Pill tone="warn">Draft</Pill>}<TermTag term={h.term} /></div><div className="text-lg font-medium">{h.title}</div><div className="text-sm text-muted-foreground">{h.tasks.length} tasks</div></div>
            <Button variant="outline" onClick={() => edit(h)} data-testid={"button-edit-handover-" + h.id}><Pencil /> {h.published ? "Revise" : "Continue editing"}</Button>
          </div>
        ))}
      </section>
      {!!others.length && (
        <section>
          <h2 className="mb-1 text-xl font-medium">Archived {ws.me.position} handovers</h2>
          <p className="mb-3 text-sm text-muted-foreground">Read-only checklists from earlier terms.</p>
          {others.map((h) => (
            <details key={h.id} className="surface mb-2 p-5">
              <summary className="cursor-pointer list-none"><div className="flex flex-wrap items-center gap-2"><span className="font-medium">{h.title}</span><TermTag term={h.term} /><span className="text-xs text-muted-foreground">{h.author} · {h.tasks.length} tasks</span></div></summary>
              <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm">{h.tasks.map((t) => <li key={t.id}><span className="font-medium">{t.title}</span>{t.description && <span className="text-muted-foreground"> · {t.description}</span>}</li>)}</ol>
            </details>
          ))}
        </section>
      )}
    </div>
  );
}

function Onboarding({ ws }: { ws: Workspace }) {
  const [k, setK] = useState<Knowledge | null>(null);
  return (
    <>
      <PageHeader eyebrow="My Onboarding" title={"Welcome to " + ws.me.position + ", " + ws.me.name.split(" ")[0] + "."} description="Work through what your predecessor left you, and prepare the same for whoever comes next." />
      <Tabs defaultValue={new URLSearchParams(window.location.search).get("tab") === "handover" ? "handover" : "mine"}>
        <TabsList className="mb-6"><TabsTrigger value="mine" data-testid="tab-my-onboarding">My onboarding</TabsTrigger><TabsTrigger value="handover" data-testid="tab-prepare-handover">Prepare handover</TabsTrigger></TabsList>
        <TabsContent value="mine"><MyOnboarding ws={ws} openK={setK} /></TabsContent>
        <TabsContent value="handover"><PrepareHandover ws={ws} /></TabsContent>
      </Tabs>
      <KnowledgeDialog k={k} onOpenChange={(o) => !o && setK(null)} />
    </>
  );
}

export default function OnboardingPage() {
  return <ClubRoute render={(ws) => <Onboarding ws={ws} />} />;
}
