"use client";

import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { Crosshair, Minus, Plus, Scan } from "lucide-react";
import * as THREE from "three";
import {
  centerPanelInWorkspace,
  fitPanelToWorkspace,
  getWorkspaceBounds,
  screenToWorld,
  worldToScreen,
  zoomTowardPoint,
  type Point,
  type ViewportState,
  type WorkspaceBounds,
} from "../../lib/editor-layout";
import { createMesh } from "../../lib/geometry";
import type { PanelElement, PanelProject } from "../../lib/model";
import type { ProjectSetter } from "./types";

export type WorkspaceHandle = {
  fit: () => void;
  center: () => void;
  resetZoom: () => void;
};

type WorkspaceProps = {
  project: PanelProject;
  setProject: ProjectSetter;
  selectedIds: string[];
  setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>;
  gridVisible: boolean;
  dimensionsVisible: boolean;
  serviceZonesVisible: boolean;
  onPointerWorldChange: (point: Point) => void;
  onViewportChange: (viewport: ViewportState) => void;
};

function elementRadius(element: PanelElement) {
  return {
    x: element.diameter ? element.diameter / 2 : (element.width ?? 0) / 2,
    y: element.diameter ? element.diameter / 2 : (element.height ?? 0) / 2,
  };
}

function isCollision(element: PanelElement, project: PanelProject) {
  const radius = elementRadius(element);
  const outside = (
    element.x - radius.x < 0 ||
    element.y - radius.y < 0 ||
    element.x + radius.x > project.panel.width ||
    element.y + radius.y > project.panel.height
  );
  if (outside) return true;
  if (project.projectType !== "internalPanel" || !element.componentDefinitionId) return false;
  return project.elements.some((other) => {
    if (other.id === element.id || !other.componentDefinitionId) return false;
    const otherRadius = elementRadius(other);
    return Math.abs(element.x - other.x) < radius.x + otherRadius.x
      && Math.abs(element.y - other.y) < radius.y + otherRadius.y;
  });
}

export const ElementRenderer = memo(function ElementRenderer({
  element,
  selected,
  collision,
  onPointerDown,
  onClick,
}: {
  element: PanelElement;
  selected: boolean;
  collision: boolean;
  onPointerDown: (event: React.PointerEvent<SVGElement>) => void;
  onClick: (event: React.MouseEvent<SVGElement>) => void;
}) {
  if (element.hidden) return null;
  const className = [
    "workspace-element",
    selected ? "is-selected" : "",
    collision ? "is-collision" : "",
    element.locked ? "is-locked" : "",
  ].filter(Boolean).join(" ");
  if (element.shape === "circle") {
    return (
      <circle
        className={className}
        cx={element.x}
        cy={element.y}
        r={(element.diameter ?? 10) / 2}
        onPointerDown={onPointerDown}
        onClick={onClick}
        role="button"
        aria-label={`Prvek ${element.name}`}
      />
    );
  }
  return (
    <rect
      className={className}
      x={element.x - (element.width ?? 10) / 2}
      y={element.y - (element.height ?? 10) / 2}
      width={element.width ?? 10}
      height={element.height ?? 10}
      rx={element.shape === "roundedRectangle" ? 2 : 0}
      transform={`rotate(${element.rotation} ${element.x} ${element.y})`}
      onPointerDown={onPointerDown}
      onClick={onClick}
      role="button"
      aria-label={`Prvek ${element.name}`}
    />
  );
});

export function PanelRenderer({
  project,
  serviceZonesVisible,
}: {
  project: PanelProject;
  serviceZonesVisible: boolean;
}) {
  return (
    <g className="panel-renderer">
      <rect
        className="panel-body"
        width={project.panel.width}
        height={project.panel.height}
        rx={project.panel.cornerRadius}
      />
      <rect
        className="safe-margin"
        x={project.editor.safeMargin}
        y={project.editor.safeMargin}
        width={Math.max(0, project.panel.width - project.editor.safeMargin * 2)}
        height={Math.max(0, project.panel.height - project.editor.safeMargin * 2)}
        rx={Math.max(0, project.panel.cornerRadius - 1)}
      />
      {serviceZonesVisible &&
        project.serviceZones
          .filter((zone) => !zone.hidden)
          .map((zone) => (
            <rect
              key={zone.id}
              className="service-zone"
              x={zone.x - zone.width / 2}
              y={zone.y - zone.height / 2}
              width={zone.width}
              height={zone.height}
            />
          ))}
      {project.mounts.map((mount) => (
        <rect
          key={mount.id}
          className="mount-shape"
          x={mount.x - mount.width / 2}
          y={mount.y - mount.height / 2}
          width={mount.width}
          height={mount.height}
        />
      ))}
    </g>
  );
}

