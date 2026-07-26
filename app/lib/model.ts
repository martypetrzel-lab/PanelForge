import {
  componentLibrary,
  type ComponentMountType,
  type ComponentVerificationStatus,
  type PanelComponentDefinition,
} from "./component-library";
import { DIN, RACK_19, rackHoleYs, rackPanelHeight } from "./standards";

export type Shape = "circle" | "rectangle" | "roundedRectangle";
export type Operation = "cutThrough" | "pocketFront" | "additive";
export type Feature =
  | "cutout"
  | "pcbStandoff"
  | "dinRailMount"
  | "cableTie"
  | "cableClip"
  | "reinforcementRib"
  | "edgeStop"
  | "guideBushing"
  | "label";
export type DesignerMode = "frontPanel" | "internalPanel" | "componentMount" | "rackPanel" | "template";
export type RackSubmode = "rack19" | "dinCover" | "dinMounting" | "dinLayout";
export type TemplateKind = "drilling" | "spacing" | "fan" | "connector" | "pcb" | "wall" | "handles" | "custom";

export type PanelElement = {
  id: string;
  name: string;
  category: string;
  shape: Shape;
  operation: Operation;
  feature: Feature;
  componentDefinitionId?: string;
  verificationStatus?: ComponentVerificationStatus;
  x: number;
  y: number;
  width?: number;
  height?: number;
  diameter?: number;
  rotation: number;
  depth?: number;
  featureHeight?: number;
  holeDiameter?: number;
  spacing?: number;
  locked: boolean;
  hidden: boolean;
};
export type ComponentMount = {
  id: string;
  sourceElementId: string;
  name: string;
  type: ComponentMountType;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  mountHeight: number;
  baseThickness: number;
  clearance: number;
  wallThickness: number;
  holeDiameter: number;
  integrated: boolean;
  insertionDirection: "front" | "rear" | "left" | "right" | "top";
  removalDirection: "front" | "rear" | "left" | "right" | "top";
  ribCount?: number;
  cableOpening?: boolean;
};
export type ProjectServiceZone = {
  id: string;
  sourceElementId: string;
  type: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  hidden: boolean;
};
export type ConstructionGeometry = {
  id: string;
  type: "horizontal" | "vertical" | "point" | "circle" | "rectangle";
  x: number;
  y: number;
  width?: number;
  height?: number;
  locked: boolean;
  hidden: boolean;
};
export type ParametricConstraint = {
  id: string;
  type: "centerX" | "centerY" | "distanceX" | "distanceY" | "equalSpacing";
  sourceId: string;
  targetId?: string;
  value?: number;
};

export type ModeSettings = {
  internal: {
    mountingSide: "rear";
    positiveZ: "awayFromPanel";
    camera: "front" | "rear" | "side";
    envelopesVisible: boolean;
  };
  mount: {
    defaultType: ComponentMountType;
    fastening: "screws" | "snap" | "slide" | "frame";
  };
  rack: {
    submode: RackSubmode;
    rackUnits: number;
    widthPreset: "full" | "half" | "custom";
    dinModules: number;
    railCount: number;
    railSpacing: number;
  };
  template: {
    kind: TemplateKind;
    spacingX: number;
    spacingY: number;
    edgeStops: number;
    labels: boolean;
    axes: boolean;
  };
};

