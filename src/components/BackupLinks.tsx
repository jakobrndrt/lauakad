import { useGames } from "@/contexts/GamesContext";
import { buildCsv, buildJson, saveFile } from "@/lib/exportData";
import { toDayKey } from "@/lib/sessionDate";
import { Icon } from "@/lib/icons";

/** A quiet line at the end of the list: the whole history as a file, for keeping or for a spreadsheet. */
const BackupLinks = () => {
  const { games, sujefaResults, playDates } = useGames();
  const source = () => ({ games, sujefaResults, playDays: playDates.map(toDayKey) });
  const stamp = toDayKey(new Date());
  const link = "tap-nav rounded-full px-3 py-2 underline decoration-foreground/20 underline-offset-4";

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-1 pt-8 text-caption text-muted-foreground">
      <Icon name="Download" size={16} className="mr-1" />
      <span>Varukoopia:</span>
      <button type="button" className={link} onClick={() => void saveFile(`lauakad-${stamp}.csv`, buildCsv(source()), "text/csv")}>
        tabel (CSV)
      </button>
      <button type="button" className={link} onClick={() => void saveFile(`lauakad-${stamp}.json`, buildJson(source()), "application/json")}>
        kõik andmed (JSON)
      </button>
    </div>
  );
};

export default BackupLinks;
