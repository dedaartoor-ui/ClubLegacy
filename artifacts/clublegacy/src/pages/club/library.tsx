import { useMemo, useState } from "react";
import { Library as LibIcon, Search } from "lucide-react";
import type { Knowledge, Workspace } from "@workspace/api-client-react";
import { ClubRoute } from "@/components/club-route";
import { EmptyState, PageHeader, Pill, TermTag } from "@/components/kit";
import { KnowledgeDialog, TypeBadge } from "@/components/knowledge-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtDate } from "@/lib/club";

function Library({ ws }: { ws: Workspace }) {
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [cat, setCat] = useState("all");
  const [term, setTerm] = useState("all");
  const [sort, setSort] = useState("newest");
  const [open, setOpen] = useState<Knowledge | null>(null);
  const cats = useMemo(() => Array.from(new Set(ws.knowledge.map((k) => k.category))).sort(), [ws.knowledge]);
  const terms = useMemo(() => Array.from(new Set(ws.knowledge.map((k) => k.term))).sort().reverse(), [ws.knowledge]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return ws.knowledge
      .filter((k) => type === "all" || k.type === type)
      .filter((k) => cat === "all" || k.category === cat)
      .filter((k) => term === "all" || k.term === term)
      .filter((k) => !s || [k.title, k.happened, k.learned, k.advice, k.purpose, k.tips, k.deadlines, ...(k.steps ?? [])].some((x) => x?.toLowerCase().includes(s)))
      .sort((a, b) => (sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt)));
  }, [ws.knowledge, q, type, cat, term, sort]);
  const filtered = q || type !== "all" || cat !== "all" || term !== "all";

  return (
    <>
      <PageHeader eyebrow="Knowledge Library" title={ws.me.position + " knowledge"} description={"Journals and guides from every " + ws.me.position + " in " + ws.club.name + ". Other positions' records stay private to them."} />
      {!ws.knowledge.length ? (
        <EmptyState icon={<LibIcon />} title="Your executive legacy starts here." description="Add your first learning to help future leaders." />
      ) : (
        <>
          <div className="surface mb-5 grid gap-3 p-3 md:grid-cols-[1fr_repeat(4,150px)]">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles and content" className="pl-9" data-testid="input-library-search" /></div>
            <Select value={type} onValueChange={setType}><SelectTrigger data-testid="select-type"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem><SelectItem value="journal">Learning Journals</SelectItem><SelectItem value="guide">Task Guides</SelectItem></SelectContent></Select>
            <Select value={cat} onValueChange={setCat}><SelectTrigger data-testid="select-category"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{cats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
            <Select value={term} onValueChange={setTerm}><SelectTrigger data-testid="select-term"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All terms</SelectItem>{terms.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select>
            <Select value={sort} onValueChange={setSort}><SelectTrigger data-testid="select-sort"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem></SelectContent></Select>
          </div>
          <div className="mb-3 text-sm text-muted-foreground" data-testid="text-result-count">{list.length} {list.length === 1 ? "entry" : "entries"}</div>
          {!list.length ? (
            <EmptyState icon={<Search />} title="No entries match" description="Try a different keyword or clear the filters." action={filtered ? <Button variant="outline" onClick={() => { setQ(""); setType("all"); setCat("all"); setTerm("all"); }}>Clear filters</Button> : undefined} />
          ) : (
            <div className="surface divide-y overflow-hidden">
              {list.map((k) => (
                <button key={k.id} onClick={() => setOpen(k)} className="grid w-full gap-2 p-4 text-left hover-elevate md:grid-cols-[1fr_auto] md:items-center md:px-5" data-testid={"row-library-" + k.id}>
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2"><TypeBadge type={k.type} /><Pill tone="muted">{k.category}</Pill>{k.historical && <Pill tone="warn">Previous term</Pill>}</div>
                    <div className="truncate font-medium">{k.title}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{k.author} · {k.position}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground md:flex-col md:items-end md:gap-1">
                    <TermTag term={k.term} />
                    <span>{fmtDate(k.createdAt)}{k.updatedAt !== k.createdAt ? " · updated " + fmtDate(k.updatedAt) : ""}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <KnowledgeDialog k={open} onOpenChange={(o) => !o && setOpen(null)} />
    </>
  );
}

export default function LibraryPage() {
  return <ClubRoute render={(ws) => <Library ws={ws} />} />;
}
