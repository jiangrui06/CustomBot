import { createContext, useContext } from "react";

export type GroupDeskTab = "files" | "handoffs" | "members" | "topic" | null;
interface Desk {
  tab: GroupDeskTab;
  setTab: (tab: GroupDeskTab) => void;
  available: boolean;
}

export const GroupDeskContext = createContext<Desk>({ tab: null, setTab: () => {}, available: false });
export function useGroupDesk() {
  return useContext(GroupDeskContext);
}
