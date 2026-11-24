import { useEffect, useState } from "react";
import { BookOpen, ListOrdered, Lock, Pencil, Trash2 } from "lucide-react";
import type { Knowledge, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { Confirm, EmptyState, PageHeader, Pill } from "@/components/kit";
import { KnowledgeDialog, KnowledgeMeta, TypeBadge } from "@/components/knowledge-view";
import { KnowledgeEditor } from "@/components/knowledge-editor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClubAction } from "@/lib/club";

function Journals({ ws }: { ws: Workspace }) {
  const { run, pending } = useClubAction(ws.club.id);
  const mine = ws.knowledge.filter((k) => k.authorId === ws.me.userId || k.canEdit).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const [tab, setTab] = useState("all");
  const [editor, setEditor] = useState<{ type: "journal" | "guide"; existing: Knowledge | null } | null>(null);
  const [view, setView] = useState<Knowledge | null>(null);
  const [del, setDel] = useState<Knowledge | null>(null);
  const termActive = ws.terms.find((t) => t.id === ws.me.termId)?.active !== false;

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("new");
    if (p === "journal" || p === "guide") setEditor({ type: p, existing: null });
  }, []);

  const list = mine.filter((k) => tab === "all" || k.type === tab);
  return (
    <>
      <PageHeader eyebrow="My Journals" title="What you're leaving behind" description={"Everything you've written as " + ws.me.position + ". You can edit your entries while your term is active."}
        actions={termActive ? <>
          <Button onClick={() => setEditor({ type: "journal", existing: null })} data-testid="button-new-journal"><BookOpen /> New Learning Journal</Button>
          <Button variant="outline" onClick={() => setEditor({ type: "guide", existing: null })} data-testid="button-new-guide"><ListOrdered /> New Ongoing Task Guide</Button>
        </> : undefined} />
      {!termActive && <div className="mb-6 flex items-center gap-3 rounded-xl border bg-secondary/60 p-4 text-sm"><Lock className="h-4 w-4" /> Your term {ws.me.term} has ended. Your entries are now preserved as read-only history.</div>}
      <Tabs value={tab} onValueChange={setTab} className="mb-5">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all">All ({mine.length})</TabsTrigger>
          <TabsTrigger value="journal" data-testid="tab-journals">Journals ({mine.filter((k) => k.type === "journal").length})</TabsTrigger>
          <TabsTrigger value="guide" data-testid="tab-guides">Guides ({mine.filter((k) => k.type === "guide").length})</TabsTrigger>
        </TabsList>
      </Tabs>
      {!list.length ? (
        <EmptyState icon={<BookOpen />} title="Your executive legacy starts here." description="Add your first learning to help future leaders. A journal captures one experience; a guide explains a task you repeat."
          action={termActive ? <><Button onClick={() => setEditor({ type: "journal", existing: null })}>New Learning Journal</Button><Button variant="outline" onClick={() => setEditor({ type: "guide", existing: null })}>New Task Guide</Button></> : undefined} />
      ) : (
        <div className="grid gap-3">
          {list.map((k) => (
            <div key={k.id} className="surface surface-hover flex flex-col gap-3 p-5 sm:flex-row sm:items-center" data-testid={"card-knowledge-" + k.id}>
              <button className="min-w-0 flex-1 text-left" onClick={() => setView(k)}>
                <div className="mb-1.5 flex flex-wrap gap-2"><TypeBadge type={k.type} /><Pill tone="muted">{k.category}</Pill>{k.type === "guide" && <span className="text-xs text-muted-foreground">{k.steps?.length ?? 0} steps</span>}</div>
                <div className="mb-1.5 text-lg font-medium">{k.title}</div>
                <KnowledgeMeta k={k} />
              </button>
              <div className="flex shrink-0 gap-1">
                {k.canEdit ? <>
                  <Button variant="outline" size="sm" onClick={() => setEditor({ type: k.type, existing: k })} data-testid={"button-edit-" + k.id}><Pencil /> Edit</Button>
                  <Button variant="ghost" size="icon" onClick={() => setDel(k)} aria-label="Delete" data-testid={"button-delete-" + k.id}><Trash2 /></Button>
                </> : <Pill tone="muted"><Lock className="h-3 w-3" /> Read-only</Pill>}
              </div>
            </div>
          ))}
        </div>
      )}
      <KnowledgeEditor open={!!editor} type={editor?.type ?? "journal"} existing={editor?.existing ?? null} saving={pending} onClose={() => setEditor(null)}
        onSave={async (knowledge) => !!(await run({ action: "saveKnowledge", id: editor?.existing?.id, knowledge }, editor?.existing ? "Changes saved" : knowledge.type === "journal" ? "Journal saved" : "Guide saved"))} />
      <KnowledgeDialog k={view} onOpenChange={(o) => !o && setView(null)} />
      <Confirm open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete this entry?" destructive confirmLabel="Delete"
        description={<>"{del?.title}" will be permanently removed and future executives won't be able to read it.</>}
        onConfirm={async () => { if (del && (await run({ action: "deleteKnowledge", id: del.id }, "Entry deleted"))) setDel(null); }} />
    </>
  );
}

export default function JournalsPage() {
  return <ClubRoute render={(ws) => <Journals ws={ws} />} />;
}
