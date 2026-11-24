import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  usePerformClubAction,
  getGetWorkspaceQueryKey,
  getListMyClubsQueryKey,
  getSearchClubsQueryKey,
  type ClubAction,
  type ProposalStatus,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function errorMessage(e: unknown): string {
  const err = e as { data?: { error?: string; message?: string } | string; message?: string } | null;
  if (err && typeof err.data === "object" && err.data) {
    if (err.data.error) return err.data.error;
    if (err.data.message) return err.data.message;
  }
  if (err && typeof err.data === "string" && err.data) return err.data;
  return err?.message || "Something went wrong. Please try again.";
}

export function errorStatus(e: unknown): number | undefined {
  const err = e as { status?: number } | null;
  return err?.status;
}

/** Runs a club command, refreshes workspace + clubs, toasts. Returns null on failure. */
export function useClubAction(clubId: string) {
  const qc = useQueryClient();
  const m = usePerformClubAction();
  const { toast } = useToast();
  const run = async (data: ClubAction, success?: string) => {
    try {
      const res = await m.mutateAsync({ clubId, data });
      if (data.action === "deleteClub") {
        const queryKey = getGetWorkspaceQueryKey(clubId);
        await qc.cancelQueries({ queryKey });
        qc.removeQueries({ queryKey });
      }
      await Promise.all([
        ...(data.action === "deleteClub" ? [] : [qc.invalidateQueries({ queryKey: getGetWorkspaceQueryKey(clubId) })]),
        qc.invalidateQueries({ queryKey: getListMyClubsQueryKey() }),
        ...(data.action === "deleteClub" ? [qc.invalidateQueries({ queryKey: getSearchClubsQueryKey() })] : []),
      ]);
      if (success) toast({ title: success });
      return res;
    } catch (e) {
      toast({ title: "That didn't go through", description: errorMessage(e), variant: "destructive" });
      return null;
    }
  };
  return { run, pending: m.isPending };
}

export const TERM_RE = /^\d{4}[–-]\d{4}$/;
export function normalizeTerm(t: string) {
  return t.trim().replace(/\s*[-–]\s*/, "–");
}
export function validateTerm(t: string): string | null {
  const n = normalizeTerm(t);
  if (!TERM_RE.test(n)) return "Use the format YYYY–YYYY, e.g. 2026–2027.";
  const [a, b] = n.split("–").map(Number);
  if (b <= a) return "The term must end after it starts.";
  return null;
}
export function defaultTerm() {
  const d = new Date();
  const y = d.getMonth() >= 4 ? d.getFullYear() : d.getFullYear() - 1;
  return y + "–" + (y + 1);
}

export function fmtDate(s?: string | null) {
  if (!s) return "";
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T12:00:00` : s);
  if (isNaN(d.getTime())) return s;
  return format(d, "MMM d, yyyy");
}

export const PROPOSAL_LABEL: Record<ProposalStatus, string> = {
  open: "Open for Voting",
  supported: "Majority Supported",
  opposed: "Majority Opposed",
  tied: "Tied",
  implemented: "Implemented",
  not_implemented: "Not Implemented",
};

export const JOURNAL_CATEGORIES = ["Mistake", "Challenge", "Discovery", "Success", "General Advice"];
export const GUIDE_CATEGORY_SUGGESTIONS = ["Finance", "Events", "Marketing", "Operations", "Sponsorship", "Governance", "Membership", "Communications"];
export const POSITION_SUGGESTIONS = ["President", "VP Finance", "VP Marketing", "VP Events", "VP Operations"];

export function initials(name?: string) {
  return (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
}

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
}
