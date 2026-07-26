import { describe,expect,it } from "vitest";
import { unzipSync,strFromU8 } from "fflate";
import { createMesh,stlBlob,svgBlob,threeMfBlob,validateMesh } from "../app/lib/geometry";
import { sampleProject } from "../app/lib/model";

describe("výrobní exporty panelu",()=>{
  it("vytvoří uzavřenou triangulovanou geometrii",()=>{
    const mesh=createMesh(sampleProject()),validation=validateMesh(mesh);
    expect(mesh.vertices.length).toBeGreaterThan(20);
    expect(mesh.triangles.length).toBeGreaterThan(20);
    expect(validation.watertight).toBe(true);
    expect(validation.boundaryEdges).toBe(0);
    expect(validation.volume).toBeGreaterThan(0);
  });

  it("vytvoří binární STL s korektním počtem trojúhelníků",async()=>{
    const project=sampleProject(),mesh=createMesh(project),buffer=await stlBlob(project).arrayBuffer();
    expect(new DataView(buffer).getUint32(80,true)).toBe(mesh.triangles.length);
    expect(buffer.byteLength).toBe(84+mesh.triangles.length*50);
  });

  it("uloží jediný panel do 3MF v milimetrech",async()=>{
    const files=unzipSync(new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer()));
    const xml=strFromU8(files["3D/3dmodel.model"]);
    expect((xml.match(/<object /g)??[]).length).toBe(1);
    expect(xml).toContain('unit="millimeter"');
    expect(xml).toContain("PanelForge");
  });

  it("vytvoří SVG s obrysem, výřezy a výrobními vrstvami",async()=>{
    const svg=await svgBlob(sampleProject()).text();
    expect(svg).toContain('id="PANEL_OUTLINE"');
    expect(svg).toContain('id="CUTOUTS"');
    expect(svg).toContain('id="ENGRAVING"');
    expect(svg).toContain('id="DIMENSIONS"');
    expect(svg).toContain('id="CONSTRUCTION"');
    expect(svg).toContain('id="DRILL_POINTS"');
  });

  it("ukládá projekt ve verzi čistého panelového schématu",()=>{
    const project=sampleProject();
    expect(Object.keys(project).sort()).toEqual(["createdAt","editor","elements","id","manufacturing","name","panel","projectType","updatedAt","version"].sort());
    expect(sampleProject().version).toBe(5);
  });
});
