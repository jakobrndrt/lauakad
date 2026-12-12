import { createContext, useContext, type ReactNode } from "react";
import type { Group } from "@/lib/group";

interface GroupContextType {
  group: Group;
  /** owners and editors may change data; viewers only look */
  canEdit: boolean;
  isOwner: boolean;
  /** same group, new details (renamed, new code) */
  setGroup: (group: Group) => void;
  /** another group: forgets the old one's data and loads the new one */
  switchTo: (group: Group) => void;
  isAnonymous: boolean;
  signOut: () => Promise<void>;
}

const GroupContext = createContext<GroupContextType | undefined>(undefined);

export const GroupProvider = ({ value, children }: { value: GroupContextType; children: ReactNode }) => (
  <GroupContext.Provider value={value}>{children}</GroupContext.Provider>
);

export const useGroup = () => {
  const context = useContext(GroupContext);
  if (!context) throw new Error("useGroup must be used within GroupProvider");
  return context;
};
