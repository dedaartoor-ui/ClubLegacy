import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, Building2, Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetMe, useListMyClubs, useRequestMembership, useSearchClubs, getListMyClubsQueryKey, getSearchClubsQueryKey, type PublicClub } from "@workspace/api-client-react";
import { AccountShell } from "@/components/app-shell";
import { RequireFullName } from "@/components/profile-name";
import { EmptyState, ErrorState, FieldError, ListSkeleton, PageHeader, Pill } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { defaultTerm, errorMessage, normalizeTerm, validateTerm, POSITION_SUGGESTIONS } from "@/lib/club";

export default function JoinClub() {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { const t = setTimeout(() => setQ(input.trim()), 300); return () => clearTimeout(t); }, [input]);
  const params = { q };
  const search = useSearchClubs(params, { query: { enabled: q.length >= 2, queryKey: getSearchClubsQueryKey(params) } });
  const mine = useListMyClubs();
  const { data: me } = useGetMe();
  const [target, setTarget] = useState<PublicClub | null>(null);
  const [f, setF] = useState({ position: "", term: defaultTerm(), message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const req = useRequestMembership();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const statusFor = (id: string) => (mine.data ?? []).find((c) => c.id === id && (c.status === "active" || c.status === "pending"))?.status;

  const submit = async () => {
    if (!target) return;
    const er: Record<string, string> = {};
    if (!f.position.trim()) er.position = "Enter the position you hold or will hold.";
    const t = validateTerm(f.term); if (t) er.term = t;
    setErrors(er);
    if (Object.keys(er).length) return;
    try {
      await req.mutateAsync({ clubId: target.id, data: { position: f.position.trim(), term: normalizeTerm(f.term), message: f.message.trim() || undefined } });
      await qc.invalidateQueries({ queryKey: getListMyClubsQueryKey() });
      toast({ title: "Request sent", description: target.name + " will review it. Status: Pending Approval." });
      setTarget(null);
      setF({ position: "", term: defaultTerm(), message: "" });
      navigate("/clubs");
    } catch (e) {
      toast({ title: "Couldn't send request", description: errorMessage(e), variant: "destructive" });
    }
  };

  return (
    <AccountShell>
      <RequireFullName>
      <Link href="/clubs" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> My Clubs</Link>
      <PageHeader eyebrow="Join a Club" title="Find your club" description="Search by club name or university. You'll only see names until an administrator approves you." />
      <div className="relative mb-6">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" autoFocus value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. Finance Society or University of Calgary" className="h-12 rounded-xl bg-card pl-11 text-base shadow-sm" data-testid="input-search-clubs" />
      </div>
      {q.length < 2 ? (
        <EmptyState icon={<Search />} title="Start typing to search" description="Enter at least two characters of the club's name or university." />
      ) : search.isLoading ? <ListSkeleton rows={3} /> : search.isError ? <ErrorState message={errorMessage(search.error)} onRetry={() => search.refetch()} /> : !search.data?.length ? (
        <EmptyState icon={<Building2 />} title="No clubs match that search" description="Check the spelling, try the university name, or ask your administrator whether the club is on ClubLegacy yet." action={<Button asChild variant="outline"><Link href="/clubs/new">Create it instead</Link></Button>} />
      ) : (
        <div className="space-y-2">
          {search.data.map((c) => {
            const st = statusFor(c.id);
            return (
              <div key={c.id} className="surface flex items-center gap-4 p-4" data-testid={"row-club-" + c.id}>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary"><Building2 className="h-4 w-4 text-muted-foreground" /></div>
                <div className="min-w-0 flex-1"><div className="truncate font-semibold">{c.name}</div><div className="truncate text-sm text-muted-foreground">{c.university}</div></div>
                {st === "active" ? <Button asChild variant="outline" size="sm"><Link href={"/clubs/" + c.id}>Open</Link></Button>
                  : st === "pending" ? <Pill tone="warn">Pending Approval</Pill>
                  : <Button size="sm" onClick={() => { setTarget(c); setErrors({}); }} data-testid={"button-request-" + c.id}>Request to Join</Button>}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!target} onOpenChange={(o) => !o && !req.isPending && setTarget(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium">Request to join</DialogTitle>
            <DialogDescription>{target?.name} · {target?.university}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Full name</Label><Input className="mt-1.5" value={me?.name ?? ""} disabled data-testid="input-full-name" /><p className="mt-1 text-xs text-muted-foreground">Taken from your account.</p></div>
            <div><Label htmlFor="jp">Requested executive position</Label><Input id="jp" list="jp-s" className="mt-1.5" value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} maxLength={100} placeholder="VP Finance" data-testid="input-request-position" /><datalist id="jp-s">{POSITION_SUGGESTIONS.map((p) => <option key={p} value={p} />)}</datalist><FieldError>{errors.position}</FieldError></div>
            <div><Label htmlFor="jt">Executive term</Label><Input id="jt" className="mt-1.5 font-mono" value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} data-testid="input-request-term" /><FieldError>{errors.term}</FieldError></div>
            <div><Label htmlFor="jm">Message <span className="text-muted-foreground">(optional)</span></Label><Textarea id="jm" rows={3} className="mt-1.5" value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} maxLength={2000} placeholder="Elected in March as incoming VP Finance." data-testid="input-request-message" /></div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTarget(null)} disabled={req.isPending}>Cancel</Button>
            <Button onClick={submit} disabled={req.isPending} data-testid="button-submit-request">{req.isPending ? "Sending..." : "Request to Join"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </RequireFullName>
    </AccountShell>
  );
}
