import earcut from "earcut";
import { zipSync, strToU8 } from "fflate";
import type { PanelElement,PanelProject } from "./model";

export type Mesh={vertices:number[][];triangles:number[][]};
export type MeshValidation={watertight:boolean;volume:number;bounds:{min:number[];max:number[]};boundaryEdges:number};
const merge=(parts:Mesh[]):Mesh=>{const vertices:number[][]=[],triangles:number[][]=[];for(const p of parts){const o=vertices.length;vertices.push(...p.vertices);triangles.push(...p.triangles.map(t=>t.map(i=>i+o)))}return{vertices,triangles}};
const roundedRing=(w:number,h:number,r:number,cx=0,cy=0,segments=8):number[][]=>{
  const rr=Math.max(0,Math.min(r,w/2,h/2)),corners=[[w/2-rr,h/2-rr,0],[-w/2+rr,h/2-rr,Math.PI/2],[-w/2+rr,-h/2+rr,Math.PI], [w/2-rr,-h/2+rr,Math.PI*1.5]];
  if(rr===0)return [[cx+w/2,cy+h/2],[cx-w/2,cy+h/2],[cx-w/2,cy-h/2],[cx+w/2,cy-h/2]];
  return corners.flatMap(([x,y,a])=>Array.from({length:segments},(_,i)=>[cx+x+Math.cos(a+i/(segments-1)*Math.PI/2)*rr,cy+y+Math.sin(a+i/(segments-1)*Math.PI/2)*rr]));
};
const cap=(outer:number[][],holes:number[][][],z:number,up:boolean):Mesh=>{
  const rings=[outer,...holes],vertices=rings.flat().map(([x,y])=>[x,y,z]),flat=rings.flat(2),holeIdx:number[]=[];let count=outer.length;holes.forEach(h=>{holeIdx.push(count);count+=h.length});
  const idx=earcut(flat,holeIdx,2),triangles:number[][]=[];for(let i=0;i<idx.length;i+=3)triangles.push(up?[idx[i],idx[i+1],idx[i+2]]:[idx[i],idx[i+2],idx[i+1]]);
  return{vertices,triangles};
};
const side=(ring:number[][],z0:number,z1:number,inward=false):Mesh=>{
  const n=ring.length,vertices=[...ring.map(([x,y])=>[x,y,z0]),...ring.map(([x,y])=>[x,y,z1])],triangles:number[][]=[];
  for(let i=0;i<n;i++){const a=i,b=(i+1)%n;triangles.push(...(inward?[[a,b+n,b],[a,a+n,b+n]]:[[a,b,b+n],[a,b+n,a+n]]))}
  return{vertices,triangles};
};
export function validateMesh(m:Mesh):MeshValidation{
  if(!m.vertices.length||!m.triangles.length)throw new Error("Model neobsahuje geometrii.");
  const key=(v:number[])=>v.map(x=>x.toFixed(5)).join(","),edges=new Map<string,number>();let volume=0;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const v of m.vertices)for(let i=0;i<3;i++){min[i]=Math.min(min[i],v[i]);max[i]=Math.max(max[i],v[i])}
  for(const [ia,ib,ic] of m.triangles){const a=m.vertices[ia],b=m.vertices[ib],c=m.vertices[ic];volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;for(const [u,v] of [[a,b],[b,c],[c,a]]){const ks=[key(u),key(v)].sort().join("|");edges.set(ks,(edges.get(ks)??0)+1)}}
  const boundaryEdges=[...edges.values()].filter(n=>n!==2).length;
  return{watertight:boundaryEdges===0,volume:Math.abs(volume),bounds:{min,max},boundaryEdges};
}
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
  const e=p.enclosure,t=e.wallThickness,b=e.bottomThickness,w=e.dimensionMode==="inner"?e.width+2*t:e.width,h=e.dimensionMode==="inner"?e.height+2*t:e.height,z=e.dimensionMode==="inner"?e.depth+b:e.depth,r=Math.min(e.cornerRadius,w/2,h/2);
  if(w<=2*t||h<=2*t||z<=b)throw new Error("Vnitřní dutina krabičky by zanikla.");
  const outer=roundedRing(w,h,r,w/2,-h/2),inner=roundedRing(w-2*t,h-2*t,Math.max(0,r-t),w/2,-h/2);
  return merge([cap(outer,[],0,false),side(outer,0,z,false),cap(outer,[inner],z,true),side(inner,b,z,true),cap(inner,[],b,true)]);
}
export function createLidMesh(p:PanelProject):Mesh{
  const e=p.enclosure,c=e.lidClearance,t=e.lidThickness,r=e.cornerRadius,w=e.dimensionMode==="inner"?e.width+2*e.wallThickness:e.width,h=e.dimensionMode==="inner"?e.height+2*e.wallThickness:e.height,lipH=e.lidLipHeight;
  const plateOuter=roundedRing(w,h,r,w/2,-h/2),lipOuter=roundedRing(w-2*e.wallThickness-2*c,h-2*e.wallThickness-2*c,Math.max(0,r-e.wallThickness-c),w/2,-h/2);
  const lipInner=roundedRing(w-2*e.wallThickness-2*c-1.6,h-2*e.wallThickness-2*c-1.6,Math.max(0,r-e.wallThickness-c-.8),w/2,-h/2);
  const plate=merge([cap(plateOuter,[],0,false),side(plateOuter,0,t,false),cap(plateOuter,[],t,true)]);
  const lip=merge([cap(lipOuter,[lipInner],-lipH,false),side(lipOuter,-lipH,0,false),side(lipInner,-lipH,0,true)]);
  return merge([plate,lip]);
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
