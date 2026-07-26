import type { PanelProject } from "./model";

export type ValidationIssue = { code: string; message: string; elementId?: string };

const finitePositive = (value: number) => Number.isFinite(value) && value > 0;

export function validateProject(project: PanelProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (![project.panel.width, project.panel.height, project.panel.thickness].every(finitePositive)) {
    issues.push({ code: "panel-dimensions", message: "Panel má neplatný nebo nulový rozměr." });
  }
  if (project.panel.thickness < project.manufacturing.minimumWallThickness) {
    issues.push({ code: "thin-panel", message: "Tloušťka panelu je menší než minimální výrobní stěna." });
  }
  for (const item of project.elements) {
    const values = [item.x, item.y, item.width ?? item.diameter ?? 1, item.height ?? item.diameter ?? 1];
    if (!values.every(Number.isFinite)) {
      issues.push({ code: "nan", message: `Prvek „${item.name}“ obsahuje NaN nebo Infinity.`, elementId: item.id });
      continue;
    }
    const rx = (item.diameter ?? item.width ?? 0) / 2;
    const ry = (item.diameter ?? item.height ?? 0) / 2;
    if (item.x - rx < 0 || item.y - ry < 0 || item.x + rx > project.panel.width || item.y + ry > project.panel.height) {
      issues.push({ code: "outside", message: `Prvek „${item.name}“ přesahuje panel.`, elementId: item.id });
    }
  }
  for (const mount of project.mounts) {
    if (mount.clearance <= 0) issues.push({ code: "clearance", message: `Držák „${mount.name}“ má neplatnou vůli.`, elementId: mount.sourceElementId });
    if (mount.wallThickness < project.manufacturing.minimumWallThickness) issues.push({ code: "thin-mount", message: `Držák „${mount.name}“ má příliš tenkou stěnu.`, elementId: mount.sourceElementId });
  }
  if (project.projectType === "internalPanel") {
    const components = project.elements.filter((item) => item.componentDefinitionId);
    for (let index = 0; index < components.length; index++) {
      const first = components[index];
      for (const second of components.slice(index + 1)) {
        const overlapX = Math.min(first.x + (first.width ?? first.diameter ?? 0) / 2, second.x + (second.width ?? second.diameter ?? 0) / 2)
          - Math.max(first.x - (first.width ?? first.diameter ?? 0) / 2, second.x - (second.width ?? second.diameter ?? 0) / 2);
        const overlapY = Math.min(first.y + (first.height ?? first.diameter ?? 0) / 2, second.y + (second.height ?? second.diameter ?? 0) / 2)
          - Math.max(first.y - (first.height ?? first.diameter ?? 0) / 2, second.y - (second.height ?? second.diameter ?? 0) / 2);
        if (overlapX > 0 && overlapY > 0) issues.push({ code: "component-collision", message: `Komponenty „${first.name}“ a „${second.name}“ kolidují.` });
      }
    }
  }
  for (let index = 0; index < project.mounts.length; index++) {
    const first = project.mounts[index];
    for (const second of project.mounts.slice(index + 1)) {
      const overlapX = Math.min(first.x + first.width / 2, second.x + second.width / 2) - Math.max(first.x - first.width / 2, second.x - second.width / 2);
      const overlapY = Math.min(first.y + first.height / 2, second.y + second.height / 2) - Math.max(first.y - first.height / 2, second.y - second.height / 2);
      if (overlapX > 0 && overlapY > 0 && first.z < second.z + second.mountHeight && second.z < first.z + first.mountHeight) {
        issues.push({ code: "collision", message: `Držáky „${first.name}“ a „${second.name}“ kolidují.` });
      }
    }
  }
  if (project.projectType === "rackPanel" && project.modeSettings.rack.submode === "rack19" && (project.modeSettings.rack.rackUnits < 1 || project.modeSettings.rack.rackUnits > 6)) {
    issues.push({ code: "rack-units", message: "Počet rackových jednotek musí být 1 až 6U." });
  }
  if (project.projectType === "template" && project.panel.thickness <= 0) {
    issues.push({ code: "template-thickness", message: "Výrobní šablona musí mít kladnou tloušťku." });
  }
  return issues;
}