export type PanelProject = {
  version: number;
  id: string;
  name: string;
  projectType: DesignerMode;
  createdAt: string;
  updatedAt: string;
  panel: {
    width: number;
    height: number;
    thickness: number;
    cornerRadius: number;
    edgeBevel: number;
    edgeFillet: number;
    shape: "rectangle" | "roundedRectangle";
    structure: "solid" | "frame" | "perforated" | "grid" | "lightweight";
    material: string;
    orientation: "landscape" | "portrait";
    previewColor: string;
  };
  manufacturing: {
    globalClearance: number;
    applyClearanceToCutouts: boolean;
    minimumWallThickness: number;
    minimumFeatureSize: number;
    meshQuality: "draft" | "standard" | "high";
    printerPreset: string;
  };
  elements: PanelElement[];
  mounts: ComponentMount[];
  serviceZones: ProjectServiceZone[];
  constructionGeometry: ConstructionGeometry[];
  constraints: ParametricConstraint[];
  customComponents: PanelComponentDefinition[];
  editor: {
    gridSize: number;
    snap: boolean;
    safeMargin: number;
    dimensionMode: "center" | "topLeft" | "nearestEdge";
  };
  modeSettings: ModeSettings;
};

const id = () => crypto.randomUUID();
const element = (data: Partial<PanelElement> & Pick<PanelElement, "name" | "x" | "y">): PanelElement => ({
  id: id(),
  category: "Konstrukce",
  shape: "rectangle",
  operation: "additive",
  feature: "cutout",
  rotation: 0,
  locked: false,
  hidden: false,
  ...data,
});
const mount = (
  source: PanelElement,
  type: ComponentMountType,
  overrides: Partial<ComponentMount> = {},
): ComponentMount => ({
  id: id(),
  sourceElementId: source.id,
  name: `${type} · ${source.name}`,
  type,
  x: source.x,
  y: source.y,
  z: 0,
  width: (source.width ?? source.diameter ?? 20) + 0.6,
  height: (source.height ?? source.diameter ?? 20) + 0.6,
  mountHeight: 8,
  baseThickness: 2,
  clearance: 0.3,
  wallThickness: 2,
  holeDiameter: 2.6,
  integrated: type !== "retainingFrame",
  insertionDirection: "top",
  removalDirection: "top",
  ribCount: type === "standoffs" ? 8 : 4,
  cableOpening: type === "raisedPlatform",
  ...overrides,
});

export const defaultModeSettings = (): ModeSettings => ({
  internal: { mountingSide: "rear", positiveZ: "awayFromPanel", camera: "front", envelopesVisible: true },
  mount: { defaultType: "standoffs", fastening: "screws" },
  rack: { submode: "rack19", rackUnits: 2, widthPreset: "full", dinModules: 6, railCount: 1, railSpacing: 60 },
  template: { kind: "drilling", spacingX: 120, spacingY: 30, edgeStops: 2, labels: true, axes: true },
});

function baseProject(mode: DesignerMode): PanelProject {
  const now = new Date().toISOString();
  return {
    version: 7,
    id: id(),
    name: "Hlavní panel",
    projectType: mode,
    createdAt: now,
    updatedAt: now,
    panel: {
      width: 220,
      height: 120,
      thickness: 3,
      cornerRadius: 5,
      edgeBevel: 0,
      edgeFillet: 0,
      shape: "roundedRectangle",
      structure: "solid",
      material: "PETG",
      orientation: "landscape",
      previewColor: "#d7ddd9",
    },
    manufacturing: {
      globalClearance: 0.2,
      applyClearanceToCutouts: true,
      minimumWallThickness: 1.2,
      minimumFeatureSize: 0.5,
      meshQuality: "standard",
      printerPreset: "Bambu Lab P1S",
    },
    editor: { gridSize: 2, snap: true, safeMargin: 5, dimensionMode: "center" },
    modeSettings: defaultModeSettings(),
    mounts: [],
    serviceZones: [],
    constructionGeometry: [],
    constraints: [],
    customComponents: [],
    elements: [],
  };
}

