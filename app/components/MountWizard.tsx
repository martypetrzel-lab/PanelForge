"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { ComponentMountType } from "../lib/component-library";
import type { PanelElement } from "../lib/model";

export type MountWizardSettings = {
  type: ComponentMountType;
  clearance: number;
  mountHeight: number;
  wallThickness: number;
  holeDiameter: number;
  insertionDirection: "front" | "rear" | "left" | "right" | "top";
  removalDirection: "front" | "rear" | "left" | "right" | "top";
  ribCount: number;
  cableOpening: boolean;
};

const labels: Record<ComponentMountType, string> = {
  standoffs: "PCB sloupky",
  snapFit: "Zacvakávací držák",
  slideRails: "Zasouvací kolejničky",
  raisedPlatform: "Vystouplá platforma",
  recessedPocket: "Zapuštěná kapsa",
  retainingFrame: "Přítlačný rámeček",
  edgeClips: "Rohové klipy",
  dinClip: "DIN klip",
  custom: "Vlastní",
};

export function MountWizard({
  source,
  initialType,
  close,
  confirmMount,
}: {
  source: PanelElement;
  initialType: ComponentMountType;
  close: () => void;
  confirmMount: (settings: MountWizardSettings) => void;
}) {
  const [type, setType] = useState(initialType);
  const [clearance, setClearance] = useState(0.3);
  const [mountHeight, setMountHeight] = useState(8);
  const [wallThickness, setWallThickness] = useState(2);
  const [holeDiameter, setHoleDiameter] = useState(2.6);
  const [insertionDirection, setInsertionDirection] = useState<MountWizardSettings["insertionDirection"]>("top");
  const [removalDirection, setRemovalDirection] = useState<MountWizardSettings["removalDirection"]>("top");
  const [ribCount, setRibCount] = useState(4);
  const [cableOpening, setCableOpening] = useState(false);
  const errors = [
    clearance <= 0 ? "Vůle musí být kladná." : "",
    mountHeight <= 0 ? "Výška nad panelem musí být kladná." : "",
    wallThickness < 1.2 ? "Stěna nebo pružná packa musí mít alespoň 1,2 mm." : "",
    holeDiameter <= 0 ? "Otvor šroubu musí být kladný." : "",
  ].filter(Boolean);
  const directions = [["top", "Shora"], ["front", "Zepředu"], ["rear", "Zezadu"], ["left", "Zleva"], ["right", "Zprava"]] as const;
  return (
    <div className="modal-backdrop">
      <div className="modal mount-wizard" role="dialog" aria-label="Průvodce vytvořením držáku">
        <div className="modal-head">
          <div><h2>Vytvořit držák</h2><p>Komponenta: {source.name} · {source.width ?? source.diameter} × {source.height ?? source.diameter} mm</p></div>
          <button className="btn icon" onClick={close} aria-label="Zavřít"><X size={16} /></button>
        </div>
        <ol className="wizard-steps">
          <li className="done">Komponenta</li><li className="active">Typ a vložení</li><li>Geometrie</li><li>Validace</li>
        </ol>
        <div className="field-row">
          <div className="field"><label>Typ držáku</label><select aria-label="Typ držáku" value={type} onChange={(event) => setType(event.target.value as ComponentMountType)}>
            {(["standoffs", "raisedPlatform", "snapFit", "slideRails", "recessedPocket", "retainingFrame"] as ComponentMountType[]).map((item) => <option key={item} value={item}>{labels[item]}</option>)}
          </select></div>
          <div className="field"><label>Způsob upevnění</label><input readOnly value={type === "standoffs" ? "Šrouby" : type === "snapFit" ? "Pružné západky" : "Integrovaná geometrie"} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Vložení</label><select aria-label="Způsob vložení" value={insertionDirection} onChange={(event) => setInsertionDirection(event.target.value as MountWizardSettings["insertionDirection"])}>{directions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
          <div className="field"><label>Vyjmutí</label><select aria-label="Způsob vyjmutí" value={removalDirection} onChange={(event) => setRemovalDirection(event.target.value as MountWizardSettings["removalDirection"])}>{directions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Vůle <span>mm</span></label><input aria-label="Vůle" type="number" step=".1" value={clearance} onChange={(event) => setClearance(Number(event.target.value))} /></div>
          <div className="field"><label>Výška nad panelem <span>mm</span></label><input aria-label="Výška nad panelem" type="number" step=".1" value={mountHeight} onChange={(event) => setMountHeight(Number(event.target.value))} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Tloušťka stěny <span>mm</span></label><input aria-label="Tloušťka stěny" type="number" step=".1" value={wallThickness} onChange={(event) => setWallThickness(Number(event.target.value))} /></div>
          <div className="field"><label>Otvor šroubu <span>mm</span></label><input aria-label="Otvor šroubu" type="number" step=".1" value={holeDiameter} onChange={(event) => setHoleDiameter(Number(event.target.value))} /></div>
        </div>
        <div className="field-row">
          <div className="field"><label>Výztužná žebra</label><input aria-label="Počet výztužných žeber" type="number" min="0" value={ribCount} onChange={(event) => setRibCount(Number(event.target.value))} /></div>
          <label className="property-check"><input type="checkbox" checked={cableOpening} onChange={(event) => setCableOpening(event.target.checked)} /> Kabelový otvor a servisní přístup</label>
        </div>
        <div className={`notice ${errors.length ? "" : "success"}`}>{errors.length ? errors.join(" ") : "Geometrie prošla vstupní validací a lze ji vytvořit."}</div>
        <div className="modal-actions">
          <button className="btn" onClick={close}>Zrušit</button>
          <button className="btn primary" disabled={errors.length > 0} onClick={() => confirmMount({ type, clearance, mountHeight, wallThickness, holeDiameter, insertionDirection, removalDirection, ribCount, cableOpening })}>Potvrdit vytvoření</button>
        </div>
      </div>
    </div>
  );
}
