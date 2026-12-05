import { useState, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { GamesProvider } from "./contexts/GamesContext";
import { TimerProvider } from "./contexts/TimerContext";
import PinLogin from "./components/PinLogin";
import Pages from "./components/Pages";
import GameTimer from "./pages/GameTimer";
import NotFound from "./pages/NotFound";
import TabBar from "./components/TabBar";
import { ViewSettingsProvider } from "./contexts/ViewSettingsContext";
import AnimatedBackground from "./components/AnimatedBackground";
import { supabase } from "./integrations/supabase/client";
import { loadPlayers, restorePlayers } from "./lib/loadPlayers";
import { clearCache } from "./lib/cache";

const queryClient = new QueryClient();

// the background is told which page is up, so it can rest while pages change
const Backdrop = () => <AnimatedBackground scene={useLocation().pathname} calm />;

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [playersReady, setPlayersReady] = useState(restorePlayers);
  const [loadFailed, setLoadFailed] = useState(false);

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
  }, [isAuthenticated]);

  if (!authChecked) {
    return null;
  }

  if (!isAuthenticated) {
    return <PinLogin onSuccess={() => setIsAuthenticated(true)} />;
  }

  // with players from the last visit, a failed refresh is not worth an error screen
  if (loadFailed && !playersReady) {
    return <p className="p-6 text-center">Viga andmete laadimisel</p>;
  }

  if (!playersReady) {
    return null;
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
                <Route path="/timer" element={<GameTimer />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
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