function frontPanelProject(): PanelProject {
  const project = baseProject("frontPanel");
  const elements: PanelElement[] = [
    element({ name: "ILI9341 2,4″", category: "Displeje", shape: "roundedRectangle", operation: "cutThrough", feature: "cutout", componentDefinitionId: "ili9341-24", verificationStatus: "approximate", x: 70, y: 43, width: 52, height: 40 }),
    ...[112, 140, 168].map((x, index) => element({ name: `Tlačítko ${index + 1}`, category: "Ovládání", shape: "circle", operation: "cutThrough", feature: "cutout", componentDefinitionId: "button-16", verificationStatus: "datasheetVerified", x, y: 42, diameter: 16 })),
    ...[126, 154].map((x, index) => element({ name: `LED ${index + 1}`, category: "Signalizace", shape: "circle", operation: "cutThrough", feature: "cutout", componentDefinitionId: "indicator-5", verificationStatus: "approximate", x, y: 72, diameter: 5 })),
    element({ name: "USB-C", category: "Konektory", shape: "roundedRectangle", operation: "cutThrough", feature: "cutout", componentDefinitionId: "usb-c", verificationStatus: "datasheetVerified", x: 182, y: 75, width: 10, height: 4 }),
    ...[[12, 12], [208, 12], [12, 108], [208, 108]].map(([x, y]) => element({ name: "M4", category: "Montáž", shape: "circle", operation: "cutThrough", feature: "cutout", componentDefinitionId: "m4-clearance", verificationStatus: "datasheetVerified", x, y, diameter: 4.5 })),
  ];
  return { ...project, elements };
}

export function internalPanelProject(): PanelProject {
  const project = baseProject("internalPanel");
  project.name = "Vnitřní montážní panel";
  project.panel = { ...project.panel, width: 220, height: 160, thickness: 3 };
  const holes = [[12, 12], [208, 12], [12, 148], [208, 148]].map(([x, y]) =>
    element({ name: "M4 montážní otvor", category: "Montáž", shape: "circle", operation: "cutThrough", feature: "cutout", x, y, diameter: 4.5 }),
  );
  const esp = element({ name: "ESP32 DevKit V1", category: "Mikrokontroléry", componentDefinitionId: "esp32-devkit-v1-30", verificationStatus: "datasheetVerified", x: 55, y: 48, width: 51, height: 28 });
  const relay = element({ name: "Relé 4 kanály", category: "Napájení", componentDefinitionId: "relay-4", verificationStatus: "approximate", x: 145, y: 48, width: 75, height: 55 });
  const lm = element({ name: "LM2596", category: "Napájení", componentDefinitionId: "lm2596", verificationStatus: "approximate", x: 55, y: 112, width: 43, height: 21 });
  const din = element({ name: "DIN lišta TS35 – tisknutelné úchyty", category: "DIN", feature: "dinRailMount", x: 145, y: 112, width: 90, height: 12, featureHeight: 5, holeDiameter: 4.2, spacing: 60 });
  const ties = [85, 105].map((x) => element({ name: "Průvlak pro stahovací pásku", category: "Kabeláž", operation: "cutThrough", feature: "cableTie", x, y: 140, width: 12, height: 8, spacing: 8 }));
  const clips = [175, 195].map((x) => element({ name: "Kabelový klip", category: "Kabeláž", feature: "cableClip", x, y: 140, width: 12, height: 8, featureHeight: 6 }));
  project.elements = [...holes, esp, relay, lm, din, ...ties, ...clips];
  project.mounts = [
    mount(esp, "standoffs", { mountHeight: 8, holeDiameter: 2.6, ribCount: 8 }),
    mount(relay, "raisedPlatform", { mountHeight: 6, baseThickness: 2, ribCount: 4, cableOpening: true }),
    mount(lm, "standoffs", { mountHeight: 8 }),
  ];
  project.serviceZones = [esp, relay, lm].map((source) => ({
    id: id(), sourceElementId: source.id, type: "maintenance", x: source.x, y: source.y, z: 3,
    width: (source.width ?? 20) + 10, height: (source.height ?? 20) + 10, depth: 25, hidden: false,
  }));
  return project;
}

