import { useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useCreateClub, getListMyClubsQueryKey } from "@workspace/api-client-react";
import { AccountShell } from "@/components/app-shell";
import { RequireFullName } from "@/components/profile-name";
import { FieldError, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { defaultTerm, errorMessage, normalizeTerm, validateTerm, POSITION_SUGGESTIONS } from "@/lib/club";

export default function CreateClub() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const create = useCreateClub();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Let the browser own typing, autofill and composition. Read a single
    // snapshot on submit rather than rewriting input values on every keystroke.
    const data = new FormData(e.currentTarget);
    const f = {
      name: String(data.get("name") ?? ""),
      university: String(data.get("university") ?? ""),
      description: String(data.get("description") ?? ""),
      position: String(data.get("position") ?? ""),
      term: String(data.get("term") ?? ""),
    };
    const er: Record<string, string> = {};
    if (!f.name.trim()) er.name = "Club name is required.";
    if (!f.university.trim()) er.university = "University is required.";
    if (!f.position.trim()) er.position = "Your position is required.";
    const t = validateTerm(f.term); if (t) er.term = t;
    setErrors(er);
    if (Object.keys(er).length) return;
    try {
      const club = await create.mutateAsync({ data: { name: f.name.trim(), university: f.university.trim(), description: f.description.trim() || undefined, position: f.position.trim(), term: normalizeTerm(f.term) } });
      await qc.invalidateQueries({ queryKey: getListMyClubsQueryKey() });
      toast({ title: "Club created", description: "You're the administrator of " + club.name + "." });
      navigate("/clubs/" + club.id);
    } catch (err) {
      toast({ title: "Couldn't create club", description: errorMessage(err), variant: "destructive" });
    }
  };

  return (
    <AccountShell>
      <RequireFullName>
      <Link href="/clubs" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> My Clubs</Link>
      <PageHeader eyebrow="Create a Club" title="Start your club's record" description="You'll become the club administrator. The workspace is private: others can only find its name and university, and must be approved to enter." />
      <form onSubmit={submit} className="surface grid gap-6 p-6 md:grid-cols-2 md:p-8" noValidate>
        <div className="md:col-span-2"><Label htmlFor="name">Club name</Label><Input id="name" name="name" className="mt-1.5" maxLength={150} placeholder="Undergraduate Finance Society" data-testid="input-club-name" /><FieldError>{errors.name}</FieldError></div>
        <div className="md:col-span-2"><Label htmlFor="uni">University</Label><Input id="uni" name="university" className="mt-1.5" maxLength={150} placeholder="University of Calgary" data-testid="input-university" /><FieldError>{errors.university}</FieldError></div>
        <div className="md:col-span-2"><Label htmlFor="desc">Description <span className="text-muted-foreground">(optional)</span></Label><Textarea id="desc" name="description" className="mt-1.5" rows={3} maxLength={4000} placeholder="What your club does and who it's for." data-testid="input-description" /></div>
        <div><Label htmlFor="pos">Your executive position</Label><Input id="pos" name="position" list="pos-sugg" className="mt-1.5" defaultValue="President" maxLength={100} data-testid="input-position" /><datalist id="pos-sugg">{POSITION_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist><FieldError>{errors.position}</FieldError></div>
        <div><Label htmlFor="term">Current executive term</Label><Input id="term" name="term" className="mt-1.5 font-mono" defaultValue={defaultTerm()} placeholder="2026–2027" data-testid="input-term" /><FieldError>{errors.term}</FieldError><p className="mt-1.5 text-xs text-muted-foreground">Format YYYY–YYYY.</p></div>
        <div className="flex justify-end gap-2 border-t pt-6 md:col-span-2">
          <Button asChild variant="ghost"><Link href="/clubs">Cancel</Link></Button>
          <Button type="submit" disabled={create.isPending} data-testid="button-submit-club">{create.isPending ? "Creating..." : "Create club"}</Button>
        </div>
      </form>
      </RequireFullName>
    </AccountShell>
  );
}
