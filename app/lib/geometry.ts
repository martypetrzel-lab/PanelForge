import earcut from "earcut";
import { zipSync, strToU8 } from "fflate";
import type { PanelElement,PanelProject } from "./model";

export type Mesh={vertices:number[][];triangles:number[][]};
const cuboid=(x:number,y:number,z:number,w:number,h:number,d:number):Mesh=>{
  const vertices=[[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z],[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]];
  const triangles=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  return {vertices,triangles};
};
const merge=(parts:Mesh[]):Mesh=>{const vertices:number[][]=[],triangles:number[][]=[];for(const p of parts){const o=vertices.length;vertices.push(...p.vertices);triangles.push(...p.triangles.map(t=>t.map(i=>i+o)))}return{vertices,triangles}};
const ring=(e:PanelElement,clearance:number):number[][]=>{
  if(e.shape==="circle"){
    const r=(e.diameter??10)/2+clearance/2,n=32;
    return Array.from({length:n},(_,i)=>[e.x+Math.cos(-i/n*Math.PI*2)*r,e.y+Math.sin(-i/n*Math.PI*2)*r]);
  }
  const w=(e.width??10)+clearance,h=(e.height??10)+clearance;
  return [[e.x-w/2,e.y-h/2],[e.x-w/2,e.y+h/2],[e.x+w/2,e.y+h/2],[e.x+w/2,e.y-h/2]];
};
export function createMesh(p:PanelProject):Mesh{
  const outer=[[0,0],[0,p.panel.height],[p.panel.width,p.panel.height],[p.panel.width,0]];
  const holes=p.elements.filter(e=>!e.hidden&&e.operation==="cutThrough").map(e=>ring(e,p.manufacturing.applyClearanceToCutouts?p.manufacturing.globalClearance:0));
  const rings=[outer,...holes],flat=rings.flat(2); const holeIdx:number[]=[];let n=outer.length; holes.forEach(h=>{holeIdx.push(n);n+=h.length});
  const top=earcut(flat,holeIdx,2),verts2=rings.flat(),t=p.panel.thickness;
  const vertices=[...verts2.map(([x,y])=>[x,-y,0]),...verts2.map(([x,y])=>[x,-y,t])];
  const triangles:number[][]=[];
  for(let i=0;i<top.length;i+=3){triangles.push([top[i],top[i+2],top[i+1]]);triangles.push([top[i]+n,top[i+1]+n,top[i+2]+n]);}
  let off=0;for(const r of rings){for(let i=0;i<r.length;i++){const a=off+i,b=off+(i+1)%r.length;triangles.push([a,b,b+n],[a,b+n,a+n]);}off+=r.length}
  return {vertices,triangles};
}
export function createEnclosureMesh(p:PanelProject):Mesh{
  const e=p.enclosure,w=e.width,h=e.height,d=e.depth,t=e.wallThickness,b=e.bottomThickness;
  return merge([
    cuboid(0,-h,-d,w,h,b),
    cuboid(0,-h,-d+b,t,h,d-b),
    cuboid(w-t,-h,-d+b,t,h,d-b),
    cuboid(t,-h,-d+b,w-2*t,t,d-b),
    cuboid(t,-t,-d+b,w-2*t,t,d-b),
  ]);
}
export function createLidMesh(p:PanelProject):Mesh{
  const e=p.enclosure,c=e.lidClearance;
  return cuboid(c,-e.height+c,p.panel.thickness+1,e.width-2*c,e.height-2*c,e.lidThickness);
}
const normal=(a:number[],b:number[],c:number[])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);const q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...q)||1;return q.map(x=>x/l)};
export function meshStlBlob(m:Mesh){
  const buf=new ArrayBuffer(84+m.triangles.length*50),view=new DataView(buf);new Uint8Array(buf).set(new TextEncoder().encode("PanelForge binary STL"));view.setUint32(80,m.triangles.length,true);let o=84;
  for(const tri of m.triangles){const [a,b,c]=tri.map(i=>m.vertices[i]),nn=normal(a,b,c);for(const vec of [nn,a,b,c])for(const x of vec){view.setFloat32(o,x,true);o+=4}view.setUint16(o,0,true);o+=2}
  return new Blob([buf],{type:"model/stl"});
}
export function stlBlob(p:PanelProject,part:"panel"|"enclosure"|"lid"="panel"){return meshStlBlob(part==="panel"?createMesh(p):part==="enclosure"?createEnclosureMesh(p):createLidMesh(p))}
export function threeMfBlob(p:PanelProject){
  const parts:[string,Mesh][]=[["Přední panel",createMesh(p)]];
  if(p.enclosure?.enabled)parts.push(["Dutá krabička",createEnclosureMesh(p)],["Víko",createLidMesh(p)]);
  const objects=parts.map(([name,m],i)=>`<object id="${i+1}" name="${name}" type="model"><mesh><vertices>${m.vertices.map(v=>`<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join("")}</vertices><triangles>${m.triangles.map(v=>`<triangle v1="${v[0]}" v2="${v[1]}" v3="${v[2]}"/>`).join("")}</triangles></mesh></object>`).join("");
  const build=parts.map((_,i)=>`<item objectid="${i+1}"/>`).join("");
  const model=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="cs-CZ" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${escapeXml(p.name)}</metadata><metadata name="Application">PanelForge</metadata><metadata name="ProjectVersion">${p.version}</metadata><resources>${objects}</resources><build>${build}</build></model>`;
  const types=`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`;
  const rels=`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return new Blob([zipSync({"[Content_Types].xml":strToU8(types),"_rels/.rels":strToU8(rels),"3D/3dmodel.model":strToU8(model)})],{type:"model/3mf"});
}
const escapeXml=(s:string)=>s.replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"}[c]!));
export function svgBlob(p:PanelProject){
  const cuts=p.elements.filter(e=>!e.hidden).map(e=>e.shape==="circle"?`<circle cx="${e.x}" cy="${e.y}" r="${(e.diameter??10)/2}" />`:`<rect x="${e.x-(e.width??10)/2}" y="${e.y-(e.height??10)/2}" width="${e.width??10}" height="${e.height??10}" rx="${e.shape==="roundedRectangle"?2:0}" />`).join("");
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${p.panel.width}mm" height="${p.panel.height}mm" viewBox="0 0 ${p.panel.width} ${p.panel.height}"><g id="PANEL_OUTLINE" fill="none" stroke="#000" stroke-width=".2"><rect x=".1" y=".1" width="${p.panel.width-.2}" height="${p.panel.height-.2}" rx="${p.panel.cornerRadius}"/></g><g id="CUTOUTS" fill="none" stroke="#f00" stroke-width=".2">${cuts}</g><g id="ENGRAVING"/><g id="DIMENSIONS"/></svg>`],{type:"image/svg+xml"});
}
export const download=(blob:Blob,name:string)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
