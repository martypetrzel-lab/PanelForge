export type Shape = "circle" | "rectangle" | "roundedRectangle";
export type Operation = "cutThrough" | "pocketFront" | "additive";
export type Feature = "cutout" | "pcbStandoff" | "dinRailMount" | "cableTie";
export type DesignerMode = "frontPanel"|"internalPanel"|"rackPanel"|"template";
export type PanelElement = { id:string; name:string; category:string; shape:Shape; operation:Operation; feature:Feature; x:number; y:number; width?:number; height?:number; diameter?:number; rotation:number; depth?:number; featureHeight?:number; holeDiameter?:number; spacing?:number; locked:boolean; hidden:boolean };
export type PanelProject = {
  version:number; id:string; name:string; projectType:DesignerMode; createdAt:string; updatedAt:string;
  panel:{width:number;height:number;thickness:number;cornerRadius:number;edgeBevel:number;edgeFillet:number;material:string;orientation:"landscape"|"portrait";previewColor:string};
  manufacturing:{globalClearance:number;applyClearanceToCutouts:boolean;minimumWallThickness:number;minimumFeatureSize:number;meshQuality:"draft"|"standard"|"high"};
  elements:PanelElement[];
  editor:{gridSize:number;snap:boolean;safeMargin:number};
};
const id=()=>crypto.randomUUID();
export const sampleProject=():PanelProject=>({version:5,id:id(),name:"Hlavní panel",projectType:"frontPanel",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),panel:{width:220,height:120,thickness:3,cornerRadius:5,edgeBevel:0,edgeFillet:0,material:"PETG",orientation:"landscape",previewColor:"#d7ddd9"},manufacturing:{globalClearance:.2,applyClearanceToCutouts:true,minimumWallThickness:1.2,minimumFeatureSize:.5,meshQuality:"standard"},editor:{gridSize:2,snap:true,safeMargin:5},elements:[
  {id:id(),name:"ILI9341 2,4″",category:"Displeje",shape:"roundedRectangle",operation:"cutThrough",feature:"cutout",x:70,y:43,width:52,height:40,rotation:0,locked:false,hidden:false},
  ...[112,140,168].map((x,i)=>({id:id(),name:`Tlačítko ${i+1}`,category:"Tlačítka",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,x,y:42,diameter:16,rotation:0,locked:false,hidden:false})),
  ...[126,154].map((x,i)=>({id:id(),name:`LED ${i+1}`,category:"Kontrolky",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,x,y:72,diameter:5,rotation:0,locked:false,hidden:false})),
  {id:id(),name:"USB-C",category:"Konektory",shape:"roundedRectangle",operation:"cutThrough",feature:"cutout",x:182,y:75,width:10,height:4,rotation:0,locked:false,hidden:false},
  ...[[12,12],[208,12],[12,108],[208,108]].map(([x,y])=>({id:id(),name:"M4",category:"Montáž",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,x,y,diameter:4.5,rotation:0,locked:false,hidden:false}))
]});

export const definitions=[
  {name:"LCD 16×2",category:"Displeje",shape:"rectangle" as Shape,width:71,height:25,modes:["frontPanel"]},
  {name:"OLED 0,96″",category:"Displeje",shape:"rectangle" as Shape,width:25,height:14,modes:["frontPanel"]},
  {name:"Vlastní displej",category:"Displeje",shape:"roundedRectangle" as Shape,width:40,height:25,modes:["frontPanel"]},
  {name:"Tlačítko 12 mm",category:"Tlačítka",shape:"circle" as Shape,diameter:12,modes:["frontPanel"]},
  {name:"Tlačítko 16 mm",category:"Tlačítka",shape:"circle" as Shape,diameter:16,modes:["frontPanel"]},
  {name:"Nouzové tlačítko",category:"Tlačítka",shape:"circle" as Shape,diameter:22,modes:["frontPanel"]},
  {name:"LED 3 mm",category:"Kontrolky",shape:"circle" as Shape,diameter:3,modes:["frontPanel"]},
  {name:"LED 5 mm",category:"Kontrolky",shape:"circle" as Shape,diameter:5,modes:["frontPanel"]},
  {name:"USB-C",category:"Konektory",shape:"roundedRectangle" as Shape,width:10,height:4,modes:["frontPanel","rackPanel"]},
  {name:"RJ45",category:"Konektory",shape:"rectangle" as Shape,width:16,height:14,modes:["frontPanel","rackPanel"]},
  {name:"IEC C14",category:"Konektory",shape:"roundedRectangle" as Shape,width:28,height:20,modes:["frontPanel","rackPanel"]},
  {name:"PCB sloupek M3",category:"PCB a DIN",shape:"circle" as Shape,diameter:8,holeDiameter:3.2,featureHeight:8,feature:"pcbStandoff" as Feature,operation:"additive" as Operation,modes:["internalPanel"]},
  {name:"Držák DIN TS35",category:"PCB a DIN",shape:"rectangle" as Shape,width:45,height:12,holeDiameter:4.2,spacing:30,featureHeight:5,feature:"dinRailMount" as Feature,operation:"additive" as Operation,modes:["internalPanel","rackPanel"]},
  {name:"Průvlak pásky",category:"Kabely",shape:"rectangle" as Shape,width:14,height:8,spacing:8,feature:"cableTie" as Feature,operation:"cutThrough" as Operation,modes:["internalPanel","template"]},
  {name:"M3 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:3.4,modes:["frontPanel","internalPanel","rackPanel","template"]},
  {name:"M4 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:4.5,modes:["frontPanel","internalPanel","rackPanel","template"]},
  {name:"M5 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:5.5,modes:["frontPanel","internalPanel","rackPanel","template"]},
  {name:"Vlastní otvor",category:"Vlastní",shape:"rectangle" as Shape,width:20,height:12,modes:["frontPanel","internalPanel","rackPanel","template"]},
];
