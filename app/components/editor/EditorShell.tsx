"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { definitions } from "../../lib/model";
import type { Point, ViewportState } from "../../lib/editor-layout";
import { COLLAPSED_SIDEBAR_WIDTH } from "../../lib/editor-layout";
import { useEditorLayoutStore } from "../../stores/editor-layout-store";
import { ComponentLibrary } from "./ComponentLibrary";
import { EditorToolbar } from "./EditorToolbar";
import { PropertiesPanel } from "./PropertiesPanel";
import { ResizableSidebar } from "./ResizableSidebar";
import { StatusBar } from "./StatusBar";
import { Preview3D, SideTechnicalView, WorkspaceCanvas, type WorkspaceHandle } from "./Workspace";
import type { EditorShellProps } from "./types";
import { validateProject } from "../../lib/validation";

export function EditorShell(props: EditorShellProps) {
  const { setProject } = props;
  const workspaceRef = useRef<WorkspaceHandle>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [shellWidth, setShellWidth] = useState(1600);
  const [gridVisible, setGridVisible] = useState(true);
  const [dimensionsVisible, setDimensionsVisible] = useState(true);
  const [serviceZonesVisible, setServiceZonesVisible] = useState(true);
  const [pointer, setPointer] = useState<Point>({ x: 0, y: 0 });
  const [viewport, setViewport] = useState<ViewportState>({ panX: 0, panY: 0, zoom: 1 });

  const {
    leftSidebarWidth,
    rightSidebarWidth,
    leftSidebarCollapsed,
    rightSidebarCollapsed,
    setLeftSidebarWidth,
    setRightSidebarWidth,
    toggleLeftSidebar,
    toggleRightSidebar,
    resetLayout,
  } = useEditorLayoutStore();

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const observer = new ResizeObserver(([entry]) => setShellWidth(entry.contentRect.width));
    observer.observe(shell);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (shellWidth < 900) {
      if (!leftSidebarCollapsed) toggleLeftSidebar();
      if (!rightSidebarCollapsed) toggleRightSidebar();
    }
  }, [
    leftSidebarCollapsed,
    rightSidebarCollapsed,
    shellWidth,
    toggleLeftSidebar,
    toggleRightSidebar,
  ]);

  const setSnap = useCallback(() => {
    setProject((project) => ({
      ...project,
      editor: { ...project.editor, snap: !project.editor.snap },
    }));
  }, [setProject]);

  const addDefaultCutout = () => {
    const definition =
      definitions.find((item) => item.id === "m4-clearance") ??
      definitions.find((item) => item.cutout);
    if (definition) props.addComponent(definition);
  };

  const openLibrary = () => {
    if (leftSidebarCollapsed) toggleLeftSidebar();
  };

  const leftColumn = leftSidebarCollapsed ? COLLAPSED_SIDEBAR_WIDTH : leftSidebarWidth;
  const effectiveRightCollapsed = rightSidebarCollapsed;
  const rightColumn = effectiveRightCollapsed ? COLLAPSED_SIDEBAR_WIDTH : rightSidebarWidth;
  const style = {
    "--left-sidebar-width": `${leftColumn}px`,
    "--right-sidebar-width": `${rightColumn}px`,
  } as CSSProperties;
  const issues = validateProject(props.project);

  return (
    <main className="editor-shell" ref={shellRef} style={style} data-testid="editor-shell">
      <EditorToolbar
        projectName={props.project.name}
        mode={props.project.projectType}
        view={props.view}
        gridVisible={gridVisible}
        snapping={props.project.editor.snap}
        dimensionsVisible={dimensionsVisible}
        serviceZonesVisible={serviceZonesVisible}
        hasSelection={props.selectedIds.length > 0}
        onProjectNameChange={(name) => props.setProject((project) => ({ ...project, name }))}
        onModeChange={props.onModeChange}
        onViewChange={props.setView}
        onNew={props.onNew}
        onOpen={props.onOpen}
        onSave={props.onSave}
        onAddCutout={addDefaultCutout}
        onAddComponent={openLibrary}
        onDelete={props.onDelete}
        onToggleGrid={() => setGridVisible((visible) => !visible)}
        onToggleSnap={setSnap}
        onToggleDimensions={() => setDimensionsVisible((visible) => !visible)}
        onToggleServiceZones={() => setServiceZonesVisible((visible) => !visible)}
        onFit={() => workspaceRef.current?.fit()}
        onCenter={() => workspaceRef.current?.center()}
        onResetZoom={() => workspaceRef.current?.resetZoom()}
        onExportSvg={props.onExportSvg}
        onExportJson={props.onExportJson}
        onExportManufacturing={props.onExportManufacturing}
        onResetLayout={resetLayout}
      />
      {issues.length > 0 && (
        <div className="validation-toast" role="alert">
          <strong>Geometrie obsahuje {issues.length} {issues.length === 1 ? "chybu" : "chyb"}</strong>
          <span>{issues[0].message}</span>
        </div>
      )}
      <ResizableSidebar
        side="left"
        width={leftSidebarWidth}
        collapsed={leftSidebarCollapsed}
        onWidthChange={setLeftSidebarWidth}
        onToggle={toggleLeftSidebar}
        label="Knihovna"
      >
        <ComponentLibrary
          mode={props.project.projectType}
          custom={props.project.customComponents}
          onAdd={props.addComponent}
          onOpenCustom={props.openCustomComponent}
        />
      </ResizableSidebar>
      {props.view === "2d" && props.project.projectType === "internalPanel" && props.project.modeSettings.internal.camera === "side" ? (
        <SideTechnicalView project={props.project} />
      ) : props.view === "2d" ? (
        <WorkspaceCanvas
          ref={workspaceRef}
          project={props.project}
          setProject={props.setProject}
          selectedIds={props.selectedIds}
          setSelectedIds={props.setSelectedIds}
          gridVisible={gridVisible}
          dimensionsVisible={dimensionsVisible}
          serviceZonesVisible={serviceZonesVisible}
          onPointerWorldChange={setPointer}
          onViewportChange={setViewport}
        />
      ) : (
        <Preview3D project={props.project} />
      )}
      <ResizableSidebar
        side="right"
        width={rightSidebarWidth}
        collapsed={effectiveRightCollapsed}
        onWidthChange={setRightSidebarWidth}
        onToggle={toggleRightSidebar}
        label="Vlastnosti"
      >
        <PropertiesPanel
          project={props.project}
          setProject={props.setProject}
          selectedId={props.selectedIds.at(-1) ?? null}
          onCreateMount={props.createMount}
          onReplaceProject={props.onReplaceProject}
        />
      </ResizableSidebar>
      <StatusBar
        project={props.project}
        pointer={pointer}
        viewport={viewport}
        issueCount={issues.length}
      />
    </main>
  );
}