export function GuideOverlay({
  active,
  panel,
}: {
  active: PanelElement | undefined;
  panel: PanelProject["panel"];
}) {
  if (!active) return null;
  return (
    <g className="guide-overlay">
      <line x1={active.x} y1={0} x2={active.x} y2={panel.height} />
      <line x1={0} y1={active.y} x2={panel.width} y2={active.y} />
    </g>
  );
}

export function DimensionOverlay({
  project,
  active,
  zoom,
}: {
  project: PanelProject;
  active?: PanelElement;
  zoom: number;
}) {
  const fontSize = 12 / zoom;
  const offset = 22 / zoom;
  const radius = active ? elementRadius(active) : null;
  return (
    <g
      className="dimension-overlay"
      style={{ "--dimension-font-size": `${fontSize}px` } as React.CSSProperties}
    >
      <text x={project.panel.width / 2} y={-offset / 2}>{project.panel.width} mm</text>
      <text
        transform={`translate(${-offset / 2} ${project.panel.height / 2}) rotate(-90)`}
      >
        {project.panel.height} mm
      </text>
      <text x={project.panel.width / 2} y={project.panel.height + offset}>
        tloušťka {project.panel.thickness} mm · bezpečný okraj {project.editor.safeMargin} mm
      </text>
      {active && radius && (
        <>
          <line x1={0} y1={active.y} x2={active.x - radius.x} y2={active.y} />
          <line x1={active.x} y1={0} x2={active.x} y2={active.y - radius.y} />
          <text x={(active.x - radius.x) / 2} y={active.y - 4 / zoom}>
            {(active.x - radius.x).toFixed(1)}
          </text>
          <text x={active.x + 4 / zoom} y={(active.y - radius.y) / 2}>
            {(active.y - radius.y).toFixed(1)}
          </text>
        </>
      )}
    </g>
  );
}

export function WorkspaceGrid({
  viewport,
  gridSize,
  visible,
}: {
  viewport: ViewportState;
  gridSize: number;
  visible: boolean;
}) {
  if (!visible) return null;
  const minor = Math.max(6, gridSize * viewport.zoom);
  const major = Math.max(minor * 5, 10 * viewport.zoom);
  return (
    <>
      <div
        className="workspace-grid workspace-grid-minor"
        style={{
          backgroundSize: `${minor}px ${minor}px`,
          backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
        }}
      />
      <div
        className="workspace-grid workspace-grid-major"
        style={{
          backgroundSize: `${major}px ${major}px`,
          backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
        }}
      />
    </>
  );
}

export function ViewportControls({
  zoom,
  onZoom,
  onFit,
  onCenter,
}: {
  zoom: number;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onCenter: () => void;
}) {
  return (
    <div className="viewport-controls">
      <button onClick={() => onZoom(0.85)} aria-label="Oddálit"><Minus size={14} /></button>
      <span>{Math.round(zoom * 100)} %</span>
      <button onClick={() => onZoom(1.15)} aria-label="Přiblížit"><Plus size={14} /></button>
      <button onClick={onFit} aria-label="Přizpůsobit panel"><Scan size={14} /></button>
      <button onClick={onCenter} aria-label="Vycentrovat panel"><Crosshair size={14} /></button>
    </div>
  );
}

