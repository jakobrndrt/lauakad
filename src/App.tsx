import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { GamesProvider } from "./contexts/GamesContext";
import { TimerProvider } from "./contexts/TimerContext";
import PinLogin from "./components/PinLogin";
import Welcome from "./components/Welcome";
import Onboarding from "./components/Onboarding";
import FirstGame from "./components/FirstGame";
import AuthShell from "./components/AuthShell";
import { Button } from "./components/ui/button";
import { GroupProvider } from "./contexts/GroupContext";
import { useGames } from "./contexts/GamesContext";
import { cachedGroup, fetchMyGroup, readEntryParams, type Group } from "./lib/group";
import { players } from "./data/gamesData";
import { setAnalyticsGroup } from "./lib/analytics";
import { readCache, writeCache } from "./lib/cache";
import Pages from "./components/Pages";
import { ConnectionError, LoadingShapes } from "./components/StateScreens";
import TabBar from "./components/TabBar";
import ConnectionStrip from "./components/ConnectionStrip";
import { ViewSettingsProvider } from "./contexts/ViewSettingsContext";
import LazyBackground from "./components/LazyBackground";
import { supabase } from "./integrations/supabase/client";
import { loadPlayers, restorePlayers } from "./lib/loadPlayers";
import { clearCache } from "./lib/cache";
import { markLaunchReady } from "./lib/launch";

const queryClient = new QueryClient();

// opened from a game, never the first screen, so it loads on the way there
const GameTimer = lazy(() => import("./pages/GameTimer"));

// the background is told which page is up, so it can rest while pages change
const Backdrop = () => <LazyBackground scene={useLocation().pathname} calm />;

/** A group with no games yet starts with a first result, once. Anyone may skip it. */
const FirstRun = ({ children }: { children: ReactNode }) => {
  const { games, loading, canEdit } = useGames();
  const [done, setDone] = useState(() => !!readCache<boolean>("firstGameDone"));
  if (!loading && games.length === 0 && canEdit && !done) {
    return (
      <FirstGame
        onDone={() => {
          writeCache("firstGameDone", true);
          setDone(true);
        }}
      />
    );
  }
  return <>{children}</>;
};

const App = () => {
  const entry = useMemo(readEntryParams, []);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  // undefined: not asked yet; null: asked, and there is no group
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [groupFailed, setGroupFailed] = useState(false);
  const [playersReady, setPlayersReady] = useState(restorePlayers);
  const [playerCount, setPlayerCount] = useState(() => (restorePlayers() ? players.length : -1));
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const apply = (session: { user: { id: string; is_anonymous?: boolean } } | null) => {
      setUserId(session?.user.id ?? null);
      setIsAnonymous(!!session?.user.is_anonymous);
    };
    // Set up auth listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        clearCache();
        players.splice(0, players.length);
        setGroup(undefined);
        setPlayersReady(false);
        setPlayerCount(-1);
      }
      apply(session);
    });
    // THEN check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      apply(session);
      setAuthChecked(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  // which group this account is in; the last answer opens the app while the new one is on its way
  useEffect(() => {
    if (!userId) return;
    setGroupFailed(false);
    const cached = cachedGroup();
    if (cached) setGroup((prev) => prev ?? cached);
    fetchMyGroup()
      .then(setGroup)
      .catch((error) => {
        console.error("Error loading the group:", error);
        if (!cached) setGroupFailed(true);
      });
  }, [userId, attempt]);

  useEffect(() => {
    if (!group) return;
    setLoadFailed(false);
    loadPlayers()
      .then((count) => {
        setPlayerCount(count);
        setPlayersReady(true);
      })
      .catch((error) => {
        console.error("Error loading players:", error);
        setLoadFailed(true);
      });
  }, [group?.id, attempt]);

  // events carry the group's id, never its room code
  useEffect(() => setAnalyticsGroup(group?.id ?? null), [group?.id]);

  const switchTo = useCallback((next: Group) => {
    // everything cached belongs to the old group
    clearCache();
    players.splice(0, players.length);
    setPlayersReady(false);
    setPlayerCount(-1);
    queryClient.clear();
    writeCache("group", next);
    setGroup(next);
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  // the launch splash waits for this: signed out, loaded, or failed all count as "something to show"
  const launchReady = authChecked && (!userId || groupFailed || group === null || (!!group && (playerCount >= 0 || loadFailed)));
  useEffect(() => {
    if (launchReady) markLaunchReady();
  }, [launchReady]);

  if (!authChecked) {
    return <LoadingShapes shape="bars" />;
  }

  if (!userId) {
    // the old shared PIN, for the group that started on it: /?pin
    if (entry.pin) return <PinLogin onSuccess={() => undefined} />;
    return <Welcome entry={entry} onJoined={setGroup} />;
  }

  if (groupFailed) {
    return <ConnectionError onRetry={() => setAttempt((n) => n + 1)} />;
  }

  if (group === undefined) {
    return <LoadingShapes shape="bars" />;
  }

  if (group === null) {
    // a visitor without a group joins; someone with an email account starts one
    if (isAnonymous || entry.code || entry.invite) return <Welcome entry={entry} onJoined={setGroup} />;
    return <Onboarding group={null} onGroup={switchTo} onPlayers={() => undefined} signOut={signOut} />;
  }

  // with players from the last visit, a failed refresh is not worth an error screen
  if (loadFailed && !playersReady) {
    return <ConnectionError onRetry={() => setAttempt((n) => n + 1)} />;
  }

  if (playerCount < 0) {
    return <LoadingShapes shape="bars" />;
  }

  const isOwner = group.role === "owner";
  if (playerCount < 2) {
    if (isOwner) {
      return <Onboarding group={group} onGroup={setGroup} onPlayers={() => setAttempt((n) => n + 1)} signOut={signOut} />;
    }
    return (
      <AuthShell title={group.name} subtitle="Grupp on veel pooleli. Looja lisab mängijad, siis näed siin seisu.">
        <div className="space-y-3">
          <Button size="lg" className="w-full" onClick={() => setAttempt((n) => n + 1)}>
            Vaata uuesti
          </Button>
          <Button size="lg" variant="ghost" className="w-full text-muted-foreground" onClick={signOut}>
            Logi välja
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <GroupProvider value={{ group, canEdit: group.role !== "viewer", isOwner, setGroup, switchTo, isAnonymous, signOut }}>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Backdrop />
            <GamesProvider key={group.id}>
              <TimerProvider>
                <ViewSettingsProvider>
                  <FirstRun>
                    <Routes>
                      {/* one shared element for both, so the pages can slide past each other */}
                      <Route element={<Pages />}>
                        <Route path="/" element={null} />
                        <Route path="/games" element={null} />
                      </Route>
                      <Route path="/timer" element={<Suspense fallback={<LoadingShapes shape="bars" />}><GameTimer /></Suspense>} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                    <ConnectionStrip />
                    <TabBar />
                  </FirstRun>
                </ViewSettingsProvider>
              </TimerProvider>
            </GamesProvider>
          </BrowserRouter>
        </GroupProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
