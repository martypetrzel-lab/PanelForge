"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, X } from "lucide-react";
import type {
  ComponentMountType,
  PanelComponentDefinition,
} from "../lib/component-library";
import { componentById } from "../lib/component-library";
import {
  bomCsvBlob,
  bomJsonBlob,
  download,
  stlBlob,
  svgBlob,
  threeMfBlob,
} from "../lib/geometry";
import {
  defaultModeSettings,
  modePaths,
  sampleProject,
  type DesignerMode,
  type LibraryDefinition,
  type PanelElement,
  type PanelProject,
} from "../lib/model";
import { EditorShell } from "./editor/EditorShell";
import { MountWizard, type MountWizardSettings } from "./MountWizard";

const mountLabels: Record<ComponentMountType, string> = {
  standoffs: "PCB sloupky",
  snapFit: "Zacvakávací držák",
  slideRails: "Zasouvací kolejničky",
  raisedPlatform: "Vystouplá plocha",
  recessedPocket: "Zapuštěná kapsa",
  retainingFrame: "Přítlačný rámeček",
  edgeClips: "Rohové klipy",
  dinClip: "DIN klip",
  custom: "Vlastní",
};

const slug = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "panel";

function normalizeProject(data: Partial<PanelProject>): PanelProject {
  const validMode = ([
    "frontPanel",
    "internalPanel",
    "componentMount",
    "rackPanel",
    "template",
  ].includes(String(data.projectType))
    ? data.projectType
    : "frontPanel") as DesignerMode;
  const fresh = sampleProject(validMode);
  if (!data.panel || !Array.isArray(data.elements)) throw new Error("Neplatný projekt");
  return {
    ...fresh,
    id: data.id ?? fresh.id,
    name: data.name ?? fresh.name,
    projectType: validMode,
    panel: { ...fresh.panel, ...data.panel },
    manufacturing: { ...fresh.manufacturing, ...data.manufacturing },
    editor: { ...fresh.editor, ...data.editor },
    elements: data.elements.map((item) => ({ ...item, feature: item.feature ?? "cutout" })),
    mounts: data.mounts ?? [],
    serviceZones: data.serviceZones ?? [],
    constructionGeometry: data.constructionGeometry ?? [],
    constraints: data.constraints ?? [],
    customComponents: data.customComponents ?? [],
    modeSettings: {
      ...defaultModeSettings(),
      ...data.modeSettings,
      internal: { ...defaultModeSettings().internal, ...data.modeSettings?.internal },
      mount: { ...defaultModeSettings().mount, ...data.modeSettings?.mount },
      rack: { ...defaultModeSettings().rack, ...data.modeSettings?.rack },
      template: { ...defaultModeSettings().template, ...data.modeSettings?.template },
    },
    version: 7,
  };
}

function CustomComponentModal({
  close,
  create,
}: {
  close: () => void;
  create: (definition: PanelComponentDefinition) => void;
}) {
  const [name, setName] = useState("Vlastní modul");
  const [width, setWidth] = useState(40);
  const [height, setHeight] = useState(25);
  const [depth, setDepth] = useState(12);
  const finish = () =>
    create({
      id: `custom-${crypto.randomUUID()}`,
      name,
      category: "Vlastní komponenty",
      verificationStatus: "custom",
      pcb: { width, height, thickness: 1.6 },
      rearEnvelope: { width, height, depth },
      mountingHoles: [],
      serviceZones: [
        {
          type: "maintenance",
          width: width + 10,
          height: height + 10,
          depth: depth + 15,
        },
      ],
      compatibleMountTypes: [
        "standoffs",
        "snapFit",
        "slideRails",
        "raisedPlatform",
        "retainingFrame",
      ],
      tags: ["vlastní"],
    });
  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-head">
          <div>
            <h2>Vlastní komponenta</h2>
            <p>Komponenta se uloží do lokální knihovny projektu.</p>
          </div>
          <button className="btn icon" onClick={close} aria-label="Zavřít"><X size={16} /></button>
        </div>
        <div className="field">
          <label>Název</label>
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field-row">
          <div className="field">
            <label>Šířka PCB <span>mm</span></label>
            <input type="number" min="1" value={width} onChange={(event) => setWidth(Number(event.target.value))} />
          </div>
          <div className="field">
            <label>Výška PCB <span>mm</span></label>
            <input type="number" min="1" value={height} onChange={(event) => setHeight(Number(event.target.value))} />
          </div>
        </div>
        <div className="field">
          <label>Celková výška <span>mm</span></label>
          <input type="number" min="1" value={depth} onChange={(event) => setDepth(Number(event.target.value))} />
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={close}>Zrušit</button>
          <button className="btn primary" disabled={!name || width <= 0 || height <= 0 || depth <= 0} onClick={finish}>
            Uložit a vložit
          </button>
        </div>
      </div>
    </div>
  );
}

