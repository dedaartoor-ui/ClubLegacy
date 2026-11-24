import { useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useClerk } from "@clerk/react";
import {
  BookOpen, BookMarked, Check, ChevronsUpDown, ClipboardList, Inbox, LayoutDashboard, Library, LogOut, Menu, Plus, Search, Settings, UsersRound, Vote,
} from "lucide-react";
import { useGetMe, useListMyClubs, type Workspace } from "@workspace/api-client-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Wordmark } from "@/components/brand";
import { initials } from "@/lib/club";
import { EditNameDialog } from "@/components/profile-name";
import { cn } from "@/lib/utils";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function UserBlock() {
  const { data: me } = useGetMe();
  const { signOut } = useClerk();
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-2">
      <EditNameDialog open={editing} onOpenChange={setEditing} />
      <Avatar className="h-8 w-8"><AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">{initials(me?.name)}</AvatarFallback></Avatar>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => setEditing(true)} className="block max-w-full truncate text-left text-sm font-medium hover:text-primary" title="Edit your name" data-testid="text-user-name">{me ? me.name || "Add your name" : "..."}</button>
        <div className="truncate text-xs text-muted-foreground">{me?.email}</div>
      </div>
      <Button variant="ghost" size="icon" aria-label="Sign out" data-testid="button-sign-out" onClick={() => signOut({ redirectUrl: basePath || "/" })}><LogOut /></Button>
    </div>
  );
}

function ClubSwitcher({ workspace }: { workspace?: Workspace }) {
  const { data: clubs } = useListMyClubs();
  const [, navigate] = useLocation();
  const active = (clubs ?? []).filter((c) => c.status === "active");
  const current = workspace?.club;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="surface flex w-full items-center gap-3 px-3 py-2.5 text-left hover-elevate" data-testid="button-club-switcher">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground font-display text-sm text-background">{initials(current?.name)}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{current?.name || "Loading club"}</div>
            <div className="truncate text-xs text-muted-foreground">{current?.university || ""}</div>
          </div>
          <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 rounded-xl">
        <DropdownMenuLabel className="eyebrow">Switch club</DropdownMenuLabel>
        {active.map((c) => (
          <DropdownMenuItem key={c.id} onClick={() => navigate("/clubs/" + c.id)} data-testid={"menu-club-" + c.id}>
            <div className="min-w-0 flex-1"><div className="truncate">{c.name}</div><div className="truncate text-xs text-muted-foreground">{c.position} · {c.term}</div></div>
            {c.id === current?.id && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/clubs")} data-testid="menu-all-clubs">All my clubs</DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/clubs/new")}><Plus className="h-4 w-4" /> Create a club</DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/clubs/join")}><Search className="h-4 w-4" /> Join a club</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NavLinks({ clubId, workspace, onNavigate }: { clubId: string; workspace?: Workspace; onNavigate?: () => void }) {
  const [location] = useLocation();
  const root = "/clubs/" + clubId;
  const items = [
    { href: root, label: "Dashboard", icon: LayoutDashboard },
    { href: root + "/journals", label: "My Journals", icon: BookOpen },
    { href: root + "/library", label: "Knowledge Library", icon: Library },
    { href: root + "/onboarding", label: "My Onboarding", icon: ClipboardList },
    { href: root + "/improvements", label: "Process Improvements", icon: Vote },
    { href: root + "/settings", label: "Club Settings", icon: Settings },
  ];
  const admin = [
    { href: root + "/requests", label: "Admin Requests", icon: Inbox, count: workspace?.dashboard.pendingRequests },
    { href: root + "/executives", label: "Manage Executives", icon: UsersRound },
  ];
  const render = (it: { href: string; label: string; icon: typeof BookMarked; count?: number }) => {
    const on = location === it.href;
    return (
      <Link key={it.href} href={it.href} onClick={onNavigate} data-testid={"link-nav-" + it.label.toLowerCase().replace(/\s+/g, "-")}
        className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          on ? "bg-card font-semibold text-foreground shadow-sm ring-1 ring-border" : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground")}>
        <it.icon className={cn("h-4 w-4", on ? "text-primary" : "text-muted-foreground")} />
        <span className="flex-1">{it.label}</span>
        {!!it.count && <span className="rounded-full bg-primary px-1.5 text-[0.7rem] font-semibold text-primary-foreground">{it.count}</span>}
      </Link>
    );
  };
  return (
    <nav className="space-y-0.5">
      {items.map(render)}
      {workspace?.club.isAdmin && (
        <>
          <div className="eyebrow px-3 pb-1 pt-5">Administration</div>
          {admin.map(render)}
        </>
      )}
    </nav>
  );
}

function SidebarBody({ clubId, workspace, onNavigate }: { clubId: string; workspace?: Workspace; onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <Link href="/clubs" onClick={onNavigate} className="px-2 pt-1" data-testid="link-home"><Wordmark /></Link>
      <ClubSwitcher workspace={workspace} />
      <div className="flex-1 overflow-y-auto"><NavLinks clubId={clubId} workspace={workspace} onNavigate={onNavigate} /></div>
      <div className="border-t pt-3"><UserBlock /></div>
    </div>
  );
}

export function ClubShell({ clubId, workspace, children }: { clubId: string; workspace?: Workspace; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-[100dvh] bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] border-r bg-sidebar md:block">
        <SidebarBody clubId={clubId} workspace={workspace} />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/clubs"><Wordmark /></Link>
        <Button variant="outline" size="icon" onClick={() => setOpen(true)} aria-label="Open menu" data-testid="button-mobile-menu"><Menu /></Button>
      </header>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[290px] bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarBody clubId={clubId} workspace={workspace} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <main className="md:pl-[272px]">
        <div className="mx-auto max-w-6xl px-4 py-8 md:px-10 md:py-12">{children}</div>
      </main>
    </div>
  );
}

export function AccountShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 md:px-8">
          <Link href="/clubs" data-testid="link-home"><Wordmark /></Link>
          <div className="w-64 max-w-[60vw]"><UserBlock /></div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-10 md:px-8 md:py-14">{children}</main>
    </div>
  );
}
