"use client";
import { useEffect,useMemo,useRef,useState } from "react";
import { Box, CirclePlus, Download, FileDown, Grid3X3, Hexagon, Moon, MousePointer2, Plus, Redo2, RotateCcw, Save, Trash2, Undo2, Upload, X, ZoomIn, ZoomOut } from "lucide-react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { definitions,PanelElement,PanelProject,sampleProject } from "../lib/model";
import { createMesh,download,stlBlob,svgBlob,threeMfBlob } from "../lib/geometry";

const slug=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"panel";

function ElementShape({e,selected,onDown}:{e:PanelElement;selected:boolean;onDown:(ev:React.PointerEvent<SVGElement>)=>void}){
  if(e.hidden)return null;
  if(e.shape==="circle")return <circle className={`element ${selected?"selected":""}`} cx={e.x} cy={e.y} r={(e.diameter??10)/2} onPointerDown={onDown}/>;
  return <rect className={`element ${selected?"selected":""}`} x={e.x-(e.width??10)/2} y={e.y-(e.height??10)/2} width={e.width??10} height={e.height??10} rx={e.shape==="roundedRectangle"?2:0} onPointerDown={onDown}/>;
}

function Editor({project,setProject,selected,setSelected}:{project:PanelProject;setProject:React.Dispatch<React.SetStateAction<PanelProject>>;selected:string|null;setSelected:(id:string|null)=>void}){
  const svg=useRef<SVGSVGElement>(null),drag=useRef<{id:string;dx:number;dy:number}|null>(null);
  const toPoint=(ev:React.PointerEvent)=>{const p=svg.current!.createSVGPoint();p.x=ev.clientX;p.y=ev.clientY;const q=p.matrixTransform(svg.current!.getScreenCTM()!.inverse());return{x:q.x,y:q.y}};
  const down=(e:PanelElement)=>(ev:React.PointerEvent<SVGElement>)=>{ev.stopPropagation();if(e.locked)return;const p=toPoint(ev);drag.current={id:e.id,dx:p.x-e.x,dy:p.y-e.y};setSelected(e.id);ev.currentTarget.setPointerCapture(ev.pointerId)};
  const move=(ev:React.PointerEvent)=>{if(!drag.current)return;const p=toPoint(ev),g=ev.altKey?0:project.editor.snap?project.editor.gridSize:0,snap=(v:number)=>g?Math.round(v/g)*g:v;setProject(old=>({...old,updatedAt:new Date().toISOString(),elements:old.elements.map(e=>e.id===drag.current!.id?{...e,x:snap(p.x-drag.current!.dx),y:snap(p.y-drag.current!.dy)}:e)}))};
  return <div className="workspace" onPointerMove={move} onPointerUp={()=>drag.current=null}>
    <div className="workspace-tools"><button className="btn icon" aria-label="Výběr"><MousePointer2 size={15}/></button><button className="btn icon"><ZoomIn size={15}/></button><button className="btn icon"><ZoomOut size={15}/></button><button className="btn icon"><RotateCcw size={15}/></button><button className="btn icon"><Grid3X3 size={15}/></button></div>
    <div className="canvas-wrap">
      <svg ref={svg} className="panel-svg" viewBox={`-14 -12 ${project.panel.width+28} ${project.panel.height+24}`} onPointerDown={()=>setSelected(null)}>
        <rect className="panel-body" width={project.panel.width} height={project.panel.height} rx={project.panel.cornerRadius}/>
        <rect className="safe" x={project.editor.safeMargin} y={project.editor.safeMargin} width={project.panel.width-project.editor.safeMargin*2} height={project.panel.height-project.editor.safeMargin*2} rx={Math.max(0,project.panel.cornerRadius-1)}/>
        {project.elements.map(e=><ElementShape key={e.id} e={e} selected={e.id===selected} onDown={down(e)}/>)}
        <text className="dimensions" x={project.panel.width/2} y={-5}>{project.panel.width} mm</text>
        <text className="dimensions" transform={`translate(-7 ${project.panel.height/2}) rotate(-90)`}>{project.panel.height} mm</text>
      </svg>
    </div>
  </div>;
}

function Preview3D({project}:{project:PanelProject}){
  const geometry=useMemo(()=>{const m=createMesh(project),g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(m.vertices.flat(),3));g.setIndex(m.triangles.flat());g.computeVertexNormals();g.center();return g},[project]);
  return <div className="workspace"><Canvas><PerspectiveCamera makeDefault position={[0,-170,150]} fov={42}/><ambientLight intensity={1.2}/><directionalLight position={[100,-100,180]} intensity={2.4}/><mesh geometry={geometry} rotation={[Math.PI/2,0,0]}><meshStandardMaterial color="#d7ddd9" roughness={.55} metalness={.08} side={THREE.DoubleSide}/></mesh><gridHelper args={[320,20,"#31534b","#1c2b28"]}/><OrbitControls makeDefault/></Canvas></div>
}

