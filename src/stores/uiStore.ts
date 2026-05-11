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
  personCreateOpen: boolean;
  setPersonCreateOpen: (open: boolean) => void;
  /** When set, tree lists only people tagged with this lineage branch. */
  treeBranchFilterId: string | null;
  setTreeBranchFilterId: (id: string | null) => void;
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
          treeBranchFilterId: null,
        }),
      selectedPersonId: null,
      setSelectedPersonId: (selectedPersonId) => set({ selectedPersonId }),
      personCreateOpen: false,
      setPersonCreateOpen: (personCreateOpen) => set({ personCreateOpen }),
      treeBranchFilterId: null,
      setTreeBranchFilterId: (treeBranchFilterId) => set({ treeBranchFilterId }),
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
