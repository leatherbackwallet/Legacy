import { create } from "zustand";
import { persist } from "zustand/middleware";

type ThemeMode = "dark" | "light";

type UiState = {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  /** Active workspace when the user belongs to more than one `families` row. */
  activeFamilyId: string | null;
  setActiveFamilyId: (id: string | null) => void;
  selectedPersonId: string | null;
  setSelectedPersonId: (id: string | null) => void;
  /** When true, full edit sheet is open for `selectedPersonId`. Single-click on tree shows preview only. */
  personEditSheetOpen: boolean;
  setPersonEditSheetOpen: (open: boolean) => void;
  personCreateOpen: boolean;
  setPersonCreateOpen: (open: boolean) => void;
  /** When set, tree lists only people tagged with this lineage branch. */
  treeBranchFilterId: string | null;
  setTreeBranchFilterId: (id: string | null) => void;
  /** `focus` = relatives around selected person; `workspace` = everyone in this workspace with all links. */
  treeLayoutMode: "focus" | "workspace";
  setTreeLayoutMode: (mode: "focus" | "workspace") => void;
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: "dark",
      setTheme: (theme) => {
        set({ theme });
        document.documentElement.classList.toggle("light", theme === "light");
      },
      activeFamilyId: null,
      setActiveFamilyId: (activeFamilyId) =>
        set({
          activeFamilyId,
          selectedPersonId: null,
          personEditSheetOpen: false,
          treeBranchFilterId: null,
        }),
      selectedPersonId: null,
      setSelectedPersonId: (selectedPersonId) =>
        set((state) => ({
          selectedPersonId,
          personEditSheetOpen: selectedPersonId ? state.personEditSheetOpen : false,
        })),
      personEditSheetOpen: false,
      setPersonEditSheetOpen: (personEditSheetOpen) => set({ personEditSheetOpen }),
      personCreateOpen: false,
      setPersonCreateOpen: (personCreateOpen) => set({ personCreateOpen }),
      treeBranchFilterId: null,
      setTreeBranchFilterId: (treeBranchFilterId) => set({ treeBranchFilterId }),
      treeLayoutMode: "focus",
      setTreeLayoutMode: (treeLayoutMode) => set({ treeLayoutMode }),
    }),
    {
      name: "family-tree-ui",
      partialize: (s) => ({ theme: s.theme }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme === "light") {
          document.documentElement.classList.add("light");
        } else {
          document.documentElement.classList.remove("light");
        }
      },
    },
  ),
);