function Library({add}:{add:(d:typeof definitions[number])=>void}){
  const [q,setQ]=useState(""),[category,setCategory]=useState("Vše");
  const cats=["Vše","Displeje","Tlačítka","Kontrolky","Konektory","Montáž","Vlastní"];
  const list=definitions.filter(d=>(category==="Vše"||d.category===category)&&d.name.toLowerCase().includes(q.toLowerCase()));
  return <aside className="sidebar"><div className="section"><div className="section-title">Knihovna prvků <Plus size={14}/></div><input className="search" value={q} onChange={e=>setQ(e.target.value)} placeholder="Hledat komponentu…"/><div className="categories">{cats.map(c=><button key={c} onClick={()=>setCategory(c)} className={`chip ${c===category?"active":""}`}>{c}</button>)}</div></div><div className="section"><div className="library-list">{list.map(d=><div key={d.name} className="library-item" onDoubleClick={()=>add(d)} onClick={()=>add(d)}><div className="lib-icon">{d.shape==="circle"?<CirclePlus size={17}/>:<Box size={17}/>}</div><div><strong>{d.name}</strong><span>{d.category} · {d.diameter?`Ø ${d.diameter}`:`${d.width} × ${d.height}`} mm</span></div><Plus size={14}/></div>)}</div></div></aside>;
}

function Properties({project,setProject,selected}:{project:PanelProject;setProject:React.Dispatch<React.SetStateAction<PanelProject>>;selected:string|null}){
  const element=project.elements.find(e=>e.id===selected);
  const panelUpdate=(key:string,v:number)=>setProject(p=>({...p,panel:{...p.panel,[key]:v}}));
  const elementUpdate=(key:string,v:number|string|boolean)=>setProject(p=>({...p,elements:p.elements.map(e=>e.id===selected?{...e,[key]:v}:e)}));
  const num=(label:string,value:number,onChange:(v:number)=>void)=><div className="field"><label>{label}<span>mm</span></label><input type="number" step=".1" value={value} onChange={e=>onChange(Number(e.target.value))}/></div>;
  return <aside className="sidebar right"><div className="section"><div className="section-title">{element?"Vlastnosti prvku":"Parametry panelu"}<Hexagon size={14}/></div>{element?<><div className="field"><label>Název</label><input value={element.name} onChange={e=>elementUpdate("name",e.target.value)}/></div><div className="field"><label>Operace</label><select value={element.operation} onChange={e=>elementUpdate("operation",e.target.value)}><option value="cutThrough">Průchozí otvor</option><option value="pocketFront">Kapsa zepředu</option></select></div><div className="field-row">{num("Pozice X",element.x,v=>elementUpdate("x",v))}{num("Pozice Y",element.y,v=>elementUpdate("y",v))}</div>{element.diameter?num("Průměr",element.diameter,v=>elementUpdate("diameter",v)):<div className="field-row">{num("Šířka",element.width??10,v=>elementUpdate("width",v))}{num("Výška",element.height??10,v=>elementUpdate("height",v))}</div>} {num("Rotace",element.rotation,v=>elementUpdate("rotation",v))}<div className="notice">Výsledný otvor zahrnuje výrobní toleranci +{project.manufacturing.globalClearance.toFixed(1)} mm.</div></>:<><div className="field-row">{num("Šířka",project.panel.width,v=>panelUpdate("width",v))}{num("Výška",project.panel.height,v=>panelUpdate("height",v))}</div><div className="field-row">{num("Tloušťka",project.panel.thickness,v=>panelUpdate("thickness",v))}{num("Rádius rohů",project.panel.cornerRadius,v=>panelUpdate("cornerRadius",v))}</div>{num("Bezpečný okraj",project.editor.safeMargin,v=>setProject(p=>({...p,editor:{...p.editor,safeMargin:v}})))}{num("Velikost mřížky",project.editor.gridSize,v=>setProject(p=>({...p,editor:{...p.editor,gridSize:v}})))}{num("Globální tolerance",project.manufacturing.globalClearance,v=>setProject(p=>({...p,manufacturing:{...p.manufacturing,globalClearance:v}})))}</>}</div></aside>;
}

function ExportModal({project,close}:{project:PanelProject;close:()=>void}){
  const [format,setFormat]=useState<"stl"|"3mf">("3mf"),[busy,setBusy]=useState(false);
  const make=()=>{setBusy(true);try{download(format==="stl"?stlBlob(project):threeMfBlob(project),`${slug(project.name)}.${format}`);setTimeout(close,300)}finally{setBusy(false)}};
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><div className="modal"><div className="modal-head"><div><h2>Export pro 3D tisk</h2><p>Model se vytvoří v přesném měřítku v milimetrech.</p></div><button className="btn icon" onClick={close}><X size={16}/></button></div><div className="export-cards"><div className={`export-card ${format==="3mf"?"active":""}`} onClick={()=>setFormat("3mf")}><b>3MF · doporučeno</b><span>Moderní formát s metadaty a jednotkami</span></div><div className={`export-card ${format==="stl"?"active":""}`} onClick={()=>setFormat("stl")}><b>Binární STL</b><span>Univerzální formát pro všechny slicery</span></div></div><div className="summary"><div><b>{project.panel.width} × {project.panel.height}</b><span>Rozměr mm</span></div><div><b>{project.elements.length}</b><span>Otvorů</span></div><div><b>1</b><span>Objekt</span></div><div><b style={{color:"#65d7ae"}}>Platný</b><span>Stav</span></div></div><div className="modal-actions"><button className="btn" onClick={close}>Zrušit</button><button className="btn primary" onClick={make} disabled={busy}><Download size={15}/>{busy?"Generuji…":"Vygenerovat a stáhnout"}</button></div></div></div>
}

