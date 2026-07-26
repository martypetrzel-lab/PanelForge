export type Shape = "circle" | "rectangle" | "roundedRectangle";
export type Operation = "cutThrough" | "pocketFront";
export type PanelElement = { id:string; name:string; category:string; shape:Shape; operation:Operation; x:number; y:number; width?:number; height?:number; diameter?:number; rotation:number; depth?:number; locked:boolean; hidden:boolean };
export type PanelProject = {
  version:number; id:string; name:string; projectType:"panel"|"enclosure"|"panelWithEnclosure"|"assembly"; createdAt:string; updatedAt:string;
  panel:{width:number;height:number;thickness:number;cornerRadius:number};
  enclosure:{width:number;height:number;depth:number;dimensionMode:"outer"|"inner";boxType:"screwed"|"snap"|"sealed";wallThickness:number;bottomThickness:number;cornerRadius:number;innerRadius:number;topLipHeight:number;lidThickness:number;lidClearance:number;lidLipHeight:number;lidView:"assembled"|"open"|"side"|"print";screwCount:number;screwSize:"M3"|"M4"|"M5";bossDiameter:number;bossHoleDiameter:number;gasketDiameter:number;gasketCompression:number;enabled:boolean};
  manufacturing:{globalClearance:number;applyClearanceToCutouts:boolean;minimumWallThickness:number;minimumFeatureSize:number;meshQuality:"draft"|"standard"|"high"};
  elements:PanelElement[];
  editor:{gridSize:number;snap:boolean;safeMargin:number};
};
const id=()=>crypto.randomUUID();
export const sampleProject=():PanelProject=>({version:3,id:id(),name:"Hlavní panel",projectType:"panelWithEnclosure",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),panel:{width:220,height:120,thickness:3,cornerRadius:5},enclosure:{width:124.8,height:84.8,depth:42.8,dimensionMode:"inner",boxType:"screwed",wallThickness:2.4,bottomThickness:2.8,cornerRadius:5,innerRadius:2.6,topLipHeight:1.5,lidThickness:2.4,lidClearance:.25,lidLipHeight:3,lidView:"assembled",screwCount:4,screwSize:"M3",bossDiameter:9,bossHoleDiameter:4,gasketDiameter:2,gasketCompression:25,enabled:true},manufacturing:{globalClearance:.2,applyClearanceToCutouts:true,minimumWallThickness:1.2,minimumFeatureSize:.5,meshQuality:"standard"},editor:{gridSize:2,snap:true,safeMargin:5},elements:[
  {id:id(),name:"ILI9341 2,4″",category:"Displeje",shape:"roundedRectangle",operation:"cutThrough",x:70,y:43,width:52,height:40,rotation:0,locked:false,hidden:false},
  ...[112,140,168].map((x,i)=>({id:id(),name:`Tlačítko ${i+1}`,category:"Tlačítka",shape:"circle" as const,operation:"cutThrough" as const,x,y:42,diameter:16,rotation:0,locked:false,hidden:false})),
  ...[126,154].map((x,i)=>({id:id(),name:`LED ${i+1}`,category:"Kontrolky",shape:"circle" as const,operation:"cutThrough" as const,x,y:72,diameter:5,rotation:0,locked:false,hidden:false})),
  {id:id(),name:"USB-C",category:"Konektory",shape:"roundedRectangle",operation:"cutThrough",x:182,y:75,width:10,height:4,rotation:0,locked:false,hidden:false},
  ...[[12,12],[208,12],[12,108],[208,108]].map(([x,y])=>({id:id(),name:"M4",category:"Montáž",shape:"circle" as const,operation:"cutThrough" as const,x,y,diameter:4.5,rotation:0,locked:false,hidden:false}))
]});

export const definitions=[
  {name:"LCD 16×2",category:"Displeje",shape:"rectangle" as Shape,width:71,height:25},
  {name:"OLED 0,96″",category:"Displeje",shape:"rectangle" as Shape,width:25,height:14},
  {name:"Vlastní displej",category:"Displeje",shape:"roundedRectangle" as Shape,width:40,height:25},
  {name:"Tlačítko 12 mm",category:"Tlačítka",shape:"circle" as Shape,diameter:12},
  {name:"Tlačítko 16 mm",category:"Tlačítka",shape:"circle" as Shape,diameter:16},
  {name:"Nouzové tlačítko",category:"Tlačítka",shape:"circle" as Shape,diameter:22},
  {name:"LED 3 mm",category:"Kontrolky",shape:"circle" as Shape,diameter:3},
  {name:"LED 5 mm",category:"Kontrolky",shape:"circle" as Shape,diameter:5},
  {name:"USB-C",category:"Konektory",shape:"roundedRectangle" as Shape,width:10,height:4},
  {name:"RJ45",category:"Konektory",shape:"rectangle" as Shape,width:16,height:14},
  {name:"IEC C14",category:"Konektory",shape:"roundedRectangle" as Shape,width:28,height:20},
  {name:"M3 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:3.4},
  {name:"M4 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:4.5},
  {name:"M5 běžná vůle",category:"Montáž",shape:"circle" as Shape,diameter:5.5},
  {name:"Vlastní otvor",category:"Vlastní",shape:"rectangle" as Shape,width:20,height:12},
];