export function componentMountProject(): PanelProject {
  const project = baseProject("componentMount");
  project.name = "Držák PCB 60 × 40";
  project.panel = { ...project.panel, width: 100, height: 80, thickness: 3 };
  const pcb = element({ name: "PCB 60 × 40", category: "Vlastní komponenty", componentDefinitionId: "esp32-devkit-v1-30", x: 50, y: 40, width: 60, height: 40, verificationStatus: "custom" });
  project.elements = [pcb];
  project.mounts = [mount(pcb, "standoffs", { mountHeight: 8, wallThickness: 2, holeDiameter: 2.6, ribCount: 8 })];
  return project;
}

export function rackPanelProject(submode: RackSubmode = "rack19", rackUnits = 2): PanelProject {
  const project = baseProject("rackPanel");
  project.modeSettings.rack.submode = submode;
  project.modeSettings.rack.rackUnits = rackUnits;
  if (submode === "rack19") {
    project.name = `19″ rack panel ${rackUnits}U`;
    project.panel = { ...project.panel, width: RACK_19.fullWidth, height: rackPanelHeight(rackUnits), thickness: 3, cornerRadius: 1 };
    project.elements = [
      ...[RACK_19.earHoleX, RACK_19.fullWidth - RACK_19.earHoleX].flatMap((x) => rackHoleYs(rackUnits).map((y) => element({ name: "EIA-310 rack otvor", category: "Rack", shape: "circle", operation: "cutThrough", feature: "cutout", x, y, diameter: RACK_19.earHoleDiameter }))),
      element({ name: "Otvor displeje", category: "Displeje", shape: "roundedRectangle", operation: "cutThrough", feature: "cutout", x: 160, y: project.panel.height / 2, width: 85, height: Math.min(38, project.panel.height - 12) }),
      ...[260, 305, 350, 395].map((x) => element({ name: "Panelový konektor", category: "Konektory", shape: "circle", operation: "cutThrough", feature: "cutout", x, y: Math.min(32, project.panel.height / 2), diameter: 16 })),
      ...Array.from({ length: 8 }, (_, index) => element({ name: "Ventilace", category: "Chlazení", shape: "roundedRectangle", operation: "cutThrough", feature: "cutout", x: 245 + index * 22, y: Math.max(12, project.panel.height - 20), width: 13, height: 3 })),
    ];
  } else if (submode === "dinCover") {
    project.name = "DIN kryt – 6 modulů";
    project.panel = { ...project.panel, width: 6 * DIN.modulePitch, height: 80, thickness: 3, cornerRadius: 2 };
    project.elements = [
      element({ name: "Dvojitý jistič", category: "DIN", operation: "cutThrough", feature: "cutout", x: 30, y: 42, width: 36, height: 45 }),
      element({ name: "Displej", category: "Displeje", shape: "roundedRectangle", operation: "cutThrough", feature: "cutout", x: 72, y: 36, width: 28, height: 14 }),
      ...[66, 78].map((x) => element({ name: "LED", category: "Signalizace", shape: "circle", operation: "cutThrough", feature: "cutout", x, y: 58, diameter: 5 })),
    ];
  } else {
    project.name = submode === "dinMounting" ? "DIN montážní panel TS35" : "DIN rozvržení komponent";
    project.panel = { ...project.panel, width: 220, height: 160, thickness: 3 };
    project.elements = [
      element({ name: "TS35 lišta – tisknutelné úchyty", category: "DIN", feature: "dinRailMount", x: 110, y: 60, width: 180, height: 12, featureHeight: 5, holeDiameter: 4.2, spacing: 140 }),
      element({ name: "Kabelový kanál", category: "Kabeláž", feature: "cableClip", x: 110, y: 115, width: 170, height: 16, featureHeight: 10 }),
    ];
  }
  return project;
}

