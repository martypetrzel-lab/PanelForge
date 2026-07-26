"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { clampSidebarWidth } from "../lib/editor-layout";

type EditorLayoutStore = {
  leftSidebarWidth: number;
  rightSidebarWidth: number;
  leftSidebarCollapsed: boolean;
  rightSidebarCollapsed: boolean;
  setLeftSidebarWidth: (width: number) => void;
  setRightSidebarWidth: (width: number) => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  resetLayout: () => void;
};

const defaults = {
  leftSidebarWidth: 280,
  rightSidebarWidth: 320,
  leftSidebarCollapsed: false,
  rightSidebarCollapsed: false,
};

export const useEditorLayoutStore = create<EditorLayoutStore>()(
  persist(
    (set) => ({
      ...defaults,
      setLeftSidebarWidth: (width) =>
        set({ leftSidebarWidth: clampSidebarWidth(width, "left") }),
      setRightSidebarWidth: (width) =>
        set({ rightSidebarWidth: clampSidebarWidth(width, "right") }),
      toggleLeftSidebar: () =>
        set((state) => ({
          leftSidebarCollapsed: !state.leftSidebarCollapsed,
        })),
      toggleRightSidebar: () =>
        set((state) => ({
          rightSidebarCollapsed: !state.rightSidebarCollapsed,
        })),
      resetLayout: () => set(defaults),
    }),
    {
      name: "panelforge-editor-layout",
      version: 1,
    },
  ),
);
