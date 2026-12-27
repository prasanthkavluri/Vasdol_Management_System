import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Small UI-only store for choices that follow the user across pages (for example the selected child). */
interface UiState {
  activeChildByParent: Record<string, string>;
  setActiveChild: (parentId: string, childId: string) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      activeChildByParent: {},
      setActiveChild: (parentId, childId) => set((s) => ({ activeChildByParent: { ...s.activeChildByParent, [parentId]: childId } })),
    }),
    { name: 'edusphere-ui-v1' },
  ),
);
