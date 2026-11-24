import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { useGetMe, useUpdateProfile, getGetMeQueryKey, getListMyClubsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState, FieldError, ListSkeleton } from "@/components/kit";
import { useToast } from "@/hooks/use-toast";
import { errorMessage } from "@/lib/club";

function useSaveName(onDone?: () => void) {
  const qc = useQueryClient();
  const m = useUpdateProfile();
  const { toast } = useToast();
  const save = async (name: string) => {
    try {
      await m.mutateAsync({ data: { name } });
      await Promise.all([qc.invalidateQueries({ queryKey: getGetMeQueryKey() }), qc.invalidateQueries({ queryKey: getListMyClubsQueryKey() })]);
      toast({ title: "Name saved" });
      onDone?.();
    } catch (e) {
      toast({ title: "Couldn't save your name", description: errorMessage(e), variant: "destructive" });
    }
  };
  return { save, pending: m.isPending };
}

function validName(n: string) {
  const t = n.trim();
  if (!t) return "Your full name is required.";
  if (t.split(/\s+/).length < 2) return "Please include both your first and last name.";
  if (t.length > 150) return "That name is too long.";
  return null;
}

/** Blocks account pages until the profile has a full name (required for create/join). */
export function RequireFullName({ children }: { children: ReactNode }) {
  const me = useGetMe();
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const { save, pending } = useSaveName();
  if (me.isLoading) return <ListSkeleton rows={2} />;
  if (me.isError) return <ErrorState message={errorMessage(me.error)} onRetry={() => me.refetch()} />;
  if (me.data?.name.trim()) return <>{children}</>;
  return (
    <div className="surface mx-auto max-w-lg p-8 fade-up" data-testid="form-full-name">
      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><UserRound className="h-5 w-5" /></div>
      <h1 className="text-2xl font-medium">What's your full name?</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Administrators see it on your membership request, and it's how future executives will know who wrote your journals and handovers.</p>
      <form className="mt-6" onSubmit={async (e) => { e.preventDefault(); const v = validName(name); setErr(v); if (!v) await save(name.trim()); }}>
        <Label htmlFor="fullname">Full name</Label>
        <Input id="fullname" autoFocus className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Emily Tran" maxLength={150} data-testid="input-full-name-required" />
        <FieldError>{err}</FieldError>
        <Button type="submit" className="mt-5 w-full" disabled={pending} data-testid="button-save-full-name">{pending ? "Saving..." : "Continue"}</Button>
      </form>
    </div>
  );
}

export function EditNameDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: me } = useGetMe();
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const { save, pending } = useSaveName(() => onOpenChange(false));
  useEffect(() => { if (open) { setName(me?.name ?? ""); setErr(null); } }, [open, me?.name]);
  return (
    <Dialog open={open} onOpenChange={(o) => !pending && onOpenChange(o)}>
      <DialogContent className="rounded-2xl">
        <DialogHeader><DialogTitle className="font-display text-2xl font-medium">Your name</DialogTitle><DialogDescription>Shown to administrators and on everything you write.</DialogDescription></DialogHeader>
        <div><Label htmlFor="editname">Full name</Label><Input id="editname" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} maxLength={150} data-testid="input-edit-name" /><FieldError>{err}</FieldError></div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>Cancel</Button>
          <Button disabled={pending} data-testid="button-save-name" onClick={async () => { const v = validName(name); setErr(v); if (!v) await save(name.trim()); }}>{pending ? "Saving..." : "Save"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
