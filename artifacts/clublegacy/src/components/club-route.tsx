import { type ReactNode } from "react";
import { useParams } from "wouter";
import { Lock } from "lucide-react";
import { useGetWorkspace, getGetWorkspaceQueryKey, type Workspace } from "@workspace/api-client-react";
import { ClubShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { errorMessage, errorStatus } from "@/lib/club";

export function ClubRoute({ render, adminOnly }: { render: (ws: Workspace) => ReactNode; adminOnly?: boolean }) {
  const params = useParams<{ clubId: string }>();
  const clubId = params.clubId ?? "";
  const q = useGetWorkspace(clubId, { query: { enabled: !!clubId, queryKey: getGetWorkspaceQueryKey(clubId), refetchInterval: 20000 } });
  let body: ReactNode;
  if (q.isLoading) body = <PageSkeleton />;
  else if (q.isError || !q.data) {
    const s = errorStatus(q.error);
    body = s === 403 || s === 404
      ? <EmptyState icon={<Lock />} title="This workspace is private" description="You can only enter a club after an administrator approves your membership. Check your request status on My Clubs." action={<Button asChild><Link href="/clubs">Go to My Clubs</Link></Button>} />
      : <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} backHref="/clubs" />;
  } else if (adminOnly && !q.data.club.isAdmin) {
    body = <EmptyState icon={<Lock />} title="Administrators only" description="This page manages club membership. Ask your club administrator if something needs changing." action={<Button asChild variant="outline"><Link href={"/clubs/" + clubId}>Back to dashboard</Link></Button>} />;
  } else body = <div className="fade-up">{render(q.data)}</div>;
  return <ClubShell clubId={clubId} workspace={q.data}>{body}</ClubShell>;
}
