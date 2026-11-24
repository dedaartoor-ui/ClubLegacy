import { useEffect, useRef, type ReactNode } from "react";
import { ClerkProvider, Show, useClerk } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Redirect, Route, Switch, useLocation, Router as WouterRouter } from "wouter";
import { ErrorBoundary } from "@/components/error-boundary";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/landing";
import { SignInPage, SignUpPage } from "@/pages/auth";
import MyClubs from "@/pages/my-clubs";
import CreateClub from "@/pages/create-club";
import JoinClub from "@/pages/join-club";
import DashboardPage from "@/pages/club/dashboard";
import JournalsPage from "@/pages/club/journals";
import LibraryPage from "@/pages/club/library";
import OnboardingPage from "@/pages/club/onboarding";
import ImprovementsPage from "@/pages/club/improvements";
import SettingsPage from "@/pages/club/settings";
import RequestsPage from "@/pages/club/requests";
import ExecutivesPage from "@/pages/club/executives";

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: (n, e) => { const s = (e as { status?: number }).status; return s !== 401 && s !== 403 && s !== 404 && n < 2; }, refetchOnWindowFocus: false } } });

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY in .env file");
}

const clerkAppearance = {
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(14 66% 45%)",
    colorForeground: "hsl(222 22% 14%)",
    colorMutedForeground: "hsl(222 9% 40%)",
    colorDanger: "hsl(356 62% 46%)",
    colorBackground: "hsl(40 33% 99.2%)",
    colorInput: "hsl(40 33% 99.2%)",
    colorInputForeground: "hsl(222 22% 14%)",
    colorNeutral: "hsl(222 22% 14%)",
    fontFamily: "'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-[hsl(40_33%_99.2%)] rounded-2xl w-[440px] max-w-full overflow-hidden border border-[hsl(36_16%_88%)] shadow-[0_12px_32px_-12px_hsl(30_20%_20%/0.18)]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "font-['Fraunces'] text-2xl font-medium text-[hsl(222_22%_14%)]",
    headerSubtitle: "text-[hsl(222_9%_40%)]",
    socialButtonsBlockButtonText: "text-[hsl(222_22%_14%)] font-medium",
    formFieldLabel: "text-[hsl(222_22%_14%)] font-medium",
    footerActionLink: "text-[hsl(14_66%_42%)] font-semibold",
    footerActionText: "text-[hsl(222_9%_40%)]",
    dividerText: "text-[hsl(222_9%_40%)]",
    identityPreviewEditButton: "text-[hsl(14_66%_42%)]",
    formFieldSuccessText: "text-[hsl(160_40%_26%)]",
    alertText: "text-[hsl(356_55%_32%)]",
    logoBox: "justify-center",
    logoImage: "h-10 w-10",
    socialButtonsBlockButton: "border border-[hsl(36_14%_82%)] bg-[hsl(40_23%_97%)] rounded-xl",
    formButtonPrimary: "bg-[hsl(14_66%_45%)] text-[hsl(36_40%_98%)] rounded-xl shadow-none",
    formFieldInput: "border border-[hsl(36_14%_82%)] rounded-xl",
    footerAction: "justify-center",
    dividerLine: "bg-[hsl(36_16%_87%)]",
    alert: "bg-[hsl(356_60%_96%)] border border-[hsl(356_45%_85%)] rounded-xl",
    otpCodeFieldInput: "border border-[hsl(36_14%_82%)]",
    formFieldRow: "gap-3",
    main: "gap-5",
  },
};

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);
  return null;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in"><Redirect to="/clubs" /></Show>
      <Show when="signed-out"><Landing /></Show>
    </>
  );
}

function Protected({ children }: { children: ReactNode }) {
  return (
    <>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out"><Redirect to="/" /></Show>
    </>
  );
}

const guard = (C: () => ReactNode) => () => <Protected><C /></Protected>;

// Component identities must survive provider updates; recreating wrappers
// during render remounts pages and discards focused inputs and form drafts.
const protectedPages = {
  clubs: guard(MyClubs),
  create: guard(CreateClub),
  join: guard(JoinClub),
  dashboard: guard(DashboardPage),
  journals: guard(JournalsPage),
  library: guard(LibraryPage),
  onboarding: guard(OnboardingPage),
  improvements: guard(ImprovementsPage),
  settings: guard(SettingsPage),
  requests: guard(RequestsPage),
  executives: guard(ExecutivesPage),
};

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  useEffect(() => {
    const pages: Record<string, string> = {
      "sign-in": "Log In", "sign-up": "Sign Up", journals: "My Journals",
      library: "Knowledge Library", onboarding: "My Onboarding", improvements: "Process Improvements",
      settings: "Club Settings", requests: "Admin Requests", executives: "Manage Executives",
      clubs: "My Clubs", new: "Create a Club", join: "Join a Club",
    };
    const tail = location.split("/").filter(Boolean).pop() ?? "";
    const label = location === "/" ? "Your experience ends. Your knowledge doesn't." : pages[tail] ?? "Club Dashboard";
    document.title = `${label} | ClubLegacy`;
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
  }, [location]);
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Log in to your club's record" } },
        signUp: { start: { title: "Create your account", subtitle: "Use your full name so your club can recognize you" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <TooltipProvider>
          <RoutedErrorBoundary>
            <Switch>
              <Route path="/" component={HomeRedirect} />
              <Route path="/sign-in/*?" component={SignInPage} />
              <Route path="/sign-up/*?" component={SignUpPage} />
              <Route path="/clubs" component={protectedPages.clubs} />
              <Route path="/clubs/new" component={protectedPages.create} />
              <Route path="/clubs/join" component={protectedPages.join} />
              <Route path="/clubs/:clubId" component={protectedPages.dashboard} />
              <Route path="/clubs/:clubId/journals" component={protectedPages.journals} />
              <Route path="/clubs/:clubId/library" component={protectedPages.library} />
              <Route path="/clubs/:clubId/onboarding" component={protectedPages.onboarding} />
              <Route path="/clubs/:clubId/improvements" component={protectedPages.improvements} />
              <Route path="/clubs/:clubId/settings" component={protectedPages.settings} />
              <Route path="/clubs/:clubId/requests" component={protectedPages.requests} />
              <Route path="/clubs/:clubId/executives" component={protectedPages.executives} />
              <Route component={NotFound} />
            </Switch>
          </RoutedErrorBoundary>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
