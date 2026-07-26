import { componentLibrary,ComponentMountType,ComponentVerificationStatus,PanelComponentDefinition } from "./component-library";

export type Shape="circle"|"rectangle"|"roundedRectangle";
export type Operation="cutThrough"|"pocketFront"|"additive";
export type Feature="cutout"|"pcbStandoff"|"dinRailMount"|"cableTie";
export type DesignerMode="frontPanel"|"internalPanel"|"componentMount"|"rackPanel"|"template";
export type PanelElement={id:string;name:string;category:string;shape:Shape;operation:Operation;feature:Feature;componentDefinitionId?:string;verificationStatus?:ComponentVerificationStatus;x:number;y:number;width?:number;height?:number;diameter?:number;rotation:number;depth?:number;featureHeight?:number;holeDiameter?:number;spacing?:number;locked:boolean;hidden:boolean};
export type ComponentMount={id:string;sourceElementId:string;name:string;type:ComponentMountType;x:number;y:number;z:number;width:number;height:number;mountHeight:number;baseThickness:number;clearance:number;wallThickness:number;holeDiameter:number;integrated:boolean;insertionDirection:"front"|"rear"|"left"|"right"|"top";removalDirection:"front"|"rear"|"left"|"right"|"top"};
export type ProjectServiceZone={id:string;sourceElementId:string;type:string;x:number;y:number;z:number;width:number;height:number;depth:number;hidden:boolean};
export type ConstructionGeometry={id:string;type:"horizontal"|"vertical"|"point"|"circle"|"rectangle";x:number;y:number;width?:number;height?:number;locked:boolean;hidden:boolean};
export type ParametricConstraint={id:string;type:"centerX"|"centerY"|"distanceX"|"distanceY"|"equalSpacing";sourceId:string;targetId?:string;value?:number};
export type PanelProject={
  version:number;id:string;name:string;projectType:DesignerMode;createdAt:string;updatedAt:string;
  panel:{width:number;height:number;thickness:number;cornerRadius:number;edgeBevel:number;edgeFillet:number;shape:"rectangle"|"roundedRectangle";structure:"solid"|"frame"|"perforated"|"grid"|"lightweight";material:string;orientation:"landscape"|"portrait";previewColor:string};
  manufacturing:{globalClearance:number;applyClearanceToCutouts:boolean;minimumWallThickness:number;minimumFeatureSize:number;meshQuality:"draft"|"standard"|"high";printerPreset:string};
  elements:PanelElement[];mounts:ComponentMount[];serviceZones:ProjectServiceZone[];constructionGeometry:ConstructionGeometry[];constraints:ParametricConstraint[];customComponents:PanelComponentDefinition[];
  editor:{gridSize:number;snap:boolean;safeMargin:number;dimensionMode:"center"|"topLeft"|"nearestEdge"};
};
const id=()=>crypto.randomUUID();
export const sampleProject=():PanelProject=>({version:6,id:id(),name:"Hlavní panel",projectType:"frontPanel",createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),panel:{width:220,height:120,thickness:3,cornerRadius:5,edgeBevel:0,edgeFillet:0,shape:"roundedRectangle",structure:"solid",material:"PETG",orientation:"landscape",previewColor:"#d7ddd9"},manufacturing:{globalClearance:.2,applyClearanceToCutouts:true,minimumWallThickness:1.2,minimumFeatureSize:.5,meshQuality:"standard",printerPreset:"Bambu Lab P1S"},editor:{gridSize:2,snap:true,safeMargin:5,dimensionMode:"center"},mounts:[],serviceZones:[],constructionGeometry:[],constraints:[],customComponents:[],elements:[
  {id:id(),name:"ILI9341 2,4″",category:"Displeje",shape:"roundedRectangle",operation:"cutThrough",feature:"cutout",componentDefinitionId:"ili9341-24",verificationStatus:"approximate",x:70,y:43,width:52,height:40,rotation:0,locked:false,hidden:false},
  ...[112,140,168].map((x,i)=>({id:id(),name:`Tlačítko ${i+1}`,category:"Ovládání",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,componentDefinitionId:"button-16",verificationStatus:"datasheetVerified" as const,x,y:42,diameter:16,rotation:0,locked:false,hidden:false})),
  ...[126,154].map((x,i)=>({id:id(),name:`LED ${i+1}`,category:"Signalizace",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,componentDefinitionId:"indicator-5",verificationStatus:"approximate" as const,x,y:72,diameter:5,rotation:0,locked:false,hidden:false})),
  {id:id(),name:"USB-C",category:"Konektory",shape:"roundedRectangle",operation:"cutThrough",feature:"cutout",componentDefinitionId:"usb-c",verificationStatus:"datasheetVerified",x:182,y:75,width:10,height:4,rotation:0,locked:false,hidden:false},
  ...[[12,12],[208,12],[12,108],[208,108]].map(([x,y])=>({id:id(),name:"M4",category:"Montáž",shape:"circle" as const,operation:"cutThrough" as const,feature:"cutout" as const,componentDefinitionId:"m4-clearance",verificationStatus:"datasheetVerified" as const,x,y,diameter:4.5,rotation:0,locked:false,hidden:false}))
]});

export type LibraryDefinition={id:string;name:string;category:string;shape:Shape;width?:number;height?:number;diameter?:number;cutout:boolean;verificationStatus:ComponentVerificationStatus;compatibleMountTypes:ComponentMountType[];modes:DesignerMode[]};
export const definitions:LibraryDefinition[]=componentLibrary.map(item=>({
  id:item.id,name:item.name,category:item.category,shape:(item.cutout?.shape==="circle"?"circle":item.cutout?.shape==="roundedRectangle"?"roundedRectangle":"rectangle"),
  width:item.cutout?.width??item.pcb?.width??item.rearEnvelope?.width,height:item.cutout?.height??item.pcb?.height??item.rearEnvelope?.height,diameter:item.cutout?.diameter,
  cutout:Boolean(item.cutout),
  verificationStatus:item.verificationStatus,compatibleMountTypes:item.compatibleMountTypes,
  modes:item.category==="Montáž"?["frontPanel","internalPanel","componentMount","rackPanel","template"]:item.cutout?["frontPanel","rackPanel","template"]:["internalPanel","componentMount","rackPanel"]
}));
