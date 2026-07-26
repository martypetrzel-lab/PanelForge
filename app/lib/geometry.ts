import earcut from "earcut";
import { zipSync, strToU8 } from "fflate";
import type { PanelElement,PanelProject } from "./model";

export type Mesh={vertices:number[][];triangles:number[][]};
export type MeshValidation={watertight:boolean;volume:number;bounds:{min:number[];max:number[]};boundaryEdges:number};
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
const normal=(a:number[],b:number[],c:number[])=>{const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);const q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...q)||1;return q.map(x=>x/l)};
export function meshStlBlob(m:Mesh){
  const buf=new ArrayBuffer(84+m.triangles.length*50),view=new DataView(buf);new Uint8Array(buf).set(new TextEncoder().encode("PanelForge binary STL"));view.setUint32(80,m.triangles.length,true);let o=84;
  for(const tri of m.triangles){const [a,b,c]=tri.map(i=>m.vertices[i]),nn=normal(a,b,c);for(const vec of [nn,a,b,c])for(const x of vec){view.setFloat32(o,x,true);o+=4}view.setUint16(o,0,true);o+=2}
  return new Blob([buf],{type:"model/stl"});
}
export function stlBlob(p:PanelProject){return meshStlBlob(createMesh(p))}
export function threeMfBlob(p:PanelProject){
  const parts:[string,Mesh][]=[["Přední panel",createMesh(p)]];
  const objects=parts.map(([name,m],i)=>`<object id="${i+1}" name="${name}" type="model"><mesh><vertices>${m.vertices.map(v=>`<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join("")}</vertices><triangles>${m.triangles.map(v=>`<triangle v1="${v[0]}" v2="${v[1]}" v3="${v[2]}"/>`).join("")}</triangles></mesh></object>`).join("");
  const build=parts.map((_,i)=>`<item objectid="${i+1}"/>`).join("");
  const model=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="cs-CZ" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${escapeXml(p.name)}</metadata><metadata name="Application">PanelForge</metadata><metadata name="ProjectVersion">${p.version}</metadata><resources>${objects}</resources><build>${build}</build></model>`;
  const types=`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`;
  const rels=`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`;
  return new Blob([zipSync({"[Content_Types].xml":strToU8(types),"_rels/.rels":strToU8(rels),"3D/3dmodel.model":strToU8(model)})],{type:"model/3mf"});
}
const escapeXml=(s:string)=>s.replace(/[<>&'"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;","'":"&apos;",'"':"&quot;"}[c]!));
export function svgBlob(p:PanelProject){
  const shape=(e:PanelElement)=>e.shape==="circle"?`<circle cx="${e.x}" cy="${e.y}" r="${(e.diameter??10)/2}" />`:`<rect x="${e.x-(e.width??10)/2}" y="${e.y-(e.height??10)/2}" width="${e.width??10}" height="${e.height??10}" rx="${e.shape==="roundedRectangle"?2:0}" />`;
  const cuts=p.elements.filter(e=>!e.hidden&&e.operation==="cutThrough").map(shape).join(""),pockets=p.elements.filter(e=>!e.hidden&&e.operation==="pocketFront").map(shape).join("");
  const drills=p.elements.filter(e=>!e.hidden&&e.holeDiameter).map(e=>`<circle cx="${e.x}" cy="${e.y}" r="${e.holeDiameter!/2}"/>`).join("");
  const construction=p.constructionGeometry.filter(item=>!item.hidden).map(item=>{
    if(item.type==="horizontal")return `<line x1="${item.x}" y1="${item.y}" x2="${item.x+(item.width??p.panel.width)}" y2="${item.y}"/>`;
    if(item.type==="vertical")return `<line x1="${item.x}" y1="${item.y}" x2="${item.x}" y2="${item.y+(item.height??p.panel.height)}"/>`;
    if(item.type==="circle")return `<circle cx="${item.x}" cy="${item.y}" r="${(item.width??10)/2}"/>`;
    return `<circle cx="${item.x}" cy="${item.y}" r="1"/>`;
  }).join("");
  const labels=p.elements.filter(e=>!e.hidden&&e.feature==="label").map(e=>`<text x="${e.x}" y="${e.y}" text-anchor="middle" font-size="${e.height??5}">${escapeXml(e.name)}</text>`).join("");
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${p.panel.width}mm" height="${p.panel.height}mm" viewBox="0 0 ${p.panel.width} ${p.panel.height}"><g id="PANEL_OUTLINE" fill="none" stroke="#000" stroke-width=".2"><rect x=".1" y=".1" width="${p.panel.width-.2}" height="${p.panel.height-.2}" rx="${p.panel.cornerRadius}"/></g><g id="CUTOUTS" fill="none" stroke="#f00" stroke-width=".2">${cuts}</g><g id="POCKETS" fill="none" stroke="#f90" stroke-width=".2">${pockets}</g><g id="ENGRAVING"/><g id="TEXT" fill="#000">${labels}</g><g id="SYMBOLS"/><g id="DIMENSIONS"/><g id="CONSTRUCTION" fill="none" stroke="#00f" stroke-width=".12" stroke-dasharray="2 1">${construction}</g><g id="DRILL_POINTS" fill="none" stroke="#00f" stroke-width=".15">${drills}</g></svg>`],{type:"image/svg+xml"});
}
export function bomRows(p:PanelProject){
  const rows=new Map<string,{name:string;category:string;quantity:number;kind:string}>();
  for(const element of p.elements){const key=`component:${element.componentDefinitionId??element.name}`,current=rows.get(key);if(current)current.quantity++;else rows.set(key,{name:element.name,category:element.category,quantity:1,kind:"komponenta"})}
  for(const mount of p.mounts){const key=`mount:${mount.type}`,current=rows.get(key);if(current)current.quantity++;else rows.set(key,{name:mount.name.split(" · ")[0],category:"Držáky",quantity:1,kind:mount.integrated?"integrovaný držák":"samostatný díl"})}
  return [...rows.values()];
}
export function bomJsonBlob(p:PanelProject){return new Blob([JSON.stringify({project:p.name,generatedAt:new Date().toISOString(),items:bomRows(p)},null,2)],{type:"application/json"})}
export function bomCsvBlob(p:PanelProject){
  const rows=bomRows(p),quote=(value:string|number)=>`"${String(value).replaceAll('"','""')}"`;
  const csv=[["Název","Kategorie","Počet","Typ"].map(quote).join(","),...rows.map(row=>[row.name,row.category,row.quantity,row.kind].map(quote).join(","))].join("\r\n");
  return new Blob([csv],{type:"text/csv;charset=utf-8"});
}
export const download=(blob:Blob,name:string)=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
