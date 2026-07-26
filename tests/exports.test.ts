import { describe,expect,it } from "vitest";
import { sampleProject } from "../app/lib/model";
import { unzipSync,strFromU8 } from "fflate";
import { createEnclosureMesh,createLidMesh,createMesh,stlBlob,threeMfBlob } from "../app/lib/geometry";
describe("výrobní exporty",()=>{
  it("vytvoří uzavřenou triangulovanou geometrii",()=>{const m=createMesh(sampleProject());expect(m.vertices.length).toBeGreaterThan(20);expect(m.triangles.length).toBeGreaterThan(20)});
  it("vytvoří binární STL s korektním počtem trojúhelníků",async()=>{const p=sampleProject(),m=createMesh(p),b=await stlBlob(p).arrayBuffer();expect(new DataView(b).getUint32(80,true)).toBe(m.triangles.length);expect(b.byteLength).toBe(84+m.triangles.length*50)});
  it("vytvoří ZIP kontejner 3MF",async()=>{const b=new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer());expect(String.fromCharCode(b[0],b[1])).toBe("PK")});
  it("vytvoří dutou krabičku z pěti uzavřených stěn a samostatné víko",()=>{const p=sampleProject(),box=createEnclosureMesh(p),lid=createLidMesh(p);expect(box.triangles.length).toBe(60);expect(lid.triangles.length).toBe(12);expect(box.vertices.some(v=>v[2]===-p.enclosure.depth)).toBe(true);expect(box.vertices.some(v=>v[2]===0)).toBe(true)});
  it("uloží panel, krabičku a víko jako samostatné 3MF objekty",async()=>{const files=unzipSync(new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer())),xml=strFromU8(files["3D/3dmodel.model"]);expect((xml.match(/<object /g)??[]).length).toBe(3);expect(xml).toContain('unit="millimeter"');expect(xml).toContain("Dutá krabička");expect(xml).toContain("Víko")});
});
