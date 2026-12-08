import { createContext, useContext, useState, type ReactNode } from "react";

export type StandingsView = "race" | "overall";
export type GameSort = "rounds" | "winner" | "date";

interface ViewSettings {
  view: StandingsView;
  setView: (view: StandingsView) => void;
  sortBy: GameSort;
  roundsDirection: "desc" | "asc";
  /** picking "most played" a second time turns it around */
  chooseSort: (sort: GameSort) => void;
  /** sets sorting directly, for the menu's live preview and its restore */
  setSort: (sort: GameSort, direction: "desc" | "asc") => void;
}

const Context = createContext<ViewSettings | null>(null);

/** How the pages are laid out; set from the setup sheet, read by the pages. */
export const ViewSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [view, setView] = useState<StandingsView>("overall");
  const [sortBy, setSortBy] = useState<GameSort>("rounds");
  const [roundsDirection, setRoundsDirection] = useState<"desc" | "asc">("desc");

  const chooseSort = (sort: GameSort) => {
    if (sort === "rounds") setRoundsDirection((prev) => (sortBy === "rounds" && prev === "desc" ? "asc" : "desc"));
    setSortBy(sort);
  };

  const setSort = (sort: GameSort, direction: "desc" | "asc") => {
    setSortBy(sort);
    setRoundsDirection(direction);
  };

  return <Context.Provider value={{ view, setView, sortBy, roundsDirection, chooseSort, setSort }}>{children}</Context.Provider>;
};

export const useViewSettings = () => {
  const settings = useContext(Context);
  if (!settings) throw new Error("useViewSettings needs a ViewSettingsProvider");
  return settings;
};
