import { useLocation } from "react-router-dom";
import BottomBar from "@/components/BottomBar";
import TimerBar from "@/components/TimerBar";

const TabBar = () => {
  // the timer is full screen and has its own controls
  if (useLocation().pathname === "/timer") return null;

  return (
    <>
      <BottomBar />
      {/* a running game stays one tap away, above the bar */}
      <TimerBar />
    </>
  );
};

export default TabBar;
