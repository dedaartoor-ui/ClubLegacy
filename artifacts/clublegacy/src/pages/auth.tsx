import { type ReactNode } from "react";
import { SignIn, SignUp } from "@clerk/react";
import { Link } from "wouter";
import { Wordmark, TAGLINE } from "@/components/brand";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function AuthLayout({ children, note }: { children: ReactNode; note: string }) {
  return (
    <div className="grid min-h-[100dvh] grid-cols-1 bg-background lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-foreground p-12 text-background lg:flex">
        <Link href="/" className="[&_span]:text-background"><Wordmark /></Link>
        <div>
          <p className="font-display text-4xl leading-tight">{TAGLINE}</p>
          <p className="mt-5 max-w-sm text-background/65">{note}</p>
        </div>
        <div className="term-tag text-background/40">2024–2025 · 2025–2026 · 2026–2027</div>
      </aside>
      <div className="flex min-w-0 flex-col items-center justify-center px-4 py-10">
        <Link href="/" className="mb-8 lg:hidden"><Wordmark /></Link>
        {children}
      </div>
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthLayout note="Pick up where your term left off: journals, guides, handovers, and the club's open proposals.">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </AuthLayout>
  );
}

export function SignUpPage() {
  return (
    <AuthLayout note="Use your full name so club administrators can recognize your membership request.">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </AuthLayout>
  );
}
