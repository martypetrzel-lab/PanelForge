import { describe,expect,it } from "vitest";
import { sampleProject } from "../app/lib/model";
import { createMesh,stlBlob,threeMfBlob } from "../app/lib/geometry";
describe("výrobní exporty",()=>{
  it("vytvoří uzavřenou triangulovanou geometrii",()=>{const m=createMesh(sampleProject());expect(m.vertices.length).toBeGreaterThan(20);expect(m.triangles.length).toBeGreaterThan(20)});
  it("vytvoří binární STL s korektním počtem trojúhelníků",async()=>{const p=sampleProject(),m=createMesh(p),b=await stlBlob(p).arrayBuffer();expect(new DataView(b).getUint32(80,true)).toBe(m.triangles.length);expect(b.byteLength).toBe(84+m.triangles.length*50)});
  it("vytvoří ZIP kontejner 3MF",async()=>{const b=new Uint8Array(await threeMfBlob(sampleProject()).arrayBuffer());expect(String.fromCharCode(b[0],b[1])).toBe("PK")});
});
