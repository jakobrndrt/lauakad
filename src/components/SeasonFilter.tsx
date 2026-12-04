import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGames } from "@/contexts/GamesContext";
import { cn } from "@/lib/utils";
import { useState } from "react";

const options = [
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
  { value: "all", label: "Kokku" },
];

const SeasonFilter = () => {
  const { selectedSeason, setSelectedSeason } = useGames();
  const [open, setOpen] = useState(false);

  const currentLabel = selectedSeason ? selectedSeason.toString() : "Kokku";
  const currentValue = selectedSeason ? selectedSeason.toString() : "all";

  const handleSelect = (value: string) => {
    setSelectedSeason(value === "all" ? null : parseInt(value));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="inline-flex items-center justify-center rounded-full bg-foreground/[0.07] h-10 px-4 flex-shrink-0 transition-transform active:scale-95 text-sm font-semibold">
          {currentLabel}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-40 p-1.5" align="end">
        <div className="flex flex-col gap-0.5">
          {options.map((opt) => (
            <button
              key={opt.value}
              onClick={() => handleSelect(opt.value)}
              className={cn(
                "px-4 py-3 text-base rounded-lg text-left transition-colors",
                currentValue === opt.value
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "hover:bg-accent"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default SeasonFilter;
