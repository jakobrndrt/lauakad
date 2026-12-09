import { lazy, Suspense, useState, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { GamesProvider } from "./contexts/GamesContext";
import { TimerProvider } from "./contexts/TimerContext";
import PinLogin from "./components/PinLogin";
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

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [playersReady, setPlayersReady] = useState(restorePlayers);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Set up auth listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") clearCache();
      setIsAuthenticated(!!session);
    });
    // THEN check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setIsAuthenticated(!!session);
      setAuthChecked(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    setLoadFailed(false);
    loadPlayers()
      .then(() => setPlayersReady(true))
      .catch((error) => {
        console.error("Error loading players:", error);
        setLoadFailed(true);
      });
  }, [isAuthenticated, attempt]);

  // the launch splash waits for this: signed out, loaded, or failed all count as "something to show"
  const launchReady = authChecked && (!isAuthenticated || playersReady || loadFailed);
  useEffect(() => {
    if (launchReady) markLaunchReady();
  }, [launchReady]);

  if (!authChecked) {
    return <LoadingShapes shape="bars" />;
  }

  if (!isAuthenticated) {
    return <PinLogin onSuccess={() => setIsAuthenticated(true)} />;
  }

  // with players from the last visit, a failed refresh is not worth an error screen
  if (loadFailed && !playersReady) {
    return <ConnectionError onRetry={() => setAttempt((n) => n + 1)} />;
  }

  if (!playersReady) {
    return <LoadingShapes shape="bars" />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Backdrop />
          <GamesProvider>
            <TimerProvider>
              <ViewSettingsProvider>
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
              </ViewSettingsProvider>
            </TimerProvider>
          </GamesProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
