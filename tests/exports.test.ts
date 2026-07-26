import { describe,expect,it } from "vitest";
import { unzipSync,strFromU8 } from "fflate";
import { bomRows,createMesh,stlBlob,svgBlob,threeMfBlob,validateMesh } from "../app/lib/geometry";
import { componentMountProject, internalPanelProject, rackPanelProject, sampleProject, templateProject } from "../app/lib/model";
import { validateProject } from "../app/lib/validation";
import { componentLibrary } from "../app/lib/component-library";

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
    expect(svg).toContain('id="POCKETS"');
    expect(svg).toContain('id="ENGRAVING"');
    expect(svg).toContain('id="TEXT"');
    expect(svg).toContain('id="SYMBOLS"');
    expect(svg).toContain('id="DIMENSIONS"');
    expect(svg).toContain('id="CONSTRUCTION"');
    expect(svg).toContain('id="DRILL_POINTS"');
  });

  it("ukládá projekt ve verzi čistého panelového schématu",()=>{
    const project=sampleProject();
    expect(project.mounts).toEqual([]);
    expect(project.serviceZones).toEqual([]);
    expect(project.customComponents).toEqual([]);
    expect(sampleProject().version).toBe(7);
  });

  it("má samostatné a validní výchozí projekty všech designerů",()=>{
    const projects=[internalPanelProject(),componentMountProject(),rackPanelProject(),templateProject()];
    expect(projects.map(project=>project.projectType)).toEqual(["internalPanel","componentMount","rackPanel","template"]);
    for(const project of projects){
      expect(project.version).toBe(7);
      expect(project.elements.length).toBeGreaterThan(0);
      expect(validateProject(project)).toEqual([]);
    }
  });

  it("vrtací šablona drží přesnou rozteč a SVG osy v milimetrech",async()=>{
    const project=templateProject();
    const holes=project.elements.filter(item=>item.name.includes("Vrtací otvor"));
    const xs=[...new Set(holes.map(item=>item.x))].sort((a,b)=>a-b);
    const ys=[...new Set(holes.map(item=>item.y))].sort((a,b)=>a-b);
    expect(xs[1]-xs[0]).toBe(120);
    expect(ys[1]-ys[0]).toBe(30);
    const svg=await svgBlob(project).text();
    expect(svg).toContain('width="160mm"');
    expect(svg).toContain('height="60mm"');
    expect(svg).toContain('stroke-dasharray="2 1"');
  });

  it("rack presety vytvářejí 2U a šest modulů DIN",()=>{
    expect(rackPanelProject("rack19").panel.height).toBeCloseTo(88.1,5);
    expect(rackPanelProject("dinCover").panel.width).toBe(108);
  });

  it("má datově řízenou knihovnu s unikátními ID a platnými rozměry",()=>{
    expect(componentLibrary.length).toBeGreaterThanOrEqual(60);
    expect(new Set(componentLibrary.map(item=>item.id)).size).toBe(componentLibrary.length);
    for(const item of componentLibrary){
      expect(item.compatibleMountTypes.length).toBeGreaterThan(0);
      if(item.cutout){
        expect(item.cutout.defaultClearance).toBeGreaterThanOrEqual(0);
        expect(item.cutout.diameter??item.cutout.width).toBeGreaterThan(0);
      }
      if(item.pcb){
        expect(item.pcb.width).toBeGreaterThan(0);
        expect(item.pcb.height).toBeGreaterThan(0);
        for(const hole of item.mountingHoles??[]){
          expect(hole.x).toBeGreaterThanOrEqual(0);
          expect(hole.y).toBeGreaterThanOrEqual(0);
          expect(hole.x).toBeLessThanOrEqual(item.pcb.width);
          expect(hole.y).toBeLessThanOrEqual(item.pcb.height);
        }
      }
    }
  });

  it("vytvoří seskupený kusovník komponent",()=>{
    const rows=bomRows(sampleProject());
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.reduce((sum,row)=>sum+row.quantity,0)).toBe(sampleProject().elements.length);
  });
});
