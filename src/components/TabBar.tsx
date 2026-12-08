import { useLocation } from "react-router-dom";
import PageNav from "@/components/PageNav";
import TimerBar from "@/components/TimerBar";

const TabBar = () => {
  // the timer is full screen and has its own controls
  if (useLocation().pathname === "/timer") return null;

  return (
    <>
      <PageNav />
      {/* a running game stays one tap away, next to the navigation */}
      <TimerBar />
    </>
  );
};

export default TabBar;
