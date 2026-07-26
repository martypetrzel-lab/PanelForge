import type { DesignerMode, PanelProject } from "../../lib/model";
import type { Point, ViewportState } from "../../lib/editor-layout";

const modeLabels: Record<DesignerMode, string> = {
  frontPanel: "Čelní panel",
  internalPanel: "Vnitřní panel",
  componentMount: "Držáky",
  rackPanel: "Rack & DIN",
  template: "Šablona",
};

export function StatusBar({
  project,
  pointer,
  viewport,
  issueCount,
}: {
  project: PanelProject;
  pointer: Point;
  viewport: ViewportState;
  issueCount: number;
}) {
  return (
    <footer className="editor-statusbar" data-testid="editor-statusbar">
      <span>X: <b>{pointer.x.toFixed(1)} mm</b></span>
      <span>Y: <b>{pointer.y.toFixed(1)} mm</b></span>
      <span>Zoom: <b>{Math.round(viewport.zoom * 100)} %</b></span>
      <span>Grid: <b>{project.editor.gridSize} mm</b></span>
      <span>Snap: <b>{project.editor.snap ? "zapnutý" : "vypnutý"}</b></span>
      <span>Prvky: <b>{project.elements.length}</b></span>
      <span className={issueCount ? "status-error" : ""}>Validace: <b>{issueCount}</b></span>
      <span>Režim: <b>{modeLabels[project.projectType]}</b></span>
      <span className="status-panel-size">{project.panel.width} × {project.panel.height} × {project.panel.thickness} mm</span>
    </footer>
  );
}
