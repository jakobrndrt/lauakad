import { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { players, Game, Player } from '@/data/gamesData';
import { resolveIconUrl } from '@/lib/iconUrl';
import { parseISO } from 'date-fns';
import { currentSessionDay } from '@/lib/sessionDate';
import { readCache, writeCache } from '@/lib/cache';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { ColorKey, setGlobalPlayerColorMap } from '@/lib/playerColors';
import { setGlobalPlayerDisplayNameMap } from '@/lib/playerNames';

interface GamesContextType {
  games: Game[];
  addGame: (name: string, countedInTotal?: boolean, isSmallGame?: boolean, extra?: { rulesSummary?: string; youtubeUrl?: string }) => Promise<{ id: string; name: string } | null>;
  /** resolves to whether it was saved; `retryable: false` when the caller keeps the scores and offers the retry itself */
  addScoresToGame: (gameId: string, scores: Record<string, number>, options?: { retryable?: boolean }) => Promise<boolean>;
  /** nothing could be loaded and there is nothing saved from before */
  loadFailed: boolean;
  deleteGame: (gameId: string) => void;
  deleteScoreFromGame: (gameId: string, roundIndex: number) => void;
  updateScoreForRound: (gameId: string, roundIndex: number, scores: Record<string, number>) => void;
  toggleCountedInTotal: (gameId: string) => void;
  totalStandings: { name: string; score: number }[];
  sujefaStandings: { name: string; wins: number }[];
  /** every win with its time, for showing the count as it stood on a given evening */
  sujefaResults: SujefaResult[];
  addSujefaWin: (playerName: string) => void;
  updateSujefaWins: (playerName: string, newWins: number) => void;
  playDates: Date[];
  addPlayDate: (day: string) => Promise<void>;
  removePlayDate: (day: string) => Promise<void>;
  loading: boolean;
  selectedSeason: number | null;
  setSelectedSeason: (season: number | null) => void;
  playerColorMap: Record<string, ColorKey>;
  updatePlayerColor: (playerName: string, colorKey: ColorKey) => void;
  playerDisplayNameMap: Record<string, string>;
  updatePlayerDisplayName: (playerName: string, displayName: string) => Promise<void>;
  pendingIconGameIds: Set<string>;
  markIconPending: (gameId: string) => void;
  clearIconPending: (gameId: string) => void;
  refreshGames: () => Promise<void>;
}

const GamesContext = createContext<GamesContextType | undefined>(undefined);

type SujefaResult = { player_name: string; created_at: string };
type PlayerMaps = { colors: Record<string, ColorKey>; names: Record<string, string> };

const toPlayDates = (days: string[]) => days.map((day) => parseISO(day));

export const GamesProvider = ({ children }: { children: ReactNode }) => {
  // what was on screen last time, shown while the fresh data loads
  const [cached] = useState(() => {
    const maps = readCache<PlayerMaps>('playerMaps') ?? { colors: {}, names: {} };
    setGlobalPlayerColorMap(maps.colors);
    setGlobalPlayerDisplayNameMap(maps.names);
    return {
      maps,
      games: readCache<Game[]>('games'),
      sujefa: readCache<SujefaResult[]>('sujefa') ?? [],
      days: readCache<string[]>('playDays') ?? [],
    };
  });
  const [games, setGames] = useState<Game[]>(cached.games ?? []);
  const [sujefaResults, setSujefaResults] = useState<SujefaResult[]>(cached.sujefa);
  const [playDates, setPlayDates] = useState<Date[]>(() => toPlayDates(cached.days));
  const [selectedSeason, setSelectedSeason] = useState<number | null>(new Date().getFullYear());
  const [loading, setLoading] = useState(!cached.games);
  const [loadFailed, setLoadFailed] = useState(false);
  const [playerColorMap, setPlayerColorMap] = useState<Record<string, ColorKey>>(cached.maps.colors);
  const [playerDisplayNameMap, setPlayerDisplayNameMap] = useState<Record<string, string>>(cached.maps.names);
  const [pendingIconGameIds, setPendingIconGameIds] = useState<Set<string>>(new Set());
  const markIconPending = useCallback((gameId: string) => {
    setPendingIconGameIds((prev) => {
      const next = new Set(prev);
      next.add(gameId);
      return next;
    });
  }, []);
  const clearIconPending = useCallback((gameId: string) => {
    setPendingIconGameIds((prev) => {
      if (!prev.has(gameId)) return prev;
      const next = new Set(prev);
      next.delete(gameId);
      return next;
    });
  }, []);
  const { toast, dismiss } = useToast();
  /** Stays on screen until swiped away or retried, so a lost change is not missed. */
  const saveFailed = useCallback((retry?: () => void) => {
    toast({
      title: "Muudatus ei salvestunud",
      // without a retry button the screen behind still has the scores, so the note may leave by itself
      duration: retry ? 24 * 60 * 60 * 1000 : 6000,
      action: retry && (
        <ToastAction altText="Proovi uuesti" onClick={retry}>
          Uuesti
        </ToastAction>
      ),
    });
  }, [toast]);

  // Game nights, newest first
  const loadPlayDates = async () => {
    const { data, error } = await supabase
      .from('play_sessions')
      .select('played_on')
      .order('played_on', { ascending: false });
    if (error) {
      console.error('Error loading play dates:', error);
      return;
    }
    const days = (data || []).map((row) => row.played_on);
    writeCache('playDays', days);
    // parseISO reads a date-only value as local midnight, not UTC
    setPlayDates(toPlayDates(days));
  };

  const addPlayDate = async (day: string) => {
    // shown right away; the reload below confirms it
    setPlayDates((prev) => {
      const date = parseISO(day);
      if (prev.some((d) => d.getTime() === date.getTime())) return prev;
      return [...prev, date].sort((a, b) => b.getTime() - a.getTime());
    });
    const { error } = await supabase
      .from('play_sessions')
      .upsert({ played_on: day }, { onConflict: 'played_on', ignoreDuplicates: true });
    if (error) {
      console.error('Error saving play date:', error);
      toast({ title: "Viga kuupäeva salvestamisel", variant: "destructive" });
      await loadPlayDates();
      return;
    }
    await loadPlayDates();
  };

  const removePlayDate = async (day: string) => {
    setPlayDates((prev) => prev.filter((d) => d.getTime() !== parseISO(day).getTime()));
    const { error } = await supabase.from('play_sessions').delete().eq('played_on', day);
    if (error) {
      console.error('Error removing play date:', error);
      toast({ title: "Viga kuupäeva eemaldamisel", variant: "destructive" });
      await loadPlayDates();
      return;
    }
    await loadPlayDates();
  };

  const loadGames = async () => {
    try {
      const [gamesResult, playersResult, scoresResult] = await Promise.all([
        supabase.from('games').select('*').order('created_at', { ascending: false }),
        supabase.from('players').select('*'),
        supabase.from('game_scores').select('*').order('round_number'),
      ]);
      const error = gamesResult.error ?? playersResult.error ?? scoresResult.error;
      if (error) throw error;
      const dbGames = gamesResult.data;
      const dbPlayers = playersResult.data;
      const dbScores = scoresResult.data;

      // Update player color and display name maps from DB
      if (dbPlayers) {
        const colorMap: Record<string, ColorKey> = {};
        const nameMap: Record<string, string> = {};
        for (const p of dbPlayers) {
          const key = p.name.toLowerCase();
          if (p.color && p.color !== 'default') colorMap[key] = p.color as ColorKey;
          if ((p as any).display_name) {
            nameMap[key] = (p as any).display_name;
          }
        }
        setPlayerColorMap(colorMap);
        setGlobalPlayerColorMap(colorMap);
        setPlayerDisplayNameMap(nameMap);
        setGlobalPlayerDisplayNameMap(nameMap);
        writeCache('playerMaps', { colors: colorMap, names: nameMap });
      }

      // Transform database data into Game format
      const transformedGames: Game[] = (dbGames || []).map(game => {
        const gamePlayers: Player[] = (dbPlayers || []).map(player => {
          const playerScoreEntries = (dbScores || [])
            .filter(score => score.game_id === game.id && score.player_id === player.id)
            .sort((a, b) => a.round_number - b.round_number);

          return {
            name: player.name,
            scores: playerScoreEntries.map(s => s.score),
            total: playerScoreEntries.reduce((sum, s) => sum + s.score, 0),
            scoreDates: playerScoreEntries.map(s => s.created_at || ''),
            originalRoundIndices: playerScoreEntries.map(s => s.round_number),
          };
        });

        return {
          id: game.id,
          name: game.name,
          countedInTotal: game.counted_in_total,
          isSmallGame: game.is_small_game || false,
          iconUrl: resolveIconUrl((game as any).icon_url),
          players: gamePlayers
        };
      });

      setGames(transformedGames);
      setLoadFailed(false);
      writeCache('games', transformedGames);
    } catch (error) {
      setLoadFailed(true);
      console.error('Error loading games:', error);
    }
  };

  const loadSujefaResults = async () => {
    try {
      // Fetch players for id->name mapping
      const { data: dbPlayers, error: playersError } = await supabase
        .from('players')
        .select('id, name');
      if (playersError) throw playersError;
      const idToName = new Map((dbPlayers || []).map((p: any) => [p.id, p.name]));

      // Fetch sujefa results
      const { data, error } = await supabase
        .from('sujefa_results')
        .select('player_id, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;

      const results = (data || []).map((item: any) => ({
        player_name: idToName.get(item.player_id) || '',
        created_at: item.created_at,
      }));

      setSujefaResults(results);
      writeCache('sujefa', results);
    } catch (error) {
      console.error('Error loading sujefa results:', error);
    }
  };

  // Initial load
  useEffect(() => {
    const initializeData = async () => {
      try {
        await Promise.all([loadGames(), loadSujefaResults(), loadPlayDates()]);
      } catch (error) {
        console.error('Error initializing data:', error);
        toast({ title: "Viga andmete laadimisel", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };

    initializeData();
  }, []);

  // Subscribe to real-time changes
  useEffect(() => {
    const gamesChannel = supabase
      .channel('games-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, () => {
        loadGames();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_scores' }, () => {
        loadGames();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sujefa_results' }, () => {
        loadSujefaResults();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => {
        loadGames(); // Reload to pick up color changes
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'play_sessions' }, () => {
        loadPlayDates();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(gamesChannel);
    };
  }, []);


  const addGame = async (
    name: string,
    countedInTotal: boolean = true,
    isSmallGame: boolean = false,
    extra?: { rulesSummary?: string; youtubeUrl?: string },
  ): Promise<{ id: string; name: string } | null> => {
    try {
      const payload: {
        name: string;
        counted_in_total: boolean;
        is_small_game: boolean;
        rules_summary?: string;
        youtube_url?: string;
      } = {
        name,
        counted_in_total: countedInTotal,
        is_small_game: isSmallGame,
      };
      if (extra?.rulesSummary !== undefined) payload.rules_summary = extra.rulesSummary;
      if (extra?.youtubeUrl !== undefined) payload.youtube_url = extra.youtubeUrl;

      const { data, error } = await supabase
        .from('games')
        .upsert(payload, { onConflict: 'name' })
        .select('id, name')
        .single();

      if (error) throw error;
      // Explicitly reload so the new game appears immediately,
      // without waiting for the realtime subscription.
      await loadGames();
      return data ? { id: data.id, name: data.name } : null;
    } catch (error) {
      console.error('Error adding game:', error);
      saveFailed();
      return null;
    }
  };

  const addScoresToGame = async (gameId: string, scores: Record<string, number>, { retryable = true } = {}): Promise<boolean> => {
    const before = games.find((g) => g.id === gameId);
    // an earlier "not saved" note is about to be out of date
    dismiss();
    const restore = () => before && setGames((prev) => prev.map((g) => (g.id === gameId ? before : g)));
    try {
      const game = games.find(g => g.id === gameId);
      if (!game) return false;

      // Use max existing round_number + 1 to avoid conflicts after deletions
      const existingRounds = game.players[0]?.originalRoundIndices || [];
      const localNext = existingRounds.length > 0 ? Math.max(...existingRounds) + 1 : 0;

      const now = new Date().toISOString();
      setGames((prev) => prev.map((g) => g.id !== gameId ? g : {
        ...g,
        players: g.players.map((p) => ({
          ...p,
          scores: [...p.scores, scores[p.name] || 0],
          total: p.total + (scores[p.name] || 0),
          scoreDates: [...(p.scoreDates ?? []), now],
          originalRoundIndices: [...(p.originalRoundIndices ?? []), localNext],
        })),
      }));

      // the screen may be older than the database, so the round number comes from there
      const [{ data: dbPlayers }, { data: last, error: lastError }] = await Promise.all([
        supabase.from('players').select('id, name'),
        supabase.from('game_scores').select('round_number').eq('game_id', gameId)
          .order('round_number', { ascending: false }).limit(1),
      ]);

      if (lastError) throw lastError;
      if (!dbPlayers) throw new Error('No players');
      const nextRound = last?.length ? last[0].round_number + 1 : 0;

      const scoreInserts = dbPlayers.map(player => ({
        game_id: gameId,
        player_id: player.id,
        score: scores[player.name] || 0,
        round_number: nextRound
      }));

      const { error } = await supabase
        .from('game_scores')
        .insert(scoreInserts);

      if (error) throw error;
      // the result is in; the rest may follow
      void Promise.all([addPlayDate(currentSessionDay()), loadGames()]);
      return true;
    } catch (error) {
      restore();
      await loadGames();
      console.error('Error adding scores:', error);
      saveFailed(retryable ? () => void addScoresToGame(gameId, scores) : undefined);
      return false;
    }
  };

  const deleteGame = async (gameId: string) => {
    const before = games;
    setGames((prev) => prev.filter((g) => g.id !== gameId));
    try {
      const { error } = await supabase
        .from('games')
        .delete()
        .eq('id', gameId);

      if (error) throw error;
      await loadGames();
    } catch (error) {
      setGames(before);
      await loadGames();
      console.error('Error deleting game:', error);
      saveFailed(() => void deleteGame(gameId));
    }
  };

  /** Rewrites one stored round on screen, before the database has answered. */
  const patchRound = (gameId: string, roundIndex: number, scores: Record<string, number> | null) => {
    setGames((prev) => prev.map((g) => g.id !== gameId ? g : {
      ...g,
      players: g.players.map((p) => {
        const at = p.originalRoundIndices?.indexOf(roundIndex) ?? -1;
        if (at < 0) return p;
        const swap = <T,>(list: T[], value?: T) =>
          value === undefined ? list.filter((_, i) => i !== at) : list.map((v, i) => (i === at ? value : v));
        const next = swap(p.scores, scores ? scores[p.name] || 0 : undefined);
        return {
          ...p,
          scores: next,
          total: next.reduce((sum, v) => sum + v, 0),
          scoreDates: scores ? p.scoreDates : swap(p.scoreDates ?? []),
          originalRoundIndices: scores ? p.originalRoundIndices : swap(p.originalRoundIndices ?? []),
        };
      }),
    }));
  };

  const deleteScoreFromGame = async (gameId: string, roundIndex: number) => {
    const before = games;
    patchRound(gameId, roundIndex, null);
    try {
      const { error } = await supabase
        .from('game_scores')
        .delete()
        .eq('game_id', gameId)
        .eq('round_number', roundIndex);

      if (error) throw error;
      await loadGames();
    } catch (error) {
      setGames(before);
      await loadGames();
      console.error('Error deleting score:', error);
      saveFailed(() => void deleteScoreFromGame(gameId, roundIndex));
    }
  };

  const updateScoreForRound = async (gameId: string, roundIndex: number, scores: Record<string, number>) => {
    const before = games;
    patchRound(gameId, roundIndex, scores);
    try {
      const { data: dbPlayers } = await supabase
        .from('players')
        .select('id, name');

      if (!dbPlayers) return;

      const results = await Promise.all(dbPlayers.map((player) =>
        supabase
          .from('game_scores')
          .update({ score: scores[player.name] || 0 })
          .eq('game_id', gameId)
          .eq('player_id', player.id)
          .eq('round_number', roundIndex),
      ));
      const failed = results.find((r) => r.error);
      if (failed) throw failed.error;

      await loadGames();
    } catch (error) {
      setGames(before);
      await loadGames();
      console.error('Error updating scores:', error);
      saveFailed(() => void updateScoreForRound(gameId, roundIndex, scores));
    }
  };

  const toggleCountedInTotal = async (gameId: string) => {
    const before = games;
    try {
      const game = games.find(g => g.id === gameId);
      if (!game) return;

      setGames((prev) => prev.map((g) => (g.id === gameId ? { ...g, countedInTotal: !game.countedInTotal } : g)));

      const { error } = await supabase
        .from('games')
        .update({ counted_in_total: !game.countedInTotal })
        .eq('id', gameId);

      if (error) throw error;
      await loadGames();
    } catch (error) {
      setGames(before);
      await loadGames();
      console.error('Error toggling counted in total:', error);
      saveFailed(() => void toggleCountedInTotal(gameId));
    }
  };

  const totalStandings = useMemo(() => {
    const standings = players.map(playerName => {
      const score = games
        .filter(game => game.countedInTotal)
        .reduce((sum, game) => {
          const player = game.players.find(p => p.name === playerName);
          if (!player) return sum;
          if (selectedSeason === null) return sum + player.total;
          // Filter scores by season
          const filteredTotal = player.scores.reduce((s, sc, i) => {
            const date = player.scoreDates?.[i];
            if (date && new Date(date).getFullYear() === selectedSeason) return s + sc;
            return s;
          }, 0);
          return sum + filteredTotal;
        }, 0);
      
      return { name: playerName, score };
    });
    
    return standings.sort((a, b) => b.score - a.score);
  }, [games, selectedSeason]);

  const sujefaStandings = useMemo(() => {
    const standings = players.map(playerName => {
      const wins = sujefaResults.filter(r => {
        if (r.player_name !== playerName) return false;
        if (selectedSeason === null) return true;
        return new Date(r.created_at).getFullYear() === selectedSeason;
      }).length;
      return { name: playerName, wins };
    });
    
    return standings.sort((a, b) => b.wins - a.wins);
  }, [sujefaResults, selectedSeason]);

  const addSujefaWin = async (playerName: string) => {
    setSujefaResults((prev) => [{ player_name: playerName, created_at: new Date().toISOString() }, ...prev]);
    try {
      // Get player ID
      const { data: player } = await supabase
        .from('players')
        .select('id')
        .eq('name', playerName)
        .maybeSingle();

      if (!player) return;

      const { error } = await supabase
        .from('sujefa_results')
        .insert({ player_id: player.id });

      if (error) throw error;
      await addPlayDate(currentSessionDay());

      await loadSujefaResults();

      // Success
    } catch (error) {
      await loadSujefaResults();
      console.error('Error adding sujefa win:', error);
      saveFailed(() => void addSujefaWin(playerName));
    }
  };

  /** The count changes on screen at once; newest results are first in the list. */
  const patchSujefa = (playerName: string, newWins: number) => {
    const now = new Date();
    const inSeason = (r: SujefaResult) => selectedSeason === null || new Date(r.created_at).getFullYear() === selectedSeason;
    const change = newWins - (sujefaStandings.find((s) => s.name === playerName)?.wins ?? 0);
    const pastSeason = selectedSeason !== null && selectedSeason !== now.getFullYear();
    const date = pastSeason ? new Date(selectedSeason, 11, 31, 12) : now;
    setSujefaResults((prev) => {
      if (change >= 0) {
        const added = Array.from({ length: change }, () => ({ player_name: playerName, created_at: date.toISOString() }));
        return [...added, ...prev];
      }
      let toDrop = -change;
      return prev.filter((r) => !(r.player_name === playerName && inSeason(r) && toDrop-- > 0));
    });
  };

  const updateSujefaWins = async (playerName: string, newWins: number) => {
    // read before the screen changes
    const currentWins = sujefaStandings.find(s => s.name === playerName)?.wins || 0;
    if (newWins === currentWins) return;
    patchSujefa(playerName, newWins);
    try {
      // Get player ID
      const { data: player } = await supabase
        .from('players')
        .select('id')
        .eq('name', playerName)
        .maybeSingle();

      if (!player) return;

      if (newWins > currentWins) {
        // Add wins
        const winsToAdd = newWins - currentWins;
        // a win added to a past season is dated inside that season
        const pastSeason = selectedSeason !== null && selectedSeason !== new Date().getFullYear();
        const inserts = Array(winsToAdd).fill({
          player_id: player.id,
          ...(pastSeason && { created_at: new Date(selectedSeason, 11, 31, 12).toISOString() }),
        });
        const { error } = await supabase
          .from('sujefa_results')
          .insert(inserts);
        if (error) throw error;
        // a win added to the running season means we played today
        if (!pastSeason) await addPlayDate(currentSessionDay());
      } else {
        // Remove wins
        const winsToRemove = currentWins - newWins;
        let query = supabase
          .from('sujefa_results')
          .select('id')
          .eq('player_id', player.id);
        // only take away wins from the season being looked at
        if (selectedSeason !== null) {
          query = query
            .gte('created_at', new Date(selectedSeason, 0, 1).toISOString())
            .lt('created_at', new Date(selectedSeason + 1, 0, 1).toISOString());
        }
        const { data: resultsToDelete } = await query
          .order('created_at', { ascending: false })
          .limit(winsToRemove);

        if (resultsToDelete) {
          const idsToDelete = resultsToDelete.map(r => r.id);
          const { error } = await supabase
            .from('sujefa_results')
            .delete()
            .in('id', idsToDelete);
          if (error) throw error;
        }
      }

      await loadSujefaResults();

      // Success
    } catch (error) {
      await loadSujefaResults();
      console.error('Error updating sujefa wins:', error);
      saveFailed(() => void updateSujefaWins(playerName, newWins));
    }
  };

  const updatePlayerColor = useCallback(async (playerName: string, colorKey: ColorKey) => {
    setPlayerColorMap(prev => {
      const next = { ...prev, [playerName.toLowerCase()]: colorKey };
      setGlobalPlayerColorMap(next);
      return next;
    });
    try {
      const { error } = await supabase
        .from('players')
        .update({ color: colorKey })
        .eq('name', playerName);

      if (error) throw error;
    } catch (error) {
      await loadGames();
      console.error('Error updating player color:', error);
      saveFailed(() => void updatePlayerColor(playerName, colorKey));
    }
  }, [saveFailed]);

  const updatePlayerDisplayName = useCallback(async (playerName: string, displayName: string) => {
    const trimmed = displayName.trim().slice(0, 40);
    const key = playerName.toLowerCase();
    try {
      const { error } = await supabase
        .from('players')
        .update({ display_name: trimmed || null })
        .eq('name', playerName);

      if (error) throw error;

      setPlayerDisplayNameMap(prev => {
        const next = { ...prev };
        if (trimmed) {
          next[key] = trimmed;
        } else {
          delete next[key];
        }
        setGlobalPlayerDisplayNameMap(next);
        return next;
      });
    } catch (error) {
      console.error('Error updating player display name:', error);
      saveFailed(() => void updatePlayerDisplayName(playerName, displayName));
    }
  }, [saveFailed]);

  return (
    <GamesContext.Provider value={{ games, addGame, addScoresToGame, deleteGame, deleteScoreFromGame, updateScoreForRound, toggleCountedInTotal, totalStandings, sujefaStandings, sujefaResults, addSujefaWin, updateSujefaWins, playDates, addPlayDate, removePlayDate, loading, loadFailed, selectedSeason, setSelectedSeason, playerColorMap, updatePlayerColor, playerDisplayNameMap, updatePlayerDisplayName, pendingIconGameIds, markIconPending, clearIconPending, refreshGames: loadGames }}>

      {children}
    </GamesContext.Provider>
  );
};

export const useGames = () => {
  const context = useContext(GamesContext);
  if (!context) {
    throw new Error('useGames must be used within GamesProvider');
  }
  return context;
};
