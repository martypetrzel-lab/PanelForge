export type WorkspaceBounds = {
  width: number;
  height: number;
};

export type ViewportState = {
  panX: number;
  panY: number;
  zoom: number;
};

export type Point = {
  x: number;
  y: number;
};

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 10;
export const LEFT_SIDEBAR_MIN = 240;
export const LEFT_SIDEBAR_MAX = 380;
export const RIGHT_SIDEBAR_MIN = 280;
export const RIGHT_SIDEBAR_MAX = 460;
export const COLLAPSED_SIDEBAR_WIDTH = 52;

export function getWorkspaceBounds(element: HTMLElement | null): WorkspaceBounds {
  if (!element) return { width: 0, height: 0 };
  const rect = element.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

export function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function clampSidebarWidth(
  width: number,
  side: "left" | "right",
) {
  return side === "left"
    ? clamp(width, LEFT_SIDEBAR_MIN, LEFT_SIDEBAR_MAX)
    : clamp(width, RIGHT_SIDEBAR_MIN, RIGHT_SIDEBAR_MAX);
}

export function worldToScreen(point: Point, viewport: ViewportState): Point {
  return {
    x: point.x * viewport.zoom + viewport.panX,
    y: point.y * viewport.zoom + viewport.panY,
  };
}

export function screenToWorld(point: Point, viewport: ViewportState): Point {
  return {
    x: (point.x - viewport.panX) / viewport.zoom,
    y: (point.y - viewport.panY) / viewport.zoom,
  };
}

export function fitPanelToWorkspace(
  bounds: WorkspaceBounds,
  panel: { width: number; height: number },
  padding = 80,
): ViewportState {
  const availableWidth = Math.max(1, bounds.width - padding * 2);
  const availableHeight = Math.max(1, bounds.height - padding * 2);
  const zoom = clamp(
    Math.min(availableWidth / panel.width, availableHeight / panel.height),
    MIN_ZOOM,
    MAX_ZOOM,
  );
  return centerPanelInWorkspace(bounds, panel, zoom);
}

export function centerPanelInWorkspace(
  bounds: WorkspaceBounds,
  panel: { width: number; height: number },
  zoom: number,
): ViewportState {
  return {
    zoom,
    panX: (bounds.width - panel.width * zoom) / 2,
    panY: (bounds.height - panel.height * zoom) / 2,
  };
}

export function zoomTowardPoint(
  viewport: ViewportState,
  localPoint: Point,
  nextZoom: number,
): ViewportState {
  const world = screenToWorld(localPoint, viewport);
  const zoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
  return {
    zoom,
    panX: localPoint.x - world.x * zoom,
    panY: localPoint.y - world.y * zoom,
  };
}

export function editorGridColumns({
  width,
  leftWidth,
  rightWidth,
  leftCollapsed,
  rightCollapsed,
}: {
  width: number;
  leftWidth: number;
  rightWidth: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
}) {
  if (width < 900) return "minmax(0, 1fr)";
  const left = leftCollapsed ? COLLAPSED_SIDEBAR_WIDTH : leftWidth;
  const right =
    width < 1400 || rightCollapsed ? COLLAPSED_SIDEBAR_WIDTH : rightWidth;
  return `${left}px minmax(0, 1fr) ${right}px`;
}

export function calculateWorkspaceWidth({
  totalWidth,
  leftWidth,
  rightWidth,
  leftCollapsed,
  rightCollapsed,
}: {
  totalWidth: number;
  leftWidth: number;
  rightWidth: number;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
}) {
  if (totalWidth < 900) return totalWidth;
  return Math.max(
    0,
    totalWidth -
      (leftCollapsed ? COLLAPSED_SIDEBAR_WIDTH : leftWidth) -
      (rightCollapsed ? COLLAPSED_SIDEBAR_WIDTH : rightWidth),
  );
}