export const WorkspaceCanvas = forwardRef<WorkspaceHandle, WorkspaceProps>(
  function WorkspaceCanvas(
    {
      project,
      setProject,
      selectedIds,
      setSelectedIds,
      gridVisible,
      dimensionsVisible,
      serviceZonesVisible,
      onPointerWorldChange,
      onViewportChange,
    },
    ref,
  ) {
    const workspaceRef = useRef<HTMLDivElement>(null);
    const [bounds, setBounds] = useState<WorkspaceBounds>({ width: 0, height: 0 });
    const [viewport, setViewport] = useState<ViewportState>({ panX: 0, panY: 0, zoom: 1 });
    const [spacePressed, setSpacePressed] = useState(false);
    const [selectionRect, setSelectionRect] = useState<{ start: Point; end: Point } | null>(null);
    const dragRef = useRef<{ ids: string[]; origin: Point; positions: Map<string, Point> } | null>(null);
    const panRef = useRef<{ start: Point; viewport: ViewportState } | null>(null);
    const frameRef = useRef(0);
    const active = project.elements.find((element) => element.id === selectedIds.at(-1));
    const rearView = project.projectType === "internalPanel" && project.modeSettings.internal.camera === "rear";
    const displayToData = (point: Point): Point => rearView ? { x: project.panel.width - point.x, y: point.y } : point;
    const dataToDisplay = (point: Point): Point => rearView ? { x: project.panel.width - point.x, y: point.y } : point;

    const updateViewport = useCallback((next: ViewportState) => {
      setViewport(next);
      onViewportChange(next);
    }, [onViewportChange]);

    const fit = useCallback(() => {
      if (!bounds.width || !bounds.height) return;
      const padding = bounds.width < 900 ? 60 : 84;
      updateViewport(fitPanelToWorkspace(bounds, project.panel, padding));
    }, [bounds, project.panel, updateViewport]);

    const center = useCallback(() => {
      if (!bounds.width || !bounds.height) return;
      updateViewport(centerPanelInWorkspace(bounds, project.panel, viewport.zoom));
    }, [bounds, project.panel, updateViewport, viewport.zoom]);

    const resetZoom = useCallback(() => {
      if (!bounds.width || !bounds.height) return;
      updateViewport(centerPanelInWorkspace(bounds, project.panel, 1));
    }, [bounds, project.panel, updateViewport]);

    useImperativeHandle(ref, () => ({ fit, center, resetZoom }), [fit, center, resetZoom]);

    useEffect(() => {
      const element = workspaceRef.current;
      if (!element) return;
      let frame = 0;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => setBounds(getWorkspaceBounds(element)));
      });
      observer.observe(element);
      setBounds(getWorkspaceBounds(element));
      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
      };
    }, []);

    useEffect(() => {
      const frame = requestAnimationFrame(fit);
      return () => cancelAnimationFrame(frame);
    }, [fit]);

    useEffect(() => {
      const keyDown = (event: KeyboardEvent) => {
        if ((event.target as HTMLElement).matches("input,select,textarea")) return;
        if (event.code === "Space") {
          event.preventDefault();
          setSpacePressed(true);
        }
        if (event.key.toLowerCase() === "f") fit();
        if (event.key === "Home") center();
        if (event.ctrlKey && event.key === "0") {
          event.preventDefault();
          resetZoom();
        }
      };
      const keyUp = (event: KeyboardEvent) => {
        if (event.code === "Space") setSpacePressed(false);
      };
      addEventListener("keydown", keyDown);
      addEventListener("keyup", keyUp);
      return () => {
        removeEventListener("keydown", keyDown);
        removeEventListener("keyup", keyUp);
      };
    }, [center, fit, resetZoom]);

    const localPoint = (event: React.PointerEvent | React.WheelEvent): Point => {
      const rect = workspaceRef.current!.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const pointerDownBackground = (event: React.PointerEvent<SVGSVGElement>) => {
      const local = localPoint(event);
      if (event.button === 1 || (spacePressed && event.button === 0)) {
        event.preventDefault();
        panRef.current = { start: local, viewport };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      if (event.button !== 0) return;
      setSelectionRect({ start: local, end: local });
      event.currentTarget.setPointerCapture(event.pointerId);
    };

    const pointerDownElement = (element: PanelElement) =>
      (event: React.PointerEvent<SVGElement>) => {
        event.stopPropagation();
        const additive = event.ctrlKey || event.shiftKey;
        const nextIds = additive
          ? selectedIds.includes(element.id)
            ? selectedIds.filter((id) => id !== element.id)
            : [...selectedIds, element.id]
          : selectedIds.includes(element.id)
            ? selectedIds
            : [element.id];
        setSelectedIds(nextIds);
        if (element.locked) return;
        const world = displayToData(screenToWorld(localPoint(event), viewport));
        dragRef.current = {
          ids: nextIds,
          origin: world,
          positions: new Map(
            project.elements
              .filter((item) => nextIds.includes(item.id))
              .map((item) => [item.id, { x: item.x, y: item.y }]),
          ),
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      };

    const pointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
      const local = localPoint(event);
      const world = displayToData(screenToWorld(local, viewport));
      onPointerWorldChange(world);
      if (panRef.current) {
        updateViewport({
          ...panRef.current.viewport,
          panX: panRef.current.viewport.panX + local.x - panRef.current.start.x,
          panY: panRef.current.viewport.panY + local.y - panRef.current.start.y,
        });
        return;
      }
      if (selectionRect) {
        setSelectionRect((current) => current ? { ...current, end: local } : null);
        return;
      }
      if (!dragRef.current) return;
      const drag = dragRef.current;
      cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(() => {
        const grid = event.altKey || !project.editor.snap ? 0 : project.editor.gridSize;
        const snap = (value: number) => grid ? Math.round(value / grid) * grid : value;
        const dx = world.x - drag.origin.x;
        const dy = world.y - drag.origin.y;
        setProject((current) => ({
          ...current,
          updatedAt: new Date().toISOString(),
          elements: current.elements.map((element) => {
            const start = drag.positions.get(element.id);
            if (!start) return element;
            return { ...element, x: snap(start.x + dx), y: snap(start.y + dy) };
          }),
        }));
      });
    };

    const pointerUp = () => {
      cancelAnimationFrame(frameRef.current);
      panRef.current = null;
      dragRef.current = null;
      if (selectionRect) {
        const left = Math.min(selectionRect.start.x, selectionRect.end.x);
        const right = Math.max(selectionRect.start.x, selectionRect.end.x);
        const top = Math.min(selectionRect.start.y, selectionRect.end.y);
        const bottom = Math.max(selectionRect.start.y, selectionRect.end.y);
        if (right - left < 4 && bottom - top < 4) {
          setSelectedIds([]);
        } else {
          setSelectedIds(
            project.elements
              .filter((element) => {
                const screen = worldToScreen(dataToDisplay(element), viewport);
                return screen.x >= left && screen.x <= right && screen.y >= top && screen.y <= bottom;
              })
              .map((element) => element.id),
          );
        }
      }
      setSelectionRect(null);
    };

    const wheel = (event: React.WheelEvent) => {
      event.preventDefault();
      const point = localPoint(event);
      updateViewport(zoomTowardPoint(viewport, point, viewport.zoom * Math.exp(-event.deltaY * 0.0015)));
    };

    const zoomBy = (factor: number) => {
      updateViewport(
        zoomTowardPoint(
          viewport,
          { x: bounds.width / 2, y: bounds.height / 2 },
          viewport.zoom * factor,
        ),
      );
    };

    return (
      <div
        className={`editor-workspace ${spacePressed ? "is-panning-ready" : ""}`}
        ref={workspaceRef}
        data-testid="editor-workspace"
      >
        <WorkspaceGrid viewport={viewport} gridSize={project.editor.gridSize} visible={gridVisible} />
        <svg
          className="workspace-canvas"
          width="100%"
          height="100%"
          onPointerDown={pointerDownBackground}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          onWheel={wheel}
          aria-label="2D pracovní plocha panelu"
        >
          <g transform={`translate(${viewport.panX} ${viewport.panY}) scale(${viewport.zoom})`}>
            <g transform={rearView ? `translate(${project.panel.width} 0) scale(-1 1)` : undefined}>
              <PanelRenderer project={project} serviceZonesVisible={serviceZonesVisible} />
              <g className="element-layer">
                {project.elements.map((element) => (
                  <ElementRenderer
                    key={element.id}
                    element={element}
                    selected={selectedIds.includes(element.id)}
                    collision={isCollision(element, project)}
                    onPointerDown={pointerDownElement(element)}
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedIds([element.id]);
                    }}
                  />
                ))}
              </g>
              {active && <GuideOverlay active={active} panel={project.panel} />}
              {dimensionsVisible && (
                <DimensionOverlay project={project} active={active} zoom={viewport.zoom} />
              )}
            </g>
          </g>
          {selectionRect && (
            <rect
              className="selection-marquee"
              x={Math.min(selectionRect.start.x, selectionRect.end.x)}
              y={Math.min(selectionRect.start.y, selectionRect.end.y)}
              width={Math.abs(selectionRect.end.x - selectionRect.start.x)}
              height={Math.abs(selectionRect.end.y - selectionRect.start.y)}
            />
          )}
        </svg>
        <div className="workspace-hint">Kolečko: zoom · prostřední tlačítko / Space: posun · F: přizpůsobit</div>
        <ViewportControls zoom={viewport.zoom} onZoom={zoomBy} onFit={fit} onCenter={center} />
      </div>
    );
  },
);