function ExportModal({
  project,
  close,
  onSuccess,
}: {
  project: PanelProject;
  close: () => void;
  onSuccess: (message: string) => void;
}) {
  const [format, setFormat] = useState<"stl" | "3mf">("3mf");
  const [busy, setBusy] = useState(false);
  const approximate = project.elements.filter(
    (element) => element.verificationStatus === "approximate",
  );
  const generate = async () => {
    if (
      approximate.length &&
      !confirm(`Projekt obsahuje ${approximate.length} orientačních komponent. Exportovat i tak?`)
    ) return;
    setBusy(true);
    try {
      let blob: Blob;
      if (project.mounts.length || project.projectType !== "frontPanel") {
        const base = process.env.NEXT_PUBLIC_PANELFORGE_API ?? "http://localhost:8000";
        const controller = new AbortController();
        const requestTimer = setTimeout(() => controller.abort(), 10_000);
        let response: Response;
        try {
          response = await fetch(`${base}/api/generate/${format}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ project }),
            signal: controller.signal,
          });
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") {
            throw new Error("CAD backend neodpověděl do 10 sekund.");
          }
          throw error;
        } finally {
          clearTimeout(requestTimer);
        }
        if (!response.ok) {
          throw new Error(
            (await response.json().catch(() => null))?.detail ??
              "Přesný CAD backend není dostupný.",
          );
        }
        blob = await response.blob();
      } else {
        blob = format === "stl" ? stlBlob(project) : threeMfBlob(project);
      }
      download(blob, `${slug(project.name)}.${format}`);
      onSuccess(`Export ${format.toUpperCase()} byl připraven.`);
      close();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Export selhal.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="modal">
        <div className="modal-head">
          <div>
            <h2>Výrobní export</h2>
            <p>{project.mounts.length ? "Přesný CadQuery model s držáky." : "Uzavřený panel ve skutečném měřítku."}</p>
          </div>
          <button className="btn icon" onClick={close} aria-label="Zavřít"><X size={16} /></button>
        </div>
        <div className="export-cards">
          <button className={`export-card ${format === "3mf" ? "active" : ""}`} onClick={() => setFormat("3mf")}>
            <b>3MF · doporučeno</b><span>Pojmenované samostatné objekty</span>
          </button>
          <button className={`export-card ${format === "stl" ? "active" : ""}`} onClick={() => setFormat("stl")}>
            <b>Binární STL</b><span>Integrovaný výrobní díl</span>
          </button>
        </div>
        {approximate.length > 0 && <div className="notice"><AlertTriangle size={13} />{approximate.map((item) => item.name).join(", ")}</div>}
        <div className="summary">
          <div><b>{project.panel.width} × {project.panel.height}</b><span>Rozměr mm</span></div>
          <div><b>{project.elements.length}</b><span>Komponent</span></div>
          <div><b>{project.mounts.length}</b><span>Držáků</span></div>
          <div><b>{1 + project.mounts.filter((mount) => !mount.integrated).length}</b><span>Objektů</span></div>
        </div>
        <div className="modal-actions">
          <button className="btn" onClick={() => download(bomCsvBlob(project), `${slug(project.name)}-kusovnik.csv`)}>Kusovník CSV</button>
          <button className="btn" onClick={() => download(bomJsonBlob(project), `${slug(project.name)}-kusovnik.json`)}>Kusovník JSON</button>
          <button className="btn" onClick={close}>Zrušit</button>
          <button className="btn primary" disabled={busy} onClick={generate}>
            <Download size={15} />{busy ? "Generuji…" : "Vygenerovat"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PanelForge({ initialMode = "frontPanel" }: { initialMode?: DesignerMode }) {
  const [project, setProject] = useState<PanelProject>(() => sampleProject(initialMode));
  const [hydrated, setHydrated] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialMode === "componentMount" && project.elements[0] ? [project.elements[0].id] : [],
  );
  const [view, setView] = useState<"2d" | "3d">("2d");
  const [exporting, setExporting] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [wizard, setWizard] = useState<ComponentMountType | null>(null);
  const [status, setStatus] = useState("Projekt je připraven.");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const rawProjects = localStorage.getItem("panelforge-projects");
        const projects = rawProjects ? JSON.parse(rawProjects) as Partial<Record<DesignerMode, PanelProject>> : {};
        const legacy = localStorage.getItem("panelforge-project");
        const candidate = projects[initialMode] ?? (legacy ? JSON.parse(legacy) : null);
        if (candidate && (!candidate.projectType || candidate.projectType === initialMode)) {
          setProject(normalizeProject(candidate));
        }
      } catch {
        setStatus("Starší uložený projekt nebylo možné načíst; otevřel se bezpečný výchozí projekt.");
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initialMode]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(
      () => {
        const raw = localStorage.getItem("panelforge-projects");
        const projects = raw ? JSON.parse(raw) : {};
        projects[project.projectType] = project;
        localStorage.setItem("panelforge-projects", JSON.stringify(projects));
        localStorage.setItem("panelforge-project", JSON.stringify(project));
        setStatus((current) =>
          current === "Projekt je připraven." || current === "Projekt byl automaticky uložen."
            ? "Projekt byl automaticky uložen."
            : current,
        );
      },
      500,
    );
    return () => clearTimeout(timer);
  }, [hydrated, project]);

  const addComponent = (definition: LibraryDefinition) => {
    const element: PanelElement = {
      id: crypto.randomUUID(),
      name: definition.name,
      category: definition.category,
      shape: definition.shape,
      operation: definition.cutout ? "cutThrough" : "additive",
      feature: "cutout",
      componentDefinitionId: definition.id,
      verificationStatus: definition.verificationStatus,
      x: project.panel.width / 2,
      y: project.panel.height / 2,
      width: definition.width,
      height: definition.height,
      diameter: definition.diameter,
      rotation: 0,
      locked: false,
      hidden: false,
    };
    const source = componentById(definition.id, project.customComponents);
    const zones = (source?.serviceZones ?? []).map((zone) => ({
      id: crypto.randomUUID(),
      sourceElementId: element.id,
      type: zone.type,
      x: element.x,
      y: element.y,
      z: 0,
      width: zone.width,
      height: zone.height,
      depth: zone.depth,
      hidden: false,
    }));
    setProject((current) => ({
      ...current,
      elements: [...current.elements, element],
      serviceZones: [...current.serviceZones, ...zones],
    }));
    setSelectedIds([element.id]);
  };

  const addCustom = (source: PanelComponentDefinition) => {
    const definition: LibraryDefinition = {
      id: source.id,
      name: source.name,
      category: source.category,
      shape: "rectangle",
      width: source.pcb?.width,
      height: source.pcb?.height,
      cutout: false,
      verificationStatus: "custom",
      compatibleMountTypes: source.compatibleMountTypes,
      modes: ["internalPanel", "componentMount", "rackPanel"],
    };
    setProject((current) => ({
      ...current,
      customComponents: [...current.customComponents, source],
    }));
    setCustomizing(false);
    addComponent(definition);
  };

  const saveJson = () => {
    download(
      new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }),
      `${slug(project.name)}.json`,
    );
    setStatus("Projekt byl uložen do JSON.");
  };

  const importJson = (source: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        setProject(normalizeProject(JSON.parse(String(reader.result))));
        setSelectedIds([]);
      } catch {
        alert("Soubor není platný projekt PanelForge.");
      }
    };
    reader.readAsText(source);
  };

  const remove = () => {
    if (!selectedIds.length) return;
    const ids = new Set(selectedIds);
    setProject((current) => ({
      ...current,
      elements: current.elements.filter((element) => !ids.has(element.id)),
      mounts: current.mounts.filter((mount) => !ids.has(mount.sourceElementId)),
      serviceZones: current.serviceZones.filter((zone) => !ids.has(zone.sourceElementId)),
    }));
    setSelectedIds([]);
  };

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).matches("input,select,textarea")) return;
      if (event.key === "Delete") remove();
      if (event.key === "Escape") setSelectedIds([]);
      if (event.ctrlKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        saveJson();
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const createMount = (type: ComponentMountType) => setWizard(type);

  const finishMount = (settings: MountWizardSettings) => {
    const selected = selectedIds.at(-1);
    const element = project.elements.find((item) => item.id === selected);
    if (!element) return;
    const width = (element.width ?? element.diameter ?? 20) + 0.6;
    const height = (element.height ?? element.diameter ?? 20) + 0.6;
    setProject((current) => ({
      ...current,
      mounts: [
        ...current.mounts,
        {
          id: crypto.randomUUID(),
          sourceElementId: element.id,
          name: `${mountLabels[settings.type]} · ${element.name}`,
          type: settings.type,
          x: element.x,
          y: element.y,
          z: 0,
          width,
          height,
          mountHeight: settings.mountHeight,
          baseThickness: 2,
          clearance: settings.clearance,
          wallThickness: settings.wallThickness,
          holeDiameter: settings.holeDiameter,
          integrated: settings.type !== "retainingFrame",
          insertionDirection: settings.insertionDirection,
          removalDirection: settings.removalDirection,
          ribCount: settings.ribCount,
          cableOpening: settings.cableOpening,
        },
      ],
    }));
    setWizard(null);
    setStatus("Držák byl vytvořen a geometrie se aktualizovala.");
  };

  const replaceProject = (next: PanelProject) => {
    setProject(next);
    setSelectedIds([]);
    setView("2d");
    setStatus(`Načten ukázkový projekt: ${next.name}.`);
  };

  const switchMode = (mode: DesignerMode) => {
    const raw = localStorage.getItem("panelforge-projects");
    const projects = raw ? JSON.parse(raw) as Partial<Record<DesignerMode, PanelProject>> : {};
    projects[project.projectType] = project;
    localStorage.setItem("panelforge-projects", JSON.stringify(projects));
    replaceProject(projects[mode] ? normalizeProject(projects[mode]!) : sampleProject(mode));
    history.pushState({}, "", modePaths[mode]);
  };

  return (
    <>
      <EditorShell
        project={project}
        setProject={setProject}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        view={view}
        setView={setView}
        addComponent={addComponent}
        openCustomComponent={() => setCustomizing(true)}
        createMount={createMount}
        onNew={() => {
          setProject(sampleProject(project.projectType));
          setSelectedIds([]);
          setStatus("Byl vytvořen nový projekt pro aktivní režim.");
        }}
        onOpen={() => file.current?.click()}
        onSave={saveJson}
        onExportSvg={() => {
          download(svgBlob(project), `${slug(project.name)}.svg`);
          setStatus("Export SVG byl připraven.");
        }}
        onExportJson={saveJson}
        onExportManufacturing={() => setExporting(true)}
        onDelete={remove}
        onModeChange={switchMode}
        onReplaceProject={replaceProject}
      />
      <div className="app-status" role="status">{status}</div>
      <input
        ref={file}
        hidden
        type="file"
        accept=".json"
        onChange={(event) => event.target.files?.[0] && importJson(event.target.files[0])}
      />
      {exporting && <ExportModal project={project} close={() => setExporting(false)} onSuccess={setStatus} />}
      {customizing && <CustomComponentModal close={() => setCustomizing(false)} create={addCustom} />}
      {wizard && selectedIds.at(-1) && project.elements.find((item) => item.id === selectedIds.at(-1)) && (
        <MountWizard
          source={project.elements.find((item) => item.id === selectedIds.at(-1))!}
          initialType={wizard}
          close={() => setWizard(null)}
          confirmMount={finishMount}
        />
      )}
    </>
  );
}
