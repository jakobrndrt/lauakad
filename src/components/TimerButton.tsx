import { Timer } from "lucide-react";
import { useNavigate } from "react-router-dom";

const TimerButton = () => {
  const navigate = useNavigate();

  return (
    <button
      onClick={() => navigate("/timer")}
      className="flex items-center justify-center p-3 transition-all rounded-full hover:bg-accent group min-w-[48px] min-h-[48px] btn-press"
    >
      <Timer className="w-6 h-6 text-muted-foreground group-hover:text-accent-foreground" />
    </button>
  );
};

export default TimerButton;