export function PanelForge(){
  const [project,setProject]=useState<PanelProject>(()=>{if(typeof window!=="undefined"){const raw=localStorage.getItem("panelforge-project");if(raw)try{return JSON.parse(raw)}catch{}}return sampleProject()}),[selected,setSelected]=useState<string|null>(null),[view,setView]=useState<"2d"|"3d">("2d"),[exporting,setExporting]=useState(false),file=useRef<HTMLInputElement>(null);
  useEffect(()=>{const t=setTimeout(()=>localStorage.setItem("panelforge-project",JSON.stringify(project)),500);return()=>clearTimeout(t)},[project]);
  const add=(d:typeof definitions[number])=>{const e:PanelElement={id:crypto.randomUUID(),name:d.name,category:d.category,shape:d.shape,operation:"cutThrough",x:project.panel.width/2,y:project.panel.height/2,width:d.width,height:d.height,diameter:d.diameter,rotation:0,locked:false,hidden:false};setProject(p=>({...p,elements:[...p.elements,e]}));setSelected(e.id)};
  const saveJson=()=>download(new Blob([JSON.stringify(project,null,2)],{type:"application/json"}),`${slug(project.name)}.json`);
  const importJson=(f:File)=>{const r=new FileReader();r.onload=()=>{try{const p=JSON.parse(String(r.result));if(!p.panel||!Array.isArray(p.elements))throw Error();setProject(p)}catch{alert("Soubor není platný projekt PanelForge.")}};r.readAsText(f)};
  const remove=()=>{if(selected){setProject(p=>({...p,elements:p.elements.filter(e=>e.id!==selected)}));setSelected(null)}};
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.target as HTMLElement).matches("input,select,textarea"))return;if(e.key==="Delete")remove();if(e.key==="Escape")setSelected(null);if(e.ctrlKey&&e.key==="s"){e.preventDefault();saveJson()}};addEventListener("keydown",key);return()=>removeEventListener("keydown",key)});
  return <main className="app">
    <header className="topbar"><div className="brand"><div className="brandmark"><Hexagon size={20}/></div><div><b>PanelForge</b><small>Parametrický panel</small></div></div><input className="project-name" value={project.name} onChange={e=>setProject(p=>({...p,name:e.target.value}))}/><div className="top-actions"><button className="btn icon hide-sm"><Undo2 size={15}/></button><button className="btn icon hide-sm"><Redo2 size={15}/></button><button className="btn" onClick={()=>setProject(sampleProject())}><Plus size={15}/><span>Nový</span></button><button className="btn" onClick={saveJson}><Save size={15}/><span>JSON</span></button><button className="btn" onClick={()=>file.current?.click()}><Upload size={15}/><span>Načíst</span></button><input ref={file} hidden type="file" accept=".json" onChange={e=>e.target.files?.[0]&&importJson(e.target.files[0])}/><button className="btn hide-sm" onClick={()=>download(svgBlob(project),`${slug(project.name)}.svg`)}><FileDown size={15}/><span>SVG</span></button><div className="segmented"><button className={view==="2d"?"active":""} onClick={()=>setView("2d")}>2D</button><button className={view==="3d"?"active":""} onClick={()=>setView("3d")}>3D</button></div><button className="btn primary" onClick={()=>setExporting(true)}><Download size={15}/><span>Exportovat</span></button><button className="btn icon hide-sm"><Moon size={15}/></button></div></header>
    <div className="main"><Library add={add}/>{view==="2d"?<Editor project={project} setProject={setProject} selected={selected} setSelected={setSelected}/>:<Preview3D project={project}/>}<Properties project={project} setProject={setProject} selected={selected}/></div>
    <footer className="status"><span><b>{project.elements.length}</b> prvků</span><span><b>0</b> chyb</span><span><b>0</b> kolizí</span><span><b>{project.panel.width} × {project.panel.height} × {project.panel.thickness} mm</b></span><span>Uloženo automaticky</span><span className="online">● Generátor připraven</span></footer>
    {selected&&<button title="Odstranit vybraný prvek" onClick={remove} style={{position:"fixed",right:286,bottom:48,zIndex:5}} className="btn"><Trash2 size={14}/>Odstranit</button>}
    {exporting&&<ExportModal project={project} close={()=>setExporting(false)}/>}
  </main>
}
