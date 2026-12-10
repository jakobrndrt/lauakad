import { beforeEach, describe, expect, it } from "vitest";
import { dropPending, enqueuePending, readPending, withPending } from "@/lib/pendingScores";
import { makeGame } from "./helpers";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});

describe("pending score queue", () => {
  it("queues and drops rounds", () => {
    const r = enqueuePending("g1", { A: 4 });
    expect(readPending()).toEqual([r]);
    dropPending(r.createdAt);
    expect(readPending()).toEqual([]);
    expect(store.size).toBe(0);
  });

  it("survives corrupt storage", () => {
    store.set("lauakad.v1.pendingScores", "{nope");
    expect(readPending()).toEqual([]);
  });

  it("adds waiting rounds on top of a game without mutating it", () => {
    const g = makeGame("g1", ["A", "B"], [[1, 0]], ["2026-03-01T18:00:00Z"]);
    const out = withPending([g], [{ createdAt: "2026-03-02T18:00:00Z", gameId: "g1", scores: { A: 2 } }]);
    expect(out[0].players[0].scores).toEqual([1, 2]);
    expect(out[0].players[0].total).toBe(3);
    expect(out[0].players[1].scores).toEqual([0, 0]);
    expect(out[0].players[0].originalRoundIndices).toEqual([0, 1]);
    expect(g.players[0].scores).toEqual([1]);
  });

  it("leaves other games alone", () => {
    const g = makeGame("g2", ["A"], [[1]], ["2026-03-01T18:00:00Z"]);
    expect(withPending([g], [{ createdAt: "x", gameId: "g1", scores: {} }])[0]).toBe(g);
  });
});
