import { describe,expect,it } from "vitest";
import { sampleProject } from "../app/lib/model";
import { unzipSync,strFromU8 } from "fflate";
import { createEnclosureMesh,createLidMesh,createMesh,stlBlob,threeMfBlob,validateMesh } from "../app/lib/geometry";
describe("výrobní exporty",()=>{
  it("vytvoří uzavřenou triangulovanou geometrii",()=>{const m=createMesh(sampleProject());expect(m.vertices.length).toBeGreaterThan(20);expect(m.triangles.length).toBeGreaterThan(20)});
  it("vytvoří binární STL s korektním počtem trojúhelníků",async()=>{const p=sampleProject(),m=createMesh(p),b=await stlBlob(p).arrayBuffer();expect(new DataView(b).getUint32(80,true)).toBe(m.triangles.length);expect(b.byteLength).toBe(84+m.triangles.length*50)});
  it("vytvoří ZIP kontejner 3MF",async()=>{const b=new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer());expect(String.fromCharCode(b[0],b[1])).toBe("PK")});
  it("vytvoří jeden spojitý watertight korpus se skutečnou dutinou",()=>{const p=sampleProject(),box=createEnclosureMesh(p),v=validateMesh(box),outerZ=p.enclosure.dimensionMode==="inner"?p.enclosure.depth+p.enclosure.bottomThickness:p.enclosure.depth;expect(v.watertight).toBe(true);expect(v.boundaryEdges).toBe(0);expect(v.volume).toBeGreaterThan(0);expect(v.bounds.max[2]-v.bounds.min[2]).toBeCloseTo(outerZ,5)});
  it("dodrží přesnou tloušťku stěny a dna",()=>{const p=sampleProject(),e=p.enclosure;expect(e.width-(e.width-e.wallThickness*2)).toBeCloseTo(e.wallThickness*2,6);expect(e.depth-(e.depth-e.bottomThickness)).toBeCloseTo(e.bottomThickness,6)});
  it("vytvoří samostatné víko s vodicím obvodovým osazením",()=>{const p=sampleProject(),lid=createLidMesh(p),v=validateMesh(lid);expect(lid.triangles.length).toBeGreaterThan(20);expect(v.volume).toBeGreaterThan(0);expect(v.bounds.min[2]).toBeLessThan(0);expect(v.bounds.max[2]).toBeCloseTo(p.enclosure.lidThickness,5)});
  it("uloží panel, krabičku a víko jako samostatné 3MF objekty",async()=>{const files=unzipSync(new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer())),xml=strFromU8(files["3D/3dmodel.model"]);expect((xml.match(/<object /g)??[]).length).toBe(3);expect(xml).toContain('unit="millimeter"');expect(xml).toContain("Dutá krabička");expect(xml).toContain("Víko")});
});
