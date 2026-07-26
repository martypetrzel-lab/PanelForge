"use client";

import { useState } from "react";
import { AlertTriangle, Hexagon, Wrench } from "lucide-react";
import {
  componentById,
  type ComponentMountType,
} from "../../lib/component-library";
import type { ComponentMount, PanelElement, PanelProject } from "../../lib/model";
import type { ProjectSetter } from "./types";
import { ModeProperties } from "./ModeProperties";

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

function NumberField({
  label,
  value,
  unit = "mm",
  onChange,
}: {
  label: string;
  value: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="field">
      <label>{label}<span>{unit}</span></label>
      <input
        aria-label={label}
        type="number"
        step=".1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function PanelProperties({
  project,
  setProject,
}: {
  project: PanelProject;
  setProject: ProjectSetter;
}) {
  const panel = (key: keyof PanelProject["panel"], value: number | string) =>
    setProject((current) => ({
      ...current,
      panel: { ...current.panel, [key]: value },
    }));
  return (
    <>
      <div className="field-row">
        <NumberField label="Šířka" value={project.panel.width} onChange={(value) => panel("width", value)} />
        <NumberField label="Výška" value={project.panel.height} onChange={(value) => panel("height", value)} />
      </div>
      <div className="field-row">
        <NumberField label="Tloušťka" value={project.panel.thickness} onChange={(value) => panel("thickness", value)} />
        <NumberField label="Rádius rohů" value={project.panel.cornerRadius} onChange={(value) => panel("cornerRadius", value)} />
      </div>
      <div className="field-row">
        <NumberField
          label="Bezpečný okraj"
          value={project.editor.safeMargin}
          onChange={(value) =>
            setProject((current) => ({
              ...current,
              editor: { ...current.editor, safeMargin: value },
            }))
          }
        />
        <NumberField
          label="Mřížka"
          value={project.editor.gridSize}
          onChange={(value) =>
            setProject((current) => ({
              ...current,
              editor: { ...current.editor, gridSize: Math.max(0.1, value) },
            }))
          }
        />
      </div>
      <NumberField
        label="Výrobní tolerance"
        value={project.manufacturing.globalClearance}
        onChange={(value) =>
          setProject((current) => ({
            ...current,
            manufacturing: { ...current.manufacturing, globalClearance: value },
          }))
        }
      />
      <div className="field">
        <label>Materiál</label>
        <select
          value={project.panel.material}
          onChange={(event) => panel("material", event.target.value)}
        >
          {["PETG", "PLA", "ABS", "ASA", "TPU", "Hliník", "Akryl"].map((material) => (
            <option key={material}>{material}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label>Barva náhledu</label>
        <input
          type="color"
          value={project.panel.previewColor}
          onChange={(event) => panel("previewColor", event.target.value)}
        />
      </div>
    </>
  );
}

export function MountProperties({
  mount,
  setProject,
}: {
  mount: ComponentMount;
  setProject: ProjectSetter;
}) {
  const change = (key: keyof ComponentMount, value: number | string | boolean) =>
    setProject((project) => ({
      ...project,
      mounts: project.mounts.map((item) =>
        item.id === mount.id ? { ...item, [key]: value } : item,
      ),
    }));
  return (
    <section className="property-subsection">
      <h3>Držák komponenty</h3>
      <div className="mount-card">
        <b>{mountLabels[mount.type]}</b>
        <span>{mount.integrated ? "Integrovaný" : "Samostatný díl"}</span>
      </div>
      <div className="field-row">
        <NumberField label="Výška" value={mount.mountHeight} onChange={(value) => change("mountHeight", value)} />
        <NumberField label="Vůle" value={mount.clearance} onChange={(value) => change("clearance", value)} />
      </div>
      <div className="field-row">
        <NumberField label="Tloušťka" value={mount.wallThickness} onChange={(value) => change("wallThickness", value)} />
        <NumberField label="Sloupky / otvor" value={mount.holeDiameter} onChange={(value) => change("holeDiameter", value)} />
      </div>
      <div className="field-row">
        <NumberField label="Výztužná žebra" unit="ks" value={mount.ribCount ?? 0} onChange={(value) => change("ribCount", Math.max(0, Math.round(value)))} />
        <NumberField label="Z pozice" value={mount.z} onChange={(value) => change("z", value)} />
      </div>
      <label className="property-check">
        <input type="checkbox" checked={mount.cableOpening ?? false} onChange={(event) => change("cableOpening", event.target.checked)} />
        Kabelový otvor
      </label>
      <div className="field">
        <label>Způsob upevnění</label>
        <select
          value={mount.insertionDirection}
          onChange={(event) => change("insertionDirection", event.target.value)}
        >
          <option value="top">Shora</option>
          <option value="front">Zepředu</option>
          <option value="rear">Zezadu</option>
          <option value="left">Zleva</option>
          <option value="right">Zprava</option>
        </select>
      </div>
    </section>
  );
}

export function ElementProperties({
  project,
  element,
  setProject,
  onCreateMount,
}: {
  project: PanelProject;
  element: PanelElement;
  setProject: ProjectSetter;
  onCreateMount: (type: ComponentMountType) => void;
}) {
  const definition = element.componentDefinitionId
    ? componentById(element.componentDefinitionId, project.customComponents)
    : undefined;
  const compatible = definition?.compatibleMountTypes.filter((type) => type !== "custom") ?? [];
  const [mountType, setMountType] = useState<ComponentMountType>(compatible[0] ?? "standoffs");
  const change = (key: keyof PanelElement, value: number | string | boolean) =>
    setProject((current) => ({
      ...current,
      elements: current.elements.map((item) =>
        item.id === element.id ? { ...item, [key]: value } : item,
      ),
    }));
  const mounts = project.mounts.filter((mount) => mount.sourceElementId === element.id);
  return (
    <>
      <div className="field">
        <label>Název</label>
        <input value={element.name} onChange={(event) => change("name", event.target.value)} />
      </div>
      <div className="property-meta">
        <span>{element.category}</span>
        <span>{element.operation === "cutThrough" ? "Průchozí otvor" : "Komponenta"}</span>
      </div>
      <div className="field-row">
        <NumberField label="Pozice X" value={element.x} onChange={(value) => change("x", value)} />
        <NumberField label="Pozice Y" value={element.y} onChange={(value) => change("y", value)} />
      </div>
      {element.feature !== "cutout" && (
        <section className="property-subsection">
          <h3>Výrobní geometrie</h3>
          <div className="property-meta"><span>{element.feature}</span><span>+Z od montážní strany</span></div>
          <div className="field-row">
            <NumberField label="Výška prvku" value={element.featureHeight ?? 5} onChange={(value) => change("featureHeight", value)} />
            <NumberField label="Otvor" value={element.holeDiameter ?? 3.2} onChange={(value) => change("holeDiameter", value)} />
          </div>
          <NumberField label="Rozteč" value={element.spacing ?? 8} onChange={(value) => change("spacing", value)} />
        </section>
      )}
      {element.diameter ? (
        <NumberField label="Průměr" value={element.diameter} onChange={(value) => change("diameter", value)} />
      ) : (
        <div className="field-row">
          <NumberField label="Šířka" value={element.width ?? 10} onChange={(value) => change("width", value)} />
          <NumberField label="Výška" value={element.height ?? 10} onChange={(value) => change("height", value)} />
        </div>
      )}
      <div className="field-row">
        <NumberField label="Natočení" unit="°" value={element.rotation} onChange={(value) => change("rotation", value)} />
        <NumberField
          label="Tolerance"
          value={project.manufacturing.globalClearance}
          onChange={(value) =>
            setProject((current) => ({
              ...current,
              manufacturing: { ...current.manufacturing, globalClearance: value },
            }))
          }
        />
      </div>
      <label className="property-check"><input type="checkbox" checked={element.locked} onChange={(event) => change("locked", event.target.checked)} /> Zamknout prvek</label>
      {element.verificationStatus === "approximate" && (
        <div className="notice"><AlertTriangle size={13} />Rozměry jsou orientační. Před výrobou součástku přeměřte.</div>
      )}
      {compatible.length > 0 && (
        <section className="property-subsection">
          <h3>Montážní otvory a držák</h3>
          <div className="field">
            <label>Typ držáku</label>
            <select value={mountType} onChange={(event) => setMountType(event.target.value as ComponentMountType)}>
              {compatible.map((type) => <option value={type} key={type}>{mountLabels[type]}</option>)}
            </select>
          </div>
          <button className="btn primary wide" onClick={() => onCreateMount(mountType)}>
            <Wrench size={15} /> Vytvořit držák
          </button>
        </section>
      )}
      <section className="property-subsection">
        <h3>Servisní a kabelové zóny</h3>
        <div className="property-meta">
          <span>Servisní: {project.serviceZones.filter((zone) => zone.sourceElementId === element.id).length}</span>
          <span>Kabelové: {project.serviceZones.filter((zone) => zone.sourceElementId === element.id && zone.type.includes("cable")).length}</span>
        </div>
      </section>
      {mounts.map((mount) => <MountProperties key={mount.id} mount={mount} setProject={setProject} />)}
    </>
  );
}

export function PropertiesPanel({
  project,
  setProject,
  selectedId,
  onCreateMount,
  onReplaceProject,
}: {
  project: PanelProject;
  setProject: ProjectSetter;
  selectedId: string | null;
  onCreateMount: (type: ComponentMountType) => void;
  onReplaceProject: (project: PanelProject) => void;
}) {
  const element = project.elements.find((item) => item.id === selectedId);
  return (
    <div className="properties-panel">
      <div className="properties-header">
        <div>
          <span>Inspector</span>
          <strong>{element ? "Vlastnosti prvku" : "Vlastnosti panelu"}</strong>
        </div>
        <Hexagon size={15} />
      </div>
      <div className="properties-scroll" data-testid="properties-scroll">
        {element ? (
          <ElementProperties
            project={project}
            element={element}
            setProject={setProject}
            onCreateMount={onCreateMount}
          />
        ) : (
          <ModeProperties project={project} setProject={setProject} replaceProject={onReplaceProject} />
        )}
      </div>
    </div>
  );
}
