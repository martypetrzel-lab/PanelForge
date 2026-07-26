import type { Dispatch, SetStateAction } from "react";
import type { ComponentMountType } from "../../lib/component-library";
import type {
  DesignerMode,
  LibraryDefinition,
  PanelProject,
} from "../../lib/model";

export type ProjectSetter = Dispatch<SetStateAction<PanelProject>>;

export type EditorView = "2d" | "3d";

export type EditorShellProps = {
  project: PanelProject;
  setProject: ProjectSetter;
  selectedIds: string[];
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  view: EditorView;
  setView: Dispatch<SetStateAction<EditorView>>;
  addComponent: (definition: LibraryDefinition) => void;
  openCustomComponent: () => void;
  createMount: (type: ComponentMountType) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onExportManufacturing: () => void;
  onDelete: () => void;
  onModeChange: (mode: DesignerMode) => void;
  onReplaceProject: (project: PanelProject) => void;
};
