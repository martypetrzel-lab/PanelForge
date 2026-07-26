"use client";

import {
  AlignCenter,
  Box,
  Braces,
  CirclePlus,
  Component,
  Download,
  Eye,
  FileDown,
  FolderOpen,
  Grid3X3,
  Hexagon,
  Home,
  Lock,
  Magnet,
  Minus,
  MoreHorizontal,
  MousePointer2,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Scan,
  Shapes,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import type { DesignerMode } from "../../lib/model";
import type { EditorView } from "./types";

const modeLabels: Record<DesignerMode, string> = {
  frontPanel: "Čelní panel",
  internalPanel: "Vnitřní panel",
  componentMount: "Držáky",
  rackPanel: "Rack & DIN",
  template: "Šablona",
};

type EditorToolbarProps = {
  projectName: string;
  mode: DesignerMode;
  view: EditorView;
  gridVisible: boolean;
  snapping: boolean;
  dimensionsVisible: boolean;
  serviceZonesVisible: boolean;
  hasSelection: boolean;
  onProjectNameChange: (name: string) => void;
  onModeChange: (mode: DesignerMode) => void;
  onViewChange: (view: EditorView) => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onAddCutout: () => void;
  onAddComponent: () => void;
  onDelete: () => void;
  onToggleGrid: () => void;
  onToggleSnap: () => void;
  onToggleDimensions: () => void;
  onToggleServiceZones: () => void;
  onFit: () => void;
  onCenter: () => void;
  onResetZoom: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onExportManufacturing: () => void;
  onResetLayout: () => void;
};

function ToolButton({
  label,
  children,
  active,
  disabled,
  onClick,
}: {
  label: string;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      className={`tool-button ${active ? "active" : ""}`}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

export function EditorToolbar(props: EditorToolbarProps) {
  return (
    <header className="editor-toolbar" data-testid="editor-toolbar">
      <div className="toolbar-brand">
        <div className="brandmark"><Hexagon size={19} /></div>
        <div><strong>PanelForge</strong><small>Panel & Mount CAD</small></div>
      </div>
      <input
        className="project-name"
        value={props.projectName}
        aria-label="Název projektu"
        onChange={(event) => props.onProjectNameChange(event.target.value)}
      />
      <nav className="mode-tabs" aria-label="Režim editoru">
        {(Object.keys(modeLabels) as DesignerMode[]).map((mode) => (
          <button
            key={mode}
            className={mode === props.mode ? "active" : ""}
            onClick={() => props.onModeChange(mode)}
          >
            {modeLabels[mode]}
          </button>
        ))}
      </nav>
      <div className="toolbar-groups">
        <div className="toolbar-group" aria-label="Projekt">
          <ToolButton label="Nový" onClick={props.onNew}><Plus size={15} /></ToolButton>
          <ToolButton label="Otevřít" onClick={props.onOpen}><FolderOpen size={15} /></ToolButton>
          <ToolButton label="Uložit" onClick={props.onSave}><Save size={15} /></ToolButton>
          <ToolButton label="Zpět" disabled><Undo2 size={15} /></ToolButton>
          <ToolButton label="Znovu" disabled><Redo2 size={15} /></ToolButton>
        </div>
        <div className="toolbar-group toolbar-secondary" aria-label="Přidání">
          <ToolButton label="Otvor" onClick={props.onAddCutout}><CirclePlus size={15} /></ToolButton>
          <ToolButton label="Komponenta" onClick={props.onAddComponent}><Component size={15} /></ToolButton>
          <ToolButton label="Text" disabled><Type size={15} /></ToolButton>
          <ToolButton label="Symbol" disabled><Shapes size={15} /></ToolButton>
          <ToolButton label="Držák" disabled><Box size={15} /></ToolButton>
        </div>
        <div className="toolbar-group toolbar-secondary" aria-label="Úpravy">
          <ToolButton label="Zarovnat" disabled><AlignCenter size={15} /></ToolButton>
          <ToolButton label="Duplikovat" disabled><Braces size={15} /></ToolButton>
          <ToolButton label="Zamknout" disabled><Lock size={15} /></ToolButton>
          <ToolButton label="Smazat" disabled={!props.hasSelection} onClick={props.onDelete}><Trash2 size={15} /></ToolButton>
        </div>
        <div className="toolbar-group" aria-label="Zobrazení">
          <ToolButton label="Mřížka" active={props.gridVisible} onClick={props.onToggleGrid}><Grid3X3 size={15} /></ToolButton>
          <ToolButton label="Snapping" active={props.snapping} onClick={props.onToggleSnap}><Magnet size={15} /></ToolButton>
          <ToolButton label="Kóty" active={props.dimensionsVisible} onClick={props.onToggleDimensions}><Scan size={15} /></ToolButton>
          <ToolButton label="Servisní zóny" active={props.serviceZonesVisible} onClick={props.onToggleServiceZones}><Eye size={15} /></ToolButton>
          <div className="view-switch">
            <button className={props.view === "2d" ? "active" : ""} onClick={() => props.onViewChange("2d")}>2D</button>
            <button className={props.view === "3d" ? "active" : ""} onClick={() => props.onViewChange("3d")}>3D</button>
          </div>
          <ToolButton label="Přizpůsobit panel (F)" onClick={props.onFit}><Scan size={15} /></ToolButton>
        </div>
        <div className="toolbar-group toolbar-export" aria-label="Export">
          <ToolButton label="STL / 3MF" onClick={props.onExportManufacturing}><Download size={15} /></ToolButton>
          <ToolButton label="SVG" onClick={props.onExportSvg}><FileDown size={15} /></ToolButton>
          <ToolButton label="JSON" onClick={props.onExportJson}><Save size={15} /></ToolButton>
          <details className="toolbar-menu">
            <summary aria-label="Další možnosti"><MoreHorizontal size={16} /></summary>
            <div>
              <button onClick={props.onCenter}><Home size={14} /> Vycentrovat</button>
              <button onClick={props.onResetZoom}><MousePointer2 size={14} /> Výchozí zoom</button>
              <button onClick={props.onResetLayout}><RotateCcw size={14} /> Obnovit rozložení</button>
              <button disabled><Minus size={14} /> Konstrukční čára</button>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
