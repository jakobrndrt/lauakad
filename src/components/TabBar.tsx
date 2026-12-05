import { useLocation } from "react-router-dom";
import NavButton from "@/components/NavButton";
import SetupButton from "@/components/SetupButton";
import TimerBar from "@/components/TimerBar";

const TabBar = () => {
  // the timer is full screen and has its own controls
  if (useLocation().pathname === "/timer") return null;

  return (
    <>
      <SetupButton />
      <NavButton />
      {/* a running game stays one tap away, next to the navigation */}
      <TimerBar />
    </>
  );
};

export default TabBar;
