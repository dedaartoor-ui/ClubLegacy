import { Link } from "wouter";
import { ArrowRight, BookOpen, ClipboardCheck, Lock, ListOrdered, Vote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark, TAGLINE } from "@/components/brand";
import { TermTag } from "@/components/kit";

const steps = [
  { n: "01", t: "Record as you go", d: "Write a Learning Journal the week something goes wrong, or right. Keep an Ongoing Task Guide for the jobs you repeat every term." },
  { n: "02", t: "Prepare the handover", d: "Before your term ends, build a checklist for whoever takes your seat, linked to the entries that explain each task." },
  { n: "03", t: "Onboard with context", d: "Your successor is approved into your position and finds your checklist waiting, with their own progress saved." },
  { n: "04", t: "Improve together", d: "Any executive can propose changing how the club works and choose which positions can vote. Eligible voters are recorded when voting opens." },
];

export default function Landing() {
  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="sticky top-0 z-30 border-b border-transparent bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 md:px-8">
          <Wordmark />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" data-testid="link-sign-in"><Link href="/sign-in">Log in</Link></Button>
            <Button asChild data-testid="link-sign-up"><Link href="/sign-up">Sign up</Link></Button>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-20 pt-14 md:px-8 md:pt-24">
        <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_1fr]">
          <div className="fade-up">
            <div className="eyebrow mb-5">For university club executives</div>
            <h1 className="text-[2.7rem] font-medium leading-[1.04] md:text-[4.1rem]" data-testid="text-tagline">
              Your experience ends.<br /><span className="italic text-primary">Your knowledge doesn't.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              ClubLegacy keeps what each executive actually learned (the mistakes, the deadlines, the step-by-step of how things get done) and hands it to the next person in the same role.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 rounded-xl px-6 text-base" data-testid="button-hero-sign-up"><Link href="/sign-up">Start your club's record <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-xl px-6 text-base" data-testid="button-hero-sign-in"><Link href="/sign-in">Log in</Link></Button>
            </div>
          </div>

          <div className="relative" aria-label="Example of a position's history">
            <div className="surface p-6 shadow-lg">
              <div className="mb-5 flex items-center justify-between">
                <div><div className="eyebrow">Example position</div><div className="font-display text-xl">VP Finance</div></div>
                <Lock className="h-4 w-4 text-muted-foreground" />
              </div>
              <ol className="relative space-y-4 border-l-2 border-dashed border-border pl-6">
                {[
                  { term: "2024–2025", t: "How to apply for club funding", k: "Task Guide", dim: true },
                  { term: "2025–2026", t: "Late reimbursement submissions", k: "Learning Journal", dim: true },
                  { term: "2026–2027", t: "Handover checklist: 5 tasks", k: "Onboarding", dim: false },
                ].map((r) => (
                  <li key={r.term} className="relative">
                    <span className={"absolute -left-[31px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-card " + (r.dim ? "bg-muted-foreground/40" : "bg-primary")} />
                    <div className={"rounded-xl border p-4 " + (r.dim ? "bg-background/60" : "border-primary/30 bg-accent/60")}>
                      <div className="mb-1 flex items-center gap-2"><TermTag term={r.term} /><span className="text-xs text-muted-foreground">{r.k}</span></div>
                      <div className="text-sm font-medium">{r.t}</div>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-5 text-xs text-muted-foreground">Illustration. Every term's record stays attached to the position it came from.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-card/60">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[1fr_1.4fr] md:px-8">
          <div>
            <div className="eyebrow mb-3">The problem</div>
            <h2 className="text-3xl font-medium leading-tight md:text-4xl">Every September, a new executive starts from zero.</h2>
          </div>
          <div className="space-y-4 text-[1.02rem] leading-relaxed text-muted-foreground">
            <p>Terms last a year. The person who knew which form the student union needs, which sponsor replies to email and which never does, graduates. What remains is a shared drive nobody can navigate and a group chat that started in 2022.</p>
            <p>ClubLegacy organizes knowledge by the role that produced it, so the next VP Finance reads what previous VPs Finance wrote, and nothing they don't need.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="mb-10 max-w-2xl">
          <div className="eyebrow mb-3">Two kinds of knowledge</div>
          <h2 className="text-3xl font-medium md:text-4xl">Some things happen once. Some happen every term.</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
          <div className="surface p-7">
            <BookOpen className="mb-4 h-5 w-5 text-primary" />
            <h3 className="text-2xl font-medium">Learning Journal</h3>
            <p className="mt-2 text-muted-foreground">A single experience, tagged as a Mistake, Challenge, Discovery, Success, or General Advice.</p>
            <dl className="mt-6 space-y-3 text-sm">
              {[["What happened?", "We collected receipts too late after the gala."], ["What did you learn?", "Gathering receipts immediately reduces delays."], ["Advice", "Ask for receipts within 48 hours of every event."]].map(([a, b]) => (
                <div key={a} className="rounded-xl bg-background p-3"><dt className="eyebrow mb-1">{a}</dt><dd>{b}</dd></div>
              ))}
            </dl>
          </div>
          <div className="surface p-7">
            <ListOrdered className="mb-4 h-5 w-5 text-primary" />
            <h3 className="text-2xl font-medium">Ongoing Task Guide</h3>
            <p className="mt-2 text-muted-foreground">How a recurring responsibility is done, updated all term, frozen when the term ends.</p>
            <ol className="mt-6 space-y-2 text-sm">
              {["Confirm eligibility requirements", "Find the current funding application", "Gather the required documents", "Submit before the deadline"].map((s, i) => (
                <li key={s} className="flex items-center gap-3"><span className="term-tag flex h-6 w-6 items-center justify-center rounded-full bg-accent text-accent-foreground">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="bg-foreground text-background">
        <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <div className="eyebrow mb-3 !text-background/60">How a term moves</div>
          <h2 className="mb-12 max-w-2xl text-3xl font-medium md:text-4xl">Pass it on, deliberately.</h2>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="border-t border-background/20 pt-5">
                <div className="term-tag mb-3 text-[hsl(14_70%_68%)]">{s.n}</div>
                <h3 className="mb-2 text-xl font-medium">{s.t}</h3>
                <p className="text-sm leading-relaxed text-background/70">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-20 md:grid-cols-3 md:px-8">
        {[
          { i: Lock, t: "Private by role", d: "Members only see knowledge from their own position. Being an admin doesn't unlock anyone else's journals." },
          { i: ClipboardCheck, t: "Handovers that last", d: "Published checklists stay with the position after their author leaves. Successors track progress individually." },
          { i: Vote, t: "Decisions on record", d: "Proposals, one immutable vote each, and the admin's implementation notes, kept for future teams." },
        ].map((f) => (
          <div key={f.t} className="surface p-6">
            <f.i className="mb-4 h-5 w-5 text-primary" />
            <h3 className="mb-2 text-lg font-medium">{f.t}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{f.d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24 md:px-8">
        <div className="surface flex flex-col items-start justify-between gap-6 bg-accent/50 p-8 md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-3xl font-medium">Leave the next executive something useful.</h2>
            <p className="mt-2 text-muted-foreground">Create your club in a minute, then invite your executive team to request access.</p>
          </div>
          <Button asChild size="lg" className="h-12 rounded-xl px-6" data-testid="button-cta-sign-up"><Link href="/sign-up">Create an account <ArrowRight /></Link></Button>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:px-8">
          <Wordmark />
          <span>{TAGLINE}</span>
        </div>
      </footer>
    </div>
  );
}
