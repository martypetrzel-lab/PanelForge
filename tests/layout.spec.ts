import { expect, test } from "@playwright/test";

const viewports = [
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
];

for (const viewport of viewports) {
  test(`CAD layout ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByTestId("editor-shell")).toBeVisible();
    await expect(page.getByTestId("editor-toolbar")).toBeVisible();
    await expect(page.getByTestId("left-sidebar")).toBeVisible();
    await expect(page.getByTestId("right-sidebar")).toBeVisible();
    await expect(page.getByTestId("editor-workspace")).toBeVisible();
    await expect(page.getByTestId("editor-statusbar")).toBeVisible();
    await expect.poll(async () => {
      const workspaceBox = await page.getByTestId("editor-workspace").boundingBox();
      const panelBox = await page.locator(".panel-body").boundingBox();
      if (!workspaceBox || !panelBox) return Number.POSITIVE_INFINITY;
      return Math.abs(
        panelBox.x + panelBox.width / 2 -
        (workspaceBox.x + workspaceBox.width / 2),
      );
    }).toBeLessThan(3);

    const workspace = await page.getByTestId("editor-workspace").boundingBox();
    const panel = await page.locator(".panel-body").boundingBox();
    const left = await page.getByTestId("left-sidebar").boundingBox();
    const right = await page.getByTestId("right-sidebar").boundingBox();
    if (!workspace || !panel || !left || !right) throw new Error("Layout není vykreslený.");

    expect(left.width).toBeGreaterThanOrEqual(240);
    expect(right.width).toBeGreaterThanOrEqual(280);
    expect(workspace.width).toBeGreaterThan(400);
    expect(Math.abs(panel.x + panel.width / 2 - (workspace.x + workspace.width / 2))).toBeLessThan(3);
    expect(Math.abs(panel.y + panel.height / 2 - (workspace.y + workspace.height / 2))).toBeLessThan(3);

    const overflow = await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      vertical: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    }));
    expect(overflow.horizontal).toBe(0);
    expect(overflow.vertical).toBe(0);

    await page.screenshot({
      path: `test-results/layout-${viewport.width}x${viewport.height}.png`,
      fullPage: true,
    });
  });
}