export function templateProject(kind: TemplateKind = "drilling"): PanelProject {
  const project = baseProject("template");
  project.modeSettings.template.kind = kind;
  project.name = kind === "fan" ? "Šablona ventilátoru 120 mm" : "Vrtací šablona 160 × 60";
  project.panel = { ...project.panel, width: kind === "fan" ? 150 : 160, height: kind === "fan" ? 150 : 60, thickness: 4, cornerRadius: 2 };
  if (kind === "fan") {
    const spacing = 105;
    project.elements = [
      element({ name: "Střed ventilátoru Ø114", category: "Šablona", shape: "circle", operation: "cutThrough", feature: "cutout", x: 75, y: 75, diameter: 114 }),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => element({ name: "Montáž ventilátoru", category: "Šablona", shape: "circle", operation: "cutThrough", feature: "cutout", x: 75 + sx * spacing / 2, y: 75 + sy * spacing / 2, diameter: 4.5 }))),
      element({ name: "Okrajový doraz", category: "Šablona", feature: "edgeStop", x: 75, y: 146, width: 140, height: 4, featureHeight: 12 }),
    ];
  } else {
    project.elements = [
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => element({ name: "Vrtací otvor Ø5", category: "Šablona", shape: "circle", operation: "cutThrough", feature: "cutout", x: 80 + sx * 60, y: 30 + sy * 15, diameter: 5 }))),
      element({ name: "Levý okrajový doraz", category: "Šablona", feature: "edgeStop", x: 3, y: 30, width: 5, height: 54, featureHeight: 12 }),
      element({ name: "Spodní okrajový doraz", category: "Šablona", feature: "edgeStop", x: 80, y: 57, width: 150, height: 5, featureHeight: 12 }),
      element({ name: "Orientace →", category: "Popis", feature: "label", x: 80, y: 30, width: 28, height: 6, featureHeight: 0.8 }),
    ];
  }
  project.constructionGeometry = [
    { id: id(), type: "horizontal", x: 0, y: project.panel.height / 2, width: project.panel.width, locked: true, hidden: false },
    { id: id(), type: "vertical", x: project.panel.width / 2, y: 0, height: project.panel.height, locked: true, hidden: false },
  ];
  return project;
}

export const sampleProject = (mode: DesignerMode = "frontPanel"): PanelProject => {
  if (mode === "internalPanel") return internalPanelProject();
  if (mode === "componentMount") return componentMountProject();
  if (mode === "rackPanel") return rackPanelProject();
  if (mode === "template") return templateProject();
  return frontPanelProject();
};

export const modePaths: Record<DesignerMode, string> = {
  frontPanel: "/",
  internalPanel: "/internal-panel",
  componentMount: "/component-mount",
  rackPanel: "/rack-din",
  template: "/template",
};

export type LibraryDefinition = {
  id: string;
  name: string;
  category: string;
  shape: Shape;
  width?: number;
  height?: number;
  diameter?: number;
  cutout: boolean;
  verificationStatus: ComponentVerificationStatus;
  compatibleMountTypes: ComponentMountType[];
  modes: DesignerMode[];
};
export const definitions: LibraryDefinition[] = componentLibrary.map((item) => ({
  id: item.id,
  name: item.name,
  category: item.category,
  shape: item.cutout?.shape === "circle" ? "circle" : item.cutout?.shape === "roundedRectangle" ? "roundedRectangle" : "rectangle",
  width: item.cutout?.width ?? item.pcb?.width ?? item.rearEnvelope?.width,
  height: item.cutout?.height ?? item.pcb?.height ?? item.rearEnvelope?.height,
  diameter: item.cutout?.diameter,
  cutout: Boolean(item.cutout),
  verificationStatus: item.verificationStatus,
  compatibleMountTypes: item.compatibleMountTypes,
  modes: item.category === "Montáž"
    ? ["frontPanel", "internalPanel", "componentMount", "rackPanel", "template"]
    : item.cutout
      ? ["frontPanel", "rackPanel", "template"]
      : ["internalPanel", "componentMount", "rackPanel"],
}));
