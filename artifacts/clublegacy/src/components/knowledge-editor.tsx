import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Knowledge, KnowledgeInput } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FieldError } from "@/components/kit";
import { GUIDE_CATEGORY_SUGGESTIONS, JOURNAL_CATEGORIES } from "@/lib/club";

type Draft = { title: string; category: string; happened: string; learned: string; advice: string; purpose: string; steps: string[]; deadlines: string; tips: string; links: string[] };
const empty = (): Draft => ({ title: "", category: "", happened: "", learned: "", advice: "", purpose: "", steps: [""], deadlines: "", tips: "", links: [""] });

export function KnowledgeEditor({ open, type, existing, onClose, onSave, saving }: {
  open: boolean; type: "journal" | "guide"; existing: Knowledge | null; onClose: () => void; saving: boolean;
  onSave: (k: KnowledgeInput) => Promise<boolean>;
}) {
  const [d, setD] = useState<Draft>(empty());
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (existing) setD({
      title: existing.title, category: existing.category, happened: existing.happened ?? "", learned: existing.learned ?? "", advice: existing.advice ?? "",
      purpose: existing.purpose ?? "", steps: existing.steps?.length ? [...existing.steps] : [""], deadlines: existing.deadlines ?? "", tips: existing.tips ?? "",
      links: existing.links?.length ? [...existing.links] : [""],
    });
    else setD({ ...empty(), category: type === "journal" ? "" : "" });
  }, [open, existing, type]);

  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value });
  const moveStep = (i: number, dir: -1 | 1) => { const s = [...d.steps]; const j = i + dir; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; setD({ ...d, steps: s }); };

  const submit = async () => {
    const er: Record<string, string> = {};
    if (!d.title.trim()) er.title = "A title is required.";
    if (!d.category.trim()) er.category = "Choose a category.";
    let payload: KnowledgeInput;
    if (type === "journal") {
      if (!d.happened.trim()) er.happened = "Describe what happened.";
      if (!d.learned.trim()) er.learned = "Share what you learned.";
      if (!d.advice.trim()) er.advice = "Leave advice for whoever comes next.";
      payload = { type, title: d.title.trim(), category: d.category, happened: d.happened.trim(), learned: d.learned.trim(), advice: d.advice.trim() };
    } else {
      const steps = d.steps.map((s) => s.trim()).filter(Boolean);
      if (!d.purpose.trim()) er.purpose = "Explain what this task is for.";
      if (!steps.length) er.steps = "Add at least one step.";
      payload = { type, title: d.title.trim(), category: d.category.trim(), purpose: d.purpose.trim(), steps, deadlines: d.deadlines.trim(), tips: d.tips.trim(), links: d.links.map((l) => l.trim()).filter(Boolean) };
    }
    setErrors(er);
    if (Object.keys(er).length) return;
    if (await onSave(payload)) onClose();
  };

  const isJ = type === "journal";
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto rounded-2xl">
        <DialogHeader>
          <div className="eyebrow">{isJ ? "Type A" : "Type B"}</div>
          <DialogTitle className="font-display text-2xl font-medium">{existing ? "Edit" : "New"} {isJ ? "Learning Journal" : "Ongoing Task Guide"}</DialogTitle>
          <DialogDescription>{isJ ? "One experience worth remembering. Author, position, term and date are recorded automatically." : "How a recurring responsibility gets done. Keep it current throughout your term."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <div><Label htmlFor="kt">{isJ ? "Title" : "Guide title"}</Label><Input id="kt" className="mt-1.5" value={d.title} onChange={set("title")} maxLength={200} placeholder={isJ ? "Late reimbursement submissions" : "How to apply for club funding"} data-testid="input-knowledge-title" /><FieldError>{errors.title}</FieldError></div>
            <div>
              <Label>{isJ ? "Category" : "Task category"}</Label>
              {isJ ? (
                <Select value={d.category} onValueChange={(v) => setD({ ...d, category: v })}>
                  <SelectTrigger className="mt-1.5" data-testid="select-journal-category"><SelectValue placeholder="Choose" /></SelectTrigger>
                  <SelectContent>{JOURNAL_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              ) : (
                <><Input list="gcat" className="mt-1.5" value={d.category} onChange={set("category")} maxLength={100} placeholder="Finance" data-testid="input-guide-category" /><datalist id="gcat">{GUIDE_CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}</datalist></>
              )}
              <FieldError>{errors.category}</FieldError>
            </div>
          </div>
          {isJ ? (
            <>
              <div><Label htmlFor="kh">What happened?</Label><Textarea id="kh" rows={4} className="mt-1.5" value={d.happened} onChange={set("happened")} data-testid="input-happened" /><FieldError>{errors.happened}</FieldError></div>
              <div><Label htmlFor="kl">What did you learn?</Label><Textarea id="kl" rows={3} className="mt-1.5" value={d.learned} onChange={set("learned")} data-testid="input-learned" /><FieldError>{errors.learned}</FieldError></div>
              <div><Label htmlFor="ka">What should future executives know or do differently?</Label><Textarea id="ka" rows={3} className="mt-1.5" value={d.advice} onChange={set("advice")} data-testid="input-advice" /><FieldError>{errors.advice}</FieldError></div>
            </>
          ) : (
            <>
              <div><Label htmlFor="kp">Purpose or description</Label><Textarea id="kp" rows={3} className="mt-1.5" value={d.purpose} onChange={set("purpose")} data-testid="input-purpose" /><FieldError>{errors.purpose}</FieldError></div>
              <div>
                <Label>Step-by-step instructions</Label>
                <ol className="mt-2 space-y-2">
                  {d.steps.map((s, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="term-tag mt-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">{i + 1}</span>
                      <Textarea rows={1} className="min-h-[40px] flex-1" value={s} onChange={(e) => { const n = [...d.steps]; n[i] = e.target.value; setD({ ...d, steps: n }); }} placeholder={"Step " + (i + 1)} data-testid={"input-step-" + i} />
                      <div className="flex shrink-0 flex-col">
                        <Button type="button" variant="ghost" size="icon" className="h-5 w-7" disabled={i === 0} onClick={() => moveStep(i, -1)} aria-label="Move step up" data-testid={"button-step-up-" + i}><ArrowUp /></Button>
                        <Button type="button" variant="ghost" size="icon" className="h-5 w-7" disabled={i === d.steps.length - 1} onClick={() => moveStep(i, 1)} aria-label="Move step down" data-testid={"button-step-down-" + i}><ArrowDown /></Button>
                      </div>
                      <Button type="button" variant="ghost" size="icon" disabled={d.steps.length === 1} onClick={() => setD({ ...d, steps: d.steps.filter((_, j) => j !== i) })} aria-label="Delete step" data-testid={"button-step-delete-" + i}><Trash2 /></Button>
                    </li>
                  ))}
                </ol>
                <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setD({ ...d, steps: [...d.steps, ""] })} data-testid="button-add-step"><Plus /> Add step</Button>
                <FieldError>{errors.steps}</FieldError>
              </div>
              <div><Label htmlFor="kd">Important deadlines <span className="text-muted-foreground">(optional)</span></Label><Textarea id="kd" rows={2} className="mt-1.5" value={d.deadlines} onChange={set("deadlines")} data-testid="input-deadlines" /></div>
              <div><Label htmlFor="kti">Common mistakes or tips <span className="text-muted-foreground">(optional)</span></Label><Textarea id="kti" rows={2} className="mt-1.5" value={d.tips} onChange={set("tips")} data-testid="input-tips" /></div>
              <div>
                <Label>Helpful resource links <span className="text-muted-foreground">(optional)</span></Label>
                <div className="mt-1.5 space-y-2">
                  {d.links.map((l, i) => (
                    <div key={i} className="flex gap-2">
                      <Input value={l} onChange={(e) => { const n = [...d.links]; n[i] = e.target.value; setD({ ...d, links: n }); }} placeholder="https://" data-testid={"input-link-" + i} />
                      <Button type="button" variant="ghost" size="icon" onClick={() => setD({ ...d, links: d.links.length === 1 ? [""] : d.links.filter((_, j) => j !== i) })} aria-label="Remove link"><Trash2 /></Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={() => setD({ ...d, links: [...d.links, ""] })} data-testid="button-add-link"><Plus /> Add link</Button>
                </div>
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={submit} disabled={saving} data-testid="button-save-knowledge">{saving ? "Saving..." : existing ? "Save changes" : isJ ? "Save journal" : "Save guide"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
