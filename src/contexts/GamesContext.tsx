import { track } from '@/lib/analytics';
import { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { players, Game, Player } from '@/data/gamesData';
import { resolveIconUrl } from '@/lib/iconUrl';
import { parseISO } from 'date-fns';
import { currentSessionDay, sessionDayOf } from '@/lib/sessionDate';
import { dropPending, enqueuePending, readPending, withPending, type PendingRound } from '@/lib/pendingScores';
import { readCache, writeCache } from '@/lib/cache';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { ColorKey, setGlobalPlayerColorMap } from '@/lib/playerColors';
import { setGlobalPlayerDisplayNameMap } from '@/lib/playerNames';
import { useGroup } from '@/contexts/GroupContext';

interface GamesContextType {
  games: Game[];
  addGame: (name: string, countedInTotal?: boolean, isSmallGame?: boolean, extra?: { rulesSummary?: string; youtubeUrl?: string }) => Promise<{ id: string; name: string } | null>;
  /** resolves to whether the round is safe: saved, or kept on the device and sent as soon as there is a connection */
  addScoresToGame: (gameId: string, scores: Record<string, number>, options?: { retryable?: boolean; justCreated?: boolean }) => Promise<boolean>;
  /** nothing could be loaded and there is nothing saved from before */
  loadFailed: boolean;
  /** rounds entered on this device that the database has not confirmed yet */
  pendingSaves: number;
  /** the device's own idea of whether it has a connection */
  online: boolean;
  deleteGame: (gameId: string) => void;
  /** takes back a round entered a moment ago, whether or not it has reached the database */
  undoRound: (gameId: string, createdAt: string) => Promise<void>;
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
  /** visitors who have played with the group, most recent first */
  guestNames: string[];
  /** viewers (invite link) can look but not change anything */
  canEdit: boolean;
}

const GamesContext = createContext<GamesContextType | undefined>(undefined);

type SujefaResult = { player_name: string; created_at: string };
type PlayerMaps = { colors: Record<string, ColorKey>; names: Record<string, string> };

const toPlayDates = (days: string[]) => days.map((day) => parseISO(day));

export const GamesProvider = ({ children }: { children: ReactNode }) => {
  const { group, canEdit } = useGroup();
  /** viewers get a short note instead of a failed save */
  const viewOnly = () => {
    if (canEdit) return false;
    toast({ title: "Sul on ainult vaatamisõigus" });
    return true;
  };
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
  const [pendingSaves, setPendingSaves] = useState(() => readPending().length);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [guestNames, setGuestNames] = useState<string[]>(() => readCache<string[]>('guests') ?? []);
  // an older answer must not replace a newer one
  const loadSeq = useRef(0);
  const flushing = useRef(false);
  // who the players are in the database, so a save does not have to ask
  const knownPlayers = useRef<{ id: string; name: string }[]>([]);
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
    if (viewOnly()) return;
    // shown right away; the reload below confirms it
    setPlayDates((prev) => {
      const date = parseISO(day);
      if (prev.some((d) => d.getTime() === date.getTime())) return prev;
      return [...prev, date].sort((a, b) => b.getTime() - a.getTime());
    });
    const { error } = await supabase
      .from('play_sessions')
      .upsert({ played_on: day, group_id: group.id }, { onConflict: 'group_id,played_on', ignoreDuplicates: true });
    if (error) {
      console.error('Error saving play date:', error);
      toast({ title: "Viga kuupäeva salvestamisel", variant: "destructive" });
      await loadPlayDates();
      return;
    }
    await loadPlayDates();
  };

  const removePlayDate = async (day: string) => {
    if (viewOnly()) return;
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
    const seq = ++loadSeq.current;
    try {
      const [gamesResult, playersResult, scoresResult] = await Promise.all([
        supabase.from('games').select('*').order('created_at', { ascending: false }),
        supabase.from('players').select('*'),
        supabase.from('game_scores').select('*').order('round_number'),
      ]);
      const error = gamesResult.error ?? playersResult.error ?? scoresResult.error;
      if (error) throw error;
      if (seq !== loadSeq.current) return;
      const dbGames = gamesResult.data;
      // visitors have rows too, but they are not part of the group's own list
      const allPlayers = playersResult.data ?? [];
      const dbPlayers = allPlayers.filter((p) => !p.is_guest);
      const guestIds = new Map(allPlayers.filter((p) => p.is_guest).map((p) => [p.id, p.name]));
      const dbScores = (scoresResult.data ?? []).filter((s) => !guestIds.has(s.player_id));
      const guestScores = (scoresResult.data ?? []).filter((s) => guestIds.has(s.player_id));
      const guests = [...new Map(
        allPlayers.filter((p) => p.is_guest)
          .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
          .map((p) => [p.name, p.name]),
      ).values()];
      setGuestNames(guests);
      writeCache('guests', guests);

      // Update player color and display name maps from DB
      if (dbPlayers) {
        knownPlayers.current = dbPlayers.map((p) => ({ id: p.id, name: p.name }));
        const colorMap: Record<string, ColorKey> = {};
        const nameMap: Record<string, string> = {};
        for (const p of dbPlayers) {
          const key = p.name.toLowerCase();
          if (p.color && p.color !== 'default') colorMap[key] = p.color as ColorKey;
          if (p.display_name) {
            nameMap[key] = p.display_name;
          }
        }
        setPlayerColorMap(colorMap);
        setGlobalPlayerColorMap(colorMap);
        setPlayerDisplayNameMap(nameMap);
        setGlobalPlayerDisplayNameMap(nameMap);
        writeCache('playerMaps', { colors: colorMap, names: nameMap });
      }

      // who visited which round, by the round's number
      const guestRoundsOf = (gameId: string) => {
        const out: Record<number, string[]> = {};
        for (const s of guestScores) {
          if (s.game_id !== gameId) continue;
          (out[s.round_number] ??= []).push(guestIds.get(s.player_id) ?? '');
        }
        return Object.keys(out).length ? out : undefined;
      };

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
          iconUrl: resolveIconUrl(game.icon_url),
          players: gamePlayers,
          guestRounds: guestRoundsOf(game.id),
        };
      });

      // rounds still waiting to be sent stay on screen
      setGames(withPending(transformedGames));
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
      const idToName = new Map((dbPlayers || []).map((p) => [p.id, p.name]));

      // Fetch sujefa results
      const { data, error } = await supabase
        .from('sujefa_results')
        .select('player_id, created_at')
        .order('created_at', { ascending: false });
      if (error) throw error;

      const results = (data || []).map((item) => ({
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

  // Several events arrive for one change (a round is four rows), so they share one reload.
  const dirty = useRef(new Set<'games' | 'sujefa' | 'days'>());
  const reloadTimer = useRef<number>();
  const scheduleReload = (kind: 'games' | 'sujefa' | 'days') => {
    dirty.current.add(kind);
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(() => {
      const kinds = new Set(dirty.current);
      dirty.current.clear();
      if (kinds.has('games')) void loadGames();
      if (kinds.has('sujefa')) void loadSujefaResults();
      if (kinds.has('days')) void loadPlayDates();
    }, 350);
  };

  // Subscribe to real-time changes
  useEffect(() => {
    const gamesChannel = supabase
      .channel('games-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, () => scheduleReload('games'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_scores' }, () => scheduleReload('games'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sujefa_results' }, () => scheduleReload('sujefa'))
      // picks up color changes too
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => scheduleReload('games'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'play_sessions' }, () => scheduleReload('days'))
      .subscribe();

    return () => {
      window.clearTimeout(reloadTimer.current);
      supabase.removeChannel(gamesChannel);
    };
  }, []);

  /** Sends one waiting round. `rejected` means the database refused the data itself, so waiting would not help. */
  const sendRound = async (round: PendingRound): Promise<'saved' | 'offline' | 'rejected'> => {
    try {
      // The earlier-attempt check, the round number and (only if the players have not loaded yet) the players
      // are asked at the same time. An earlier attempt may have gone through with just the answer lost on the way back;
      // the round number comes from the database because the screen may be older than it.
      const [{ data: already, error: checkError }, { data: last, error: lastError }, dbPlayers] = await Promise.all([
        supabase.from('game_scores').select('id').eq('game_id', round.gameId).eq('created_at', round.createdAt).limit(1),
        supabase.from('game_scores').select('round_number').eq('game_id', round.gameId)
          .order('round_number', { ascending: false }).limit(1),
        knownPlayers.current.length
          ? Promise.resolve(knownPlayers.current)
          : supabase.from('players').select('id, name').eq('is_guest', false).then(({ data, error }) => {
              if (error) throw error;
              return data ?? [];
            }),
      ]);
      if (checkError) throw checkError;
      if (lastError) throw lastError;
      if (already?.length) return 'saved';
      if (!dbPlayers.length) throw new Error('No players');
      const nextRound = last?.length ? last[0].round_number + 1 : 0;

      // names in the result that are not the group's players are visitors
      const regularNames = new Set(dbPlayers.map((p) => p.name.toLowerCase()));
      const visitors = Object.keys(round.scores).filter((n) => !regularNames.has(n.toLowerCase()));
      const guestRows: { id: string; name: string }[] = [];
      for (const name of visitors) {
        const { data: found, error: findError } = await supabase.from('players').select('id, name').eq('is_guest', true).eq('name', name).maybeSingle();
        if (findError) throw findError;
        if (found) {
          guestRows.push(found);
          continue;
        }
        const { data: made, error: makeError } = await supabase
          .from('players')
          .insert({ name, is_guest: true, group_id: group.id })
          .select('id, name')
          .single();
        if (makeError) throw makeError;
        guestRows.push(made);
      }

      const { error } = await supabase.from('game_scores').insert(
        [...dbPlayers, ...guestRows].map((player) => ({
          game_id: round.gameId,
          player_id: player.id,
          score: round.scores[player.name] || 0,
          round_number: nextRound,
          created_at: round.createdAt,
        })),
      );
      if (error) throw error;
      return 'saved';
    } catch (error) {
      console.error('Error sending scores:', error);
      // data and constraint errors (SQLSTATE 22/23) will not get better by waiting; anything else may
      const code = (error as { code?: unknown })?.code;
      return typeof code === 'string' && /^2[23]/.test(code) ? 'rejected' : 'offline';
    }
  };

  /** Sends the waiting rounds in order, and stops at the first one that cannot go yet. */
  const flushPending = async () => {
    if (flushing.current) return;
    flushing.current = true;
    const days = new Set<string>();
    let changed = false;
    try {
      for (const round of readPending()) {
        // taken back while an earlier round was being sent
        if (!readPending().some((r) => r.createdAt === round.createdAt)) continue;
        const outcome = await sendRound(round);
        if (outcome === 'offline') break;
        dropPending(round.createdAt);
        setPendingSaves(readPending().length);
        changed = true;
        if (outcome === 'saved') {
          days.add(sessionDayOf(round.createdAt));
          track('game_logged', { night: sessionDayOf(round.createdAt) });
        }
        else saveFailed();
      }
    } finally {
      flushing.current = false;
      setPendingSaves(readPending().length);
    }
    if (changed) {
      for (const day of days) void addPlayDate(day);
      await loadGames();
    }
  };
  const flushRef = useRef(flushPending);
  flushRef.current = flushPending;

  // Coming back to the app or the network is the moment to send what waits and to catch up on what others did.
  useEffect(() => {
    const catchUp = () => {
      void flushRef.current();
      scheduleReload('games');
      scheduleReload('sujefa');
      scheduleReload('days');
    };
    const goOnline = () => {
      setOnline(true);
      catchUp();
    };
    const goOffline = () => setOnline(false);
    const visible = () => {
      if (document.visibilityState === 'visible') {
        setOnline(navigator.onLine);
        catchUp();
      }
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', visible);
    // rounds saved on an earlier visit
    void flushRef.current();
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('visibilitychange', visible);
    };
  }, []);

  // a weak connection may not announce itself, so waiting rounds are tried again now and then
  useEffect(() => {
    if (!pendingSaves) return;
    const id = window.setInterval(() => void flushRef.current(), 15000);
    return () => window.clearInterval(id);
  }, [pendingSaves]);


  const addGame = async (
    name: string,
    countedInTotal: boolean = true,
    isSmallGame: boolean = false,
    extra?: { rulesSummary?: string; youtubeUrl?: string },
  ): Promise<{ id: string; name: string } | null> => {
    if (viewOnly()) return null;
    try {
      const payload: {
        name: string;
        group_id: string;
        counted_in_total: boolean;
        is_small_game: boolean;
        rules_summary?: string;
        youtube_url?: string;
      } = {
        name,
        group_id: group.id,
        counted_in_total: countedInTotal,
        is_small_game: isSmallGame,
      };
      if (extra?.rulesSummary !== undefined) payload.rules_summary = extra.rulesSummary;
      if (extra?.youtubeUrl !== undefined) payload.youtube_url = extra.youtubeUrl;

      const { data, error } = await supabase
        .from('games')
        .upsert(payload, { onConflict: 'group_id,name' })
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

  const addScoresToGame = async (gameId: string, scores: Record<string, number>, options?: { retryable?: boolean; justCreated?: boolean }): Promise<boolean> => {
    if (viewOnly()) return false;
    // a game made a moment ago is not in this render's list yet
    if (!options?.justCreated && !games.some((g) => g.id === gameId)) return false;
    // an earlier "not saved" note is about to be out of date
    dismiss();
    // kept on the device first, so nothing below can lose it
    const round = enqueuePending(gameId, scores);
    setPendingSaves(readPending().length);
    setGames((prev) => withPending(prev, [round]));
    void flushRef.current();
    toast({
      title: "Tulemus salvestatud",
      duration: 8000,
      action: (
        <ToastAction altText="Võta tagasi" onClick={() => void undoRound(gameId, round.createdAt)}>
          Võta tagasi
        </ToastAction>
      ),
    });
    return true;
  };

  const undoRound = async (gameId: string, createdAt: string) => {
    if (viewOnly()) return;
    const stamp = (d: string) => new Date(d).getTime();
    // gone from the screen at once; the rows are found by the time they were saved
    setGames((prev) => prev.map((g) => g.id !== gameId ? g : {
      ...g,
      players: g.players.map((p) => {
        const keep = (p.scoreDates ?? []).map((d) => !d || stamp(d) !== stamp(createdAt));
        const pick = <T,>(list: T[]) => list.filter((_, i) => keep[i]);
        const scores = pick(p.scores);
        return {
          ...p,
          scores,
          total: scores.reduce((s, v) => s + v, 0),
          scoreDates: pick(p.scoreDates ?? []),
          originalRoundIndices: pick(p.originalRoundIndices ?? []),
        };
      }),
    }));
    // a round that never left the device has nothing to remove from the database
    const neverSent = readPending().some((r) => r.createdAt === createdAt) && !flushing.current;
    dropPending(createdAt);
    setPendingSaves(readPending().length);
    if (neverSent) return;
    try {
      // a send that was already under way may still land; wait for it, then remove what it wrote
      for (let i = 0; i < 100 && flushing.current; i++) await new Promise((r) => setTimeout(r, 100));
      const { error } = await supabase
        .from('game_scores')
        .delete()
        .eq('game_id', gameId)
        .eq('created_at', createdAt);
      if (error) throw error;
      await loadGames();
    } catch (error) {
      await loadGames();
      console.error('Error undoing round:', error);
      saveFailed(() => void undoRound(gameId, createdAt));
    }
  };

  const deleteGame = async (gameId: string) => {
    if (viewOnly()) return;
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
    if (viewOnly()) return;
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
    if (viewOnly()) return;
    const before = games;
    patchRound(gameId, roundIndex, scores);
    try {
      // a visitor's points stay as they were saved
      const { data: dbPlayers } = await supabase
        .from('players')
        .select('id, name')
        .eq('is_guest', false);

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
    if (viewOnly()) return;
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
    if (viewOnly()) return;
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
    if (viewOnly()) return;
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
    if (!canEdit) return;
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
  }, [saveFailed, canEdit]);

  const updatePlayerDisplayName = useCallback(async (playerName: string, displayName: string) => {
    if (!canEdit) return;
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
  }, [saveFailed, canEdit]);

  return (
    <GamesContext.Provider value={{ games, addGame, addScoresToGame, deleteGame, undoRound, deleteScoreFromGame, updateScoreForRound, toggleCountedInTotal, totalStandings, sujefaStandings, sujefaResults, addSujefaWin, updateSujefaWins, playDates, addPlayDate, removePlayDate, loading, loadFailed, pendingSaves, online, selectedSeason, setSelectedSeason, playerColorMap, updatePlayerColor, playerDisplayNameMap, updatePlayerDisplayName, pendingIconGameIds, markIconPending, clearIconPending, refreshGames: loadGames, guestNames, canEdit }}>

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