export function SideTechnicalView({ project }: { project: PanelProject }) {
  const maxHeight = Math.max(project.panel.thickness, ...project.mounts.map((mount) => project.panel.thickness + mount.z + mount.mountHeight + mount.baseThickness));
  return (
    <div className="editor-workspace side-view" data-testid="editor-workspace">
      <div className="view-badge">Boční technický pohled · +Z od zadní montážní strany</div>
      <svg viewBox={`-10 -10 ${project.panel.width + 20} ${maxHeight + 35}`} aria-label="Boční pohled vnitřního panelu">
        <rect x="0" y="0" width={project.panel.width} height={project.panel.thickness} className="side-panel" />
        {project.mounts.map((mount) => (
          <g key={mount.id}>
            <rect x={mount.x - mount.width / 2} y={project.panel.thickness + mount.z} width={mount.width} height={mount.mountHeight} className="side-mount" />
            <text x={mount.x} y={project.panel.thickness + mount.z + mount.mountHeight + 5}>{mount.name}</text>
          </g>
        ))}
        <text x="0" y="-3">0 mm</text>
        <text x={project.panel.width} y="-3" textAnchor="end">{project.panel.width} mm</text>
      </svg>
    </div>
  );
}

export function Preview3D({ project }: { project: PanelProject }) {
  const frontFast = project.projectType === "frontPanel" && !project.mounts.length;
  const [exact, setExact] = useState<null | { name: string; vertices: number[][]; triangles: number[][] }[]>(null);
  const [previewState, setPreviewState] = useState<"loading" | "exact" | "fallback" | "error">(
    project.projectType === "frontPanel" ? "fallback" : "loading",
  );
  const [previewError, setPreviewError] = useState("");
  useEffect(() => {
    if (frontFast) return;
    const controller = new AbortController();
    let requestTimedOut = false;
    const requestTimer = setTimeout(() => {
      requestTimedOut = true;
      controller.abort();
    }, 10_000);
    const loadingTimer = setTimeout(() => {
      setPreviewState("loading");
      setPreviewError("");
    }, 0);
    const base = process.env.NEXT_PUBLIC_PANELFORGE_API ?? "http://localhost:8000";
    fetch(`${base}/api/generate/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project }),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? `CAD backend vrátil ${response.status}.`);
        return response.json();
      })
      .then((data) => {
        clearTimeout(requestTimer);
        setExact(data.objects);
        setPreviewState("exact");
      })
      .catch((error) => {
        clearTimeout(requestTimer);
        if (error.name === "AbortError" && !requestTimedOut) return;
        setExact(null);
        setPreviewError(
          requestTimedOut
            ? "CAD backend neodpověděl do 10 sekund."
            : error instanceof Error
              ? error.message
              : "Přesný CAD náhled selhal.",
        );
        setPreviewState("error");
      });
    return () => {
      clearTimeout(loadingTimer);
      clearTimeout(requestTimer);
      controller.abort();
    };
  }, [frontFast, project]);
  const geometries = useMemo(() => {
    const source = (!frontFast && exact) ? exact : [{ name: "Panel", ...createMesh(project) }];
    return source.map((mesh) => {
      const next = new THREE.BufferGeometry();
      next.setAttribute("position", new THREE.Float32BufferAttribute(mesh.vertices.flat(), 3));
      next.setIndex(mesh.triangles.flat());
      next.computeVertexNormals();
      next.computeBoundingBox();
      next.computeBoundingSphere();
      return { name: mesh.name, geometry: next };
    });
  }, [exact, frontFast, project]);
  const displayState = frontFast ? "fallback" : previewState;
  return (
    <div className="editor-workspace preview-3d" data-testid="editor-workspace">
      <div className={`view-badge ${displayState}`}>
        {displayState === "loading" && "Generuji přesný náhled…"}
        {displayState === "exact" && `Přesný CAD náhled · ${geometries.length} solidů`}
        {displayState === "fallback" && "3D · rychlý náhled čelního panelu"}
        {displayState === "error" && `Geometrie obsahuje chybu: ${previewError}`}
      </div>
      <Canvas>
        <PerspectiveCamera makeDefault position={[0, -220, 190]} fov={42} />
        <ambientLight intensity={1.2} />
        <directionalLight position={[100, -100, 180]} intensity={2.4} />
        <group rotation={[Math.PI / 2, 0, 0]}>
          {geometries.map(({ name, geometry }, index) => (
            <mesh key={`${name}-${index}`} geometry={geometry}>
              <meshStandardMaterial
                color={index ? "#5bd3ad" : project.panel.previewColor}
                roughness={0.55}
                metalness={project.panel.material === "Hliník" ? 0.65 : 0.08}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
        </group>
        <gridHelper args={[600, 30, "#31534b", "#1c2b28"]} />
        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}

export const Workspace = WorkspaceCanvas;
