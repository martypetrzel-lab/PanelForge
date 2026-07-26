import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  calculateWorkspaceWidth,
  centerPanelInWorkspace,
  clampSidebarWidth,
  COLLAPSED_SIDEBAR_WIDTH,
  editorGridColumns,
  fitPanelToWorkspace,
  getWorkspaceBounds,
  screenToWorld,
  worldToScreen,
  zoomTowardPoint,
} from "../app/lib/editor-layout";

describe("rozložení CAD editoru", () => {
  it("workspace vyplní prostor mezi sidebary", () => {
    expect(calculateWorkspaceWidth({
      totalWidth: 1920,
      leftWidth: 280,
      rightWidth: 320,
      leftCollapsed: false,
      rightCollapsed: false,
    })).toBe(1320);
  });

  it("panel centruje vůči workspace", () => {
    expect(centerPanelInWorkspace(
      { width: 1320, height: 900 },
      { width: 220, height: 120 },
      2,
    )).toEqual({ zoom: 2, panX: 440, panY: 330 });
  });

  it("panel není centrován vůči celé obrazovce", () => {
    const viewport = centerPanelInWorkspace(
      { width: 1320, height: 900 },
      { width: 220, height: 120 },
      2,
    );
    expect(viewport.panX + 220).not.toBe(1920 / 2);
  });

  it("změna levého sidebaru upraví šířku workspace", () => {
    const narrow = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 240, rightWidth: 320, leftCollapsed: false, rightCollapsed: false });
    const wide = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 380, rightWidth: 320, leftCollapsed: false, rightCollapsed: false });
    expect(narrow - wide).toBe(140);
  });

  it("změna pravého sidebaru upraví šířku workspace", () => {
    const narrow = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 280, leftCollapsed: false, rightCollapsed: false });
    const wide = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 460, leftCollapsed: false, rightCollapsed: false });
    expect(narrow - wide).toBe(180);
  });

  it("sbalení levého panelu zvětší workspace", () => {
    const expanded = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 320, leftCollapsed: false, rightCollapsed: false });
    const collapsed = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 320, leftCollapsed: true, rightCollapsed: false });
    expect(collapsed - expanded).toBe(280 - COLLAPSED_SIDEBAR_WIDTH);
  });

  it("sbalení pravého panelu zvětší workspace", () => {
    const expanded = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 320, leftCollapsed: false, rightCollapsed: false });
    const collapsed = calculateWorkspaceWidth({ totalWidth: 1920, leftWidth: 280, rightWidth: 320, leftCollapsed: false, rightCollapsed: true });
    expect(collapsed - expanded).toBe(320 - COLLAPSED_SIDEBAR_WIDTH);
  });

  it("ResizeObserver používá skutečný bounding rect", () => {
    const element = {
      getBoundingClientRect: () => ({ width: 1111, height: 777 }),
    } as HTMLElement;
    expect(getWorkspaceBounds(element)).toEqual({ width: 1111, height: 777 });
  });

  it("fitPanelToWorkspace používá rozměry workspace a padding", () => {
    const viewport = fitPanelToWorkspace({ width: 1320, height: 900 }, { width: 220, height: 120 }, 80);
    expect(viewport.zoom).toBeCloseTo(1160 / 220);
    expect(worldToScreen({ x: 110, y: 60 }, viewport)).toEqual({ x: 660, y: 450 });
  });

  it("screenToWorld nezávisí na šířce sidebarů", () => {
    const viewport = { panX: 140, panY: 80, zoom: 2 };
    expect(screenToWorld({ x: 340, y: 180 }, viewport)).toEqual({ x: 100, y: 50 });
  });

  it("worldToScreen reaguje konzistentně na zoom", () => {
    expect(worldToScreen({ x: 100, y: 50 }, { panX: 10, panY: 20, zoom: 3 })).toEqual({ x: 310, y: 170 });
  });

  it("změna layoutu nemění pozici prvku v milimetrech", () => {
    const world = { x: 84.2, y: 35 };
    const first = { panX: 320, panY: 180, zoom: 2.2 };
    const second = { panX: 470, panY: 200, zoom: 2.2 };
    expect(screenToWorld(worldToScreen(world, first), first)).toEqual(world);
    expect(screenToWorld(worldToScreen(world, second), second)).toEqual(world);
  });

  it("zoom směřuje k pozici kurzoru", () => {
    const cursor = { x: 500, y: 300 };
    const before = { panX: 200, panY: 100, zoom: 2 };
    const world = screenToWorld(cursor, before);
    const after = zoomTowardPoint(before, cursor, 3);
    expect(worldToScreen(world, after)).toEqual(cursor);
  });

  it("šířky sidebarů jsou omezené na povolené rozsahy", () => {
    expect(clampSidebarWidth(100, "left")).toBe(240);
    expect(clampSidebarWidth(900, "left")).toBe(380);
    expect(clampSidebarWidth(100, "right")).toBe(280);
    expect(clampSidebarWidth(900, "right")).toBe(460);
  });

  it("grid používá tři sloupce na desktopu a workspace na malé obrazovce", () => {
    expect(editorGridColumns({ width: 1920, leftWidth: 280, rightWidth: 320, leftCollapsed: false, rightCollapsed: false })).toBe("280px minmax(0, 1fr) 320px");
    expect(editorGridColumns({ width: 800, leftWidth: 280, rightWidth: 320, leftCollapsed: false, rightCollapsed: false })).toBe("minmax(0, 1fr)");
  });
});

describe("scroll a pevné oblasti", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

  it("levá knihovna má vlastní vertikální scroll", () => {
    expect(css).toMatch(/\.library-scroll,\s*\.properties-scroll[\s\S]*overflow-y:\s*auto/);
  });

  it("pravý inspector má vlastní vertikální scroll", () => {
    expect(css).toContain(".properties-scroll");
    expect(css).toMatch(/\.library-scroll,\s*\.properties-scroll[\s\S]*overflow-x:\s*hidden/);
  });

  it("stránka nemá vlastní nežádoucí scroll", () => {
    expect(css).toMatch(/html,\s*body[\s\S]*overflow:\s*hidden/);
  });

  it("toolbar a stavový řádek mají pevné grid oblasti", () => {
    expect(css).toMatch(/\.editor-toolbar[\s\S]*grid-area:\s*toolbar/);
    expect(css).toMatch(/\.editor-statusbar[\s\S]*grid-area:\s*status/);
  });
});
