import { createContext, useContext, useState, useRef, useCallback, useEffect, type ReactNode } from "react";
import { players } from "@/data/gamesData";
import { supabase } from "@/integrations/supabase/client";
import { useGames } from "@/contexts/GamesContext";
import { firePlayerConfetti } from "@/lib/confetti";

type Phase = "select-game" | "select-sujefa" | "select-player" | "countdown" | "running" | "paused" | "finished" | "idle";

interface PlayerTime {
  name: string;
  accumulated: number;
  turns: number;
}

interface TimerContextType {
  phase: Phase;
  selectedGameId: string | null;
  activePlayer: string | null;
  playerTimes: PlayerTime[];
  totalElapsed: number;
  currentTurnElapsed: number;
  countdownValue: number;
  scores: Record<string, number>;
  timerId: string | null;

  startNewSession: (gameId?: string) => void;
  handleSelectGame: (gameId: string) => void;
  handleSujefaWin: (playerName: string) => void;
  handleSelectStartingPlayer: (playerName: string) => Promise<void>;
  switchPlayer: (newPlayer: string) => void;
  handlePause: () => void;
  handleResume: () => void;
  handleFinish: () => Promise<void>;
  handleScoreSelect: (playerName: string, score: number) => void;
  handleSaveScores: () => void;
  resetTimer: () => void;
  isTimerRunning: boolean;
  isTimerActive: boolean;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

export const TimerProvider = ({ children }: { children: ReactNode }) => {
  const { addScoresToGame, addSujefaWin: ctxAddSujefaWin } = useGames();

  const [phase, setPhase] = useState<Phase>("idle");
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [countdownValue, setCountdownValue] = useState(3);
  const [activePlayer, setActivePlayer] = useState<string | null>(null);
  const [playerTimes, setPlayerTimes] = useState<PlayerTime[]>(
    players.map((name) => ({ name, accumulated: 0, turns: 0 }))
  );
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [turnStart, setTurnStart] = useState<number>(0);
  const [currentTurnElapsed, setCurrentTurnElapsed] = useState(0);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [timerId, setTimerId] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameStartRef = useRef<number>(0);
  const pausedTotalRef = useRef<number>(0);
  const pausedTurnRef = useRef<number>(0);

  const isTimerRunning = phase === "running" || phase === "paused" || phase === "countdown";
  const isTimerActive = isTimerRunning || phase === "select-sujefa" || phase === "select-player";

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const resetTimer = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setPhase("idle");
    setSelectedGameId(null);
    setActivePlayer(null);
    setPlayerTimes(players.map((name) => ({ name, accumulated: 0, turns: 0 })));
    setTotalElapsed(0);
    setTurnStart(0);
    setCurrentTurnElapsed(0);
    setScores({});
    setTimerId(null);
    gameStartRef.current = 0;
    pausedTotalRef.current = 0;
    pausedTurnRef.current = 0;
  }, []);

  const startNewSession = useCallback((gameId?: string) => {
    resetTimer();
    if (gameId) {
      setSelectedGameId(gameId);
      setPhase("select-sujefa");
    } else {
      setPhase("select-game");
    }
  }, [resetTimer]);

  const handleSelectGame = useCallback((gameId: string) => {
    setSelectedGameId(gameId);
    setPhase("select-sujefa");
  }, []);

  const handleSelectStartingPlayer = useCallback(async (playerName: string) => {
    setActivePlayer(playerName);
    setPhase("countdown");
    setCountdownValue(3);
    const { data } = await supabase
      .from("game_timers")
      .insert({ game_id: selectedGameId })
      .select()
      .single();
    if (data) setTimerId(data.id);
  }, [selectedGameId]);

  const handleSujefaWin = useCallback((playerName: string) => {
    ctxAddSujefaWin(playerName);
    firePlayerConfetti(playerName);
    void handleSelectStartingPlayer(playerName);
  }, [ctxAddSujefaWin, handleSelectStartingPlayer]);

  // Countdown
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdownValue <= 0) {
      const now = Date.now();
      gameStartRef.current = now;
      setTurnStart(now);
      setPlayerTimes((prev) =>
        prev.map((pt) =>
          pt.name === activePlayer ? { ...pt, turns: pt.turns + 1 } : pt
        )
      );
      setPhase("running");
      return;
    }
    const timeout = setTimeout(() => setCountdownValue((v) => v - 1), 1000);
    return () => clearTimeout(timeout);
  }, [phase, countdownValue, activePlayer]);

  // Running interval
  useEffect(() => {
    if (phase === "running") {
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        setTotalElapsed(Math.floor((now - gameStartRef.current) / 1000) + pausedTotalRef.current);
        setCurrentTurnElapsed(Math.floor((now - turnStart) / 1000) + pausedTurnRef.current);
      }, 100);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    }
  }, [phase, turnStart]);

  const switchPlayer = useCallback(
    (newPlayer: string) => {
      if (!activePlayer || newPlayer === activePlayer || phase !== "running") return;
      const now = Date.now();
      const turnSeconds = Math.floor((now - turnStart) / 1000) + pausedTurnRef.current;
      setPlayerTimes((prev) =>
        prev.map((pt) => {
          if (pt.name === activePlayer) return { ...pt, accumulated: pt.accumulated + turnSeconds };
          if (pt.name === newPlayer) return { ...pt, turns: pt.turns + 1 };
          return pt;
        })
      );
      setActivePlayer(newPlayer);
      setTurnStart(now);
      pausedTurnRef.current = 0;
      setCurrentTurnElapsed(0);
    },
    [activePlayer, turnStart, phase]
  );

  const handlePause = useCallback(() => {
    if (phase === "running") {
      const now = Date.now();
      pausedTotalRef.current = totalElapsed;
      pausedTurnRef.current = Math.floor((now - turnStart) / 1000) + pausedTurnRef.current;
      if (intervalRef.current) clearInterval(intervalRef.current);
      setPhase("paused");
    }
  }, [phase, turnStart, totalElapsed]);

  const handleResume = useCallback(() => {
    if (phase === "paused") {
      const now = Date.now();
      gameStartRef.current = now;
      setTurnStart(now);
      setPhase("running");
    }
  }, [phase]);

  const handleFinish = useCallback(async () => {
    const now = Date.now();
    const finalTurnSeconds = phase === "running" && activePlayer
      ? Math.floor((now - turnStart) / 1000) + pausedTurnRef.current : 0;
    if (phase === "running" && activePlayer) {
      setPlayerTimes((prev) =>
        prev.map((pt) =>
          pt.name === activePlayer ? { ...pt, accumulated: pt.accumulated + finalTurnSeconds } : pt
        )
      );
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    const finalPlayerTimes: Record<string, number> = {};
    playerTimes.forEach((pt) => {
      finalPlayerTimes[pt.name] =
        pt.accumulated + (pt.name === activePlayer && phase === "running" ? finalTurnSeconds : 0);
    });
    if (timerId) {
      await supabase
        .from("game_timers")
        .update({
          ended_at: new Date().toISOString(),
          duration_seconds: totalElapsed,
          game_id: selectedGameId,
          player_times: finalPlayerTimes,
        })
        .eq("id", timerId);
    }
    setPhase("finished");
  }, [phase, activePlayer, turnStart, playerTimes, timerId, totalElapsed, selectedGameId]);

  const handleScoreSelect = useCallback((playerName: string, score: number) => {
    setScores((prev) => {
      if (prev[playerName] === score) {
        const next = { ...prev };
        delete next[playerName];
        return next;
      }
      return { ...prev, [playerName]: score };
    });
  }, []);

  const handleSaveScores = useCallback(() => {
    if (selectedGameId && Object.keys(scores).length > 0) {
      addScoresToGame(selectedGameId, scores);
    }
    resetTimer();
  }, [selectedGameId, scores, addScoresToGame, resetTimer]);

  return (
    <TimerContext.Provider
      value={{
        phase, selectedGameId, activePlayer, playerTimes, totalElapsed,
        currentTurnElapsed, countdownValue, scores, timerId, isTimerRunning, isTimerActive,
        startNewSession, handleSelectGame, handleSujefaWin,
        handleSelectStartingPlayer, switchPlayer, handlePause, handleResume,
        handleFinish, handleScoreSelect, handleSaveScores, resetTimer,
      }}
    >
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = () => {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer must be used within TimerProvider");
  return ctx;
};
