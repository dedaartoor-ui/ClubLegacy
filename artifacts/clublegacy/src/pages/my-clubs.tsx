import { Link } from "wouter";
import { ArrowRight, Clock, Plus, Search, XCircle, Archive, Shield } from "lucide-react";
import { useListMyClubs, type ClubMembership } from "@workspace/api-client-react";
import { AccountShell } from "@/components/app-shell";
import { RequireFullName } from "@/components/profile-name";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, Pill, TermTag } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand";
import { errorMessage } from "@/lib/club";

function Group({ title, items, render }: { title: string; items: ClubMembership[]; render: (c: ClubMembership) => React.ReactNode }) {
  if (!items.length) return null;
  return (
    <section className="mb-10">
      <div className="eyebrow mb-3">{title} <span className="ml-1 text-foreground/60">{items.length}</span></div>
      <div className="grid gap-3 md:grid-cols-2">{items.map(render)}</div>
    </section>
  );
}

export default function MyClubs() {
  const q = useListMyClubs({ query: { refetchInterval: 20000 } });
  const clubs = q.data ?? [];
  const by = (s: string) => clubs.filter((c) => c.status === s);
  const actions = (
    <>
      <Button asChild variant="outline" data-testid="button-join-club"><Link href="/clubs/join"><Search /> Join a club</Link></Button>
      <Button asChild data-testid="button-create-club"><Link href="/clubs/new"><Plus /> Create a club</Link></Button>
    </>
  );
  return (
    <AccountShell>
      <RequireFullName>
      <PageHeader eyebrow="My Clubs" title="Your clubs" description="Enter a workspace you belong to, or check on a request you've sent." actions={clubs.length ? actions : undefined} />
      {q.isLoading ? <ListSkeleton rows={3} /> : q.isError ? <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} /> : !clubs.length ? (
        <div className="surface grid overflow-hidden md:grid-cols-[1.1fr_1fr]">
          <div className="p-8 md:p-12">
            <LogoMark className="mb-6 h-10 w-10" />
            <h2 className="text-3xl font-medium">Welcome to ClubLegacy</h2>
            <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">Start a private workspace for your club, or ask to join one your executive team already uses.</p>
          </div>
          <div className="grid gap-3 border-t bg-background/50 p-6 md:border-l md:border-t-0 md:p-8">
            <Link href="/clubs/new" className="surface surface-hover flex items-center gap-4 p-5" data-testid="link-welcome-create">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Plus className="h-5 w-5" /></div>
              <div className="flex-1"><div className="font-semibold">Create a Club</div><div className="text-sm text-muted-foreground">You become its administrator.</div></div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link href="/clubs/join" className="surface surface-hover flex items-center gap-4 p-5" data-testid="link-welcome-join">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground"><Search className="h-5 w-5" /></div>
              <div className="flex-1"><div className="font-semibold">Join a Club</div><div className="text-sm text-muted-foreground">Search by name or university.</div></div>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <Group title="Active" items={by("active")} render={(c) => (
            <Link key={c.membershipId} href={"/clubs/" + c.id} className="surface surface-hover block p-5" data-testid={"card-club-" + c.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h3 className="truncate text-xl font-medium">{c.name}</h3><p className="truncate text-sm text-muted-foreground">{c.university}</p></div>
                {c.isAdmin && <Pill tone="accent"><Shield className="h-3 w-3" /> Admin</Pill>}
              </div>
              <div className="mt-5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm"><span className="font-medium">{c.position}</span><TermTag term={c.term} /></div>
                <span className="flex items-center gap-1 text-sm font-medium text-primary">Enter <ArrowRight className="h-4 w-4" /></span>
              </div>
            </Link>
          )} />
          <Group title="Pending approval" items={by("pending")} render={(c) => (
            <div key={c.membershipId} className="surface p-5" data-testid={"card-pending-" + c.id}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-lg font-medium">{c.name}</h3><p className="text-sm text-muted-foreground">{c.university}</p></div><Pill tone="warn"><Clock className="h-3 w-3" /> Pending Approval</Pill></div>
              <p className="mt-4 text-sm text-muted-foreground">Requested <span className="font-medium text-foreground">{c.position}</span> for <TermTag term={c.term} />. An administrator will review it.</p>
            </div>
          )} />
          <Group title="Not approved" items={by("rejected")} render={(c) => (
            <div key={c.membershipId} className="surface p-5" data-testid={"card-rejected-" + c.id}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-lg font-medium">{c.name}</h3><p className="text-sm text-muted-foreground">{c.university}</p></div><Pill tone="danger"><XCircle className="h-3 w-3" /> Rejected</Pill></div>
              <p className="mt-4 text-sm text-muted-foreground">Your request for {c.position} ({c.term}) was not approved. You have no access to this club's private information.</p>
            </div>
          )} />
          <Group title="Former" items={by("inactive")} render={(c) => (
            <div key={c.membershipId} className="surface p-5 opacity-80" data-testid={"card-former-" + c.id}>
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-lg font-medium">{c.name}</h3><p className="text-sm text-muted-foreground">{c.university}</p></div><Pill tone="muted"><Archive className="h-3 w-3" /> Former</Pill></div>
              <p className="mt-4 text-sm text-muted-foreground">Your knowledge from {c.position} ({c.term}) remains with the club.</p>
            </div>
          )} />
          {!by("active").length && <EmptyState title="No active workspaces yet" description="Once an administrator approves a request, the club appears here." action={actions} />}
        </>
      )}
      </RequireFullName>
    </AccountShell>
  );
}
