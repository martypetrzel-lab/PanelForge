/** Centralized manufacturing presets.
 * Rack dimensions follow EIA-310 conventions: 19 in = 482.6 mm, 1U = 44.45 mm.
 * DIN module pitch follows IEC modular equipment convention: 18 mm.
 */
export const RACK_19 = {
  fullWidth: 482.6,
  halfWidth: 241.3,
  unitPitch: 44.45,
  panelGap: 0.8,
  earHoleDiameter: 7,
  earHoleX: 7.5,
  oneUnitHoleY: [6.35, 22.225, 38.1],
} as const;

export const DIN = {
  modulePitch: 18,
  railProfile: 35,
} as const;

export const rackPanelHeight = (units: number) => units * RACK_19.unitPitch - RACK_19.panelGap;
export const rackHoleYs = (units: number) =>
  Array.from({ length: units }, (_, unit) =>
    RACK_19.oneUnitHoleY.map((offset) => unit * RACK_19.unitPitch + offset),
  ).flat();
