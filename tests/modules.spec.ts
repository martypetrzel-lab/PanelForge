import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.setViewportSize({ width: 1440, height: 900 });
});

test("Internal Panel: vlastní route, pohledy, přesun, uložení a 3D", async ({ page }) => {
  await page.route("**/api/generate/preview", (route) => route.abort("connectionrefused"));
  await page.goto("/internal-panel");
  await expect(page.getByRole("status")).toContainText("automaticky uložen");
  await expect(page.getByRole("button", { name: "Vnitřní panel" })).toHaveClass(/active/);
  await expect(page.getByRole("textbox", { name: "Název projektu" })).toHaveValue("Vnitřní montážní panel");
  await expect(page.getByTestId("properties-scroll")).toContainText("Komponenty");
  await page.getByLabel("Technický pohled").selectOption("rear");
  await expect(page.getByLabel("Technický pohled")).toHaveValue("rear");
  await page.getByLabel("Technický pohled").selectOption("side");
  await expect(page.getByText(/Boční technický pohled/)).toBeVisible();
  await page.getByLabel("Technický pohled").selectOption("front");

  await page.getByRole("button", { name: "Prvek ESP32 DevKit V1" }).click();
  const x = page.getByLabel("Pozice X");
  await x.fill("58");
  await expect(x).toHaveValue("58");

  const save = page.waitForEvent("download");
  await page.getByRole("button", { name: "Uložit" }).click();
  expect((await save).suggestedFilename()).toMatch(/\.json$/);
  await page.waitForTimeout(650);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Název projektu" })).toHaveValue("Vnitřní montážní panel");
  await expect(page.getByRole("status")).toContainText("automaticky uložen");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.getByText(/Přesný CAD náhled|Geometrie obsahuje chybu/)).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: "test-results/internal-panel-1440x900.png", fullPage: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: "test-results/internal-panel-1920x1080.png", fullPage: true });
});

test("Component Mount: průvodce validuje vůli a vytvoří držák", async ({ page }) => {
  await page.goto("/component-mount");
  await expect(page.getByRole("status")).toContainText("automaticky uložen");
  await expect(page.getByRole("button", { name: "Držáky" })).toHaveClass(/active/);
  await expect(page.getByText("Vlastnosti prvku")).toBeVisible();
  await page.getByRole("button", { name: /Vytvořit držák/ }).click();
  const wizard = page.getByRole("dialog", { name: "Průvodce vytvořením držáku" });
  await expect(wizard).toBeVisible();
  await wizard.getByLabel("Typ držáku").selectOption("snapFit");
  await wizard.getByLabel("Vůle").fill("0");
  await expect(page.getByText("Vůle musí být kladná.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Potvrdit vytvoření" })).toBeDisabled();
  await wizard.getByLabel("Vůle").fill("0.4");
  await wizard.getByLabel("Tloušťka stěny").fill("1.8");
  await page.getByRole("button", { name: "Potvrdit vytvoření" }).click();
  await expect(page.getByRole("status")).toContainText("Držák byl vytvořen");
  await page.screenshot({ path: "test-results/component-mount-1440x900.png", fullPage: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: "test-results/component-mount-1920x1080.png", fullPage: true });
});

test("Rack & DIN: 2U preset a DIN záslepka mají vlastní inspector", async ({ page }) => {
  await page.goto("/rack-din");
  await expect(page.getByRole("status")).toContainText("automaticky uložen");
  await expect(page.getByRole("button", { name: "19″ Rack Panel" })).toBeVisible();
  await page.getByLabel("Výška racku").selectOption("2");
  await expect(page.getByLabel("Výška racku")).toHaveValue("2");
  await page.getByRole("button", { name: "DIN Front Cover" }).click();
  await expect(page.getByRole("textbox", { name: "Název projektu" })).toHaveValue("DIN kryt – 6 modulů");
  await expect(page.getByText("6 modulů × 18 mm = 108 mm.")).toBeVisible();
  const svg = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG" }).click();
  expect((await svg).suggestedFilename()).toMatch(/\.svg$/);
  await page.screenshot({ path: "test-results/rack-din-1440x900.png", fullPage: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: "test-results/rack-din-1920x1080.png", fullPage: true });
});

test("Template: vrtací a ventilátorová šablona exportují SVG", async ({ page }) => {
  await page.goto("/template");
  await expect(page.getByRole("status")).toContainText("automaticky uložen");
  await expect(page.getByRole("textbox", { name: "Název projektu" })).toHaveValue("Vrtací šablona 160 × 60");
  await expect(page.getByTestId("properties-scroll").locator("input[readonly]").first()).toHaveValue("120");
  const svg = page.waitForEvent("download");
  await page.getByRole("button", { name: "SVG" }).click();
  expect((await svg).suggestedFilename()).toMatch(/\.svg$/);
  await page.getByTestId("properties-scroll").getByRole("button", { name: "Ventilátor 120 mm", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Název projektu" })).toHaveValue("Šablona ventilátoru 120 mm");
  await page.screenshot({ path: "test-results/template-1440x900.png", fullPage: true });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.screenshot({ path: "test-results/template-1920x1080.png", fullPage: true });
});
