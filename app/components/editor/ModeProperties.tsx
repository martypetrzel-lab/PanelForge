"use client";

import { Box, Component, Ruler, ServerCog } from "lucide-react";
import {
  rackPanelProject,
  templateProject,
  type PanelProject,
  type RackSubmode,
  type TemplateKind,
} from "../../lib/model";
import type { ProjectSetter } from "./types";
import { PanelProperties } from "./PropertiesPanel";
import { RACK_19 } from "../../lib/standards";

const rackLabels: Record<RackSubmode, string> = {
  rack19: "19″ Rack Panel",
  dinCover: "DIN Front Cover",
  dinMounting: "DIN Mounting Panel",
  dinLayout: "DIN Component Layout",
};

const templateLabels: Record<TemplateKind, string> = {
  drilling: "Vrtací šablona",
  spacing: "Šablona roztečí",
  fan: "Ventilátor 120 mm",
  connector: "Šablona konektoru",
  pcb: "Šablona PCB",
  wall: "Montáž na stěnu",
  handles: "Šablona úchytek",
  custom: "Vlastní šablona",
};

export function ModeProperties({
  project,
  setProject,
  replaceProject,
}: {
  project: PanelProject;
  setProject: ProjectSetter;
  replaceProject: (project: PanelProject) => void;
}) {
  if (project.projectType === "frontPanel") return <PanelProperties project={project} setProject={setProject} />;

  if (project.projectType === "internalPanel") {
    const settings = project.modeSettings.internal;
    return (
      <>
        <div className="mode-card"><Box size={17} /><div><b>Montážní strana</b><span>Zadní strana · +Z od panelu</span></div></div>
        <div className="field">
          <label>Technický pohled</label>
          <select
            aria-label="Technický pohled"
            value={settings.camera}
            onChange={(event) => {
              const camera = event.currentTarget.value as "front" | "rear" | "side";
              setProject((current) => ({
                ...current,
                modeSettings: { ...current.modeSettings, internal: { ...current.modeSettings.internal, camera } },
              }));
            }}
          >
            <option value="front">Zepředu</option>
            <option value="rear">Zezadu</option>
            <option value="side">Boční pohled</option>
          </select>
        </div>
        <label className="property-check">
          <input
            type="checkbox"
            checked={settings.envelopesVisible}
            onChange={(event) => setProject((current) => ({
              ...current,
              modeSettings: { ...current.modeSettings, internal: { ...current.modeSettings.internal, envelopesVisible: event.target.checked } },
            }))}
          />
          Prostorové obálky komponent
        </label>
        <div className="mode-summary">
          <span>Komponenty <b>{project.elements.filter((item) => item.componentDefinitionId).length}</b></span>
          <span>Držáky <b>{project.mounts.length}</b></span>
          <span>Servisní zóny <b>{project.serviceZones.length}</b></span>
        </div>
        <PanelProperties project={project} setProject={setProject} />
      </>
    );
  }

  if (project.projectType === "componentMount") {
    return (
      <>
        <div className="mode-card"><Component size={17} /><div><b>Průvodce držákem</b><span>Vyberte komponentu v ploše a zvolte „Vytvořit držák“.</span></div></div>
        <div className="notice success">Aktivní typy: sloupky, platforma, snap-fit, kolejničky, kapsa a samostatný rámeček.</div>
        <div className="mode-summary">
          <span>Komponenty <b>{project.elements.length}</b></span>
          <span>Tisknutelné díly <b>{1 + project.mounts.filter((item) => !item.integrated).length}</b></span>
        </div>
        <PanelProperties project={project} setProject={setProject} />
      </>
    );
  }

  if (project.projectType === "rackPanel") {
    const active = project.modeSettings.rack.submode;
    return (
      <>
        <div className="mode-card"><ServerCog size={17} /><div><b>{rackLabels[active]}</b><span>Aktivní standard a jeho výrobní preset.</span></div></div>
        <div className="preset-grid">
          {(Object.keys(rackLabels) as RackSubmode[]).map((submode) => (
            <button
              key={submode}
              className={`btn ${active === submode ? "primary" : ""}`}
              onClick={() => replaceProject(rackPanelProject(submode))}
            >
              {rackLabels[submode]}
            </button>
          ))}
        </div>
        {active === "rack19" && (
          <div className="field">
            <label>Výška racku</label>
            <select
              aria-label="Výška racku"
              value={project.modeSettings.rack.rackUnits}
              onChange={(event) => {
                const units = Number(event.currentTarget.value);
                replaceProject(rackPanelProject("rack19", units));
              }}
            >
              {[1, 2, 3, 4, 5, 6].map((units) => <option key={units} value={units}>{units}U</option>)}
            </select>
          </div>
        )}
        {active === "rack19" && (
          <div className="field">
            <label>Šířka racku</label>
            <select
              aria-label="Šířka racku"
              value={project.modeSettings.rack.widthPreset}
              onChange={(event) => {
                const widthPreset = event.currentTarget.value as "full" | "half" | "custom";
                const nextWidth = widthPreset === "full" ? RACK_19.fullWidth : widthPreset === "half" ? RACK_19.halfWidth : project.panel.width;
                setProject((current) => {
                  const oldWidth = current.panel.width;
                  return {
                    ...current,
                    panel: { ...current.panel, width: nextWidth },
                    modeSettings: { ...current.modeSettings, rack: { ...current.modeSettings.rack, widthPreset } },
                    elements: current.elements.map((item) => ({
                      ...item,
                      x: item.name === "EIA-310 rack otvor"
                        ? (item.x < oldWidth / 2 ? RACK_19.earHoleX : nextWidth - RACK_19.earHoleX)
                        : item.x / oldWidth * nextWidth,
                    })),
                  };
                });
              }}
            >
              <option value="full">Plná šířka 19″</option>
              <option value="half">Poloviční šířka</option>
              <option value="custom">Vlastní šířka</option>
            </select>
          </div>
        )}
        {active === "dinCover" && <div className="notice">6 modulů × 18 mm = 108 mm.</div>}
        <PanelProperties project={project} setProject={setProject} />
      </>
    );
  }

  const active = project.modeSettings.template.kind;
  return (
    <>
      <div className="mode-card"><Ruler size={17} /><div><b>{templateLabels[active]}</b><span>Výrobní šablona, nikoli čelní panel.</span></div></div>
      <div className="preset-grid">
        {(["drilling", "fan"] as TemplateKind[]).map((kind) => (
          <button
            key={kind}
            className={`btn ${active === kind ? "primary" : ""}`}
            onClick={() => replaceProject(templateProject(kind))}
          >
            {templateLabels[kind]}
          </button>
        ))}
      </div>
      <div className="field-row">
        <div className="field"><label>Rozteč X <span>mm</span></label><input readOnly value={project.modeSettings.template.spacingX} /></div>
        <div className="field"><label>Rozteč Y <span>mm</span></label><input readOnly value={project.modeSettings.template.spacingY} /></div>
      </div>
      <div className="notice success">SVG obsahuje osy, výrobní vrstvy a rozměry v milimetrech.</div>
      <PanelProperties project={project} setProject={setProject} />
    </>
  );
}
