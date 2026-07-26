export type ComponentVerificationStatus="datasheetVerified"|"userVerified"|"approximate"|"custom";
export type ComponentMountType="standoffs"|"snapFit"|"slideRails"|"raisedPlatform"|"recessedPocket"|"retainingFrame"|"edgeClips"|"dinClip"|"custom";
export type ComponentCategory="Mikrokontroléry"|"Displeje"|"Ovládání"|"Signalizace"|"Konektory"|"Průchodky"|"Napájení"|"Senzory"|"DIN"|"Baterie"|"Chlazení"|"Montáž";
export type ComponentCutout={shape:"circle"|"rectangle"|"roundedRectangle"|"slot";width?:number;height?:number;diameter?:number;cornerRadius?:number;defaultClearance:number};
export type ComponentZone={side:"left"|"right"|"top"|"bottom"|"front"|"rear";width:number;height:number;depth:number};
export type ServiceZone={type:"toolAccess"|"connectorRemoval"|"cableBend"|"ventilation"|"buttonAccess"|"maintenance";width:number;height:number;depth:number};
export type PanelComponentDefinition={
  id:string;manufacturer?:string;model?:string;name:string;category:ComponentCategory;description?:string;
  verificationStatus:ComponentVerificationStatus;cutout?:ComponentCutout;
  frontEnvelope?:{width:number;height:number;depth:number};rearEnvelope?:{width:number;height:number;depth:number};
  pcb?:{width:number;height:number;thickness:number};
  mountingHoles?:Array<{x:number;y:number;diameter:number;type:"through"|"countersink"|"counterbore"|"threadedInsert"|"selfTapping"}>;
  connectorZones?:ComponentZone[];serviceZones?:ServiceZone[];compatibleMountTypes:ComponentMountType[];defaultLabel?:string;tags:string[];
};

const board=(id:string,name:string,width:number,height:number,status:ComponentVerificationStatus="approximate",manufacturer?:string):PanelComponentDefinition=>({
  id,name,manufacturer,category:"Mikrokontroléry",verificationStatus:status,pcb:{width,height,thickness:1.6},
  rearEnvelope:{width,height,depth:12},mountingHoles:[{x:3,y:3,diameter:3,type:"through"},{x:width-3,y:3,diameter:3,type:"through"},{x:3,y:height-3,diameter:3,type:"through"},{x:width-3,y:height-3,diameter:3,type:"through"}],
  connectorZones:[{side:"top",width:14,height:10,depth:22}],serviceZones:[{type:"connectorRemoval",width:22,height:18,depth:30},{type:"buttonAccess",width:18,height:12,depth:12}],
  compatibleMountTypes:["standoffs","snapFit","slideRails","raisedPlatform","dinClip"],tags:["PCB","USB","vývojová deska"]
});
const cut=(id:string,name:string,category:ComponentCategory,shape:ComponentCutout["shape"],a:number,b?:number,status:ComponentVerificationStatus="approximate"):PanelComponentDefinition=>({
  id,name,category,verificationStatus:status,cutout:shape==="circle"?{shape,diameter:a,defaultClearance:.2}:{shape,width:a,height:b??a,cornerRadius:shape==="roundedRectangle"?2:0,defaultClearance:.2},
  frontEnvelope:shape==="circle"?{width:a+4,height:a+4,depth:5}:{width:a+4,height:(b??a)+4,depth:5},
  rearEnvelope:shape==="circle"?{width:a+6,height:a+6,depth:25}:{width:a+8,height:(b??a)+8,depth:25},
  serviceZones:[{type:"maintenance",width:a+12,height:(b??a)+12,depth:30}],compatibleMountTypes:["recessedPocket","retainingFrame","edgeClips"],tags:["panel","výřez"]
});
const moduleDef=(id:string,name:string,category:ComponentCategory,width:number,height:number,status:ComponentVerificationStatus="approximate"):PanelComponentDefinition=>({
  id,name,category,verificationStatus:status,pcb:{width,height,thickness:1.6},rearEnvelope:{width,height,depth:18},
  mountingHoles:[{x:3,y:3,diameter:3,type:"through"},{x:width-3,y:3,diameter:3,type:"through"},{x:3,y:height-3,diameter:3,type:"through"},{x:width-3,y:height-3,diameter:3,type:"through"}],
  serviceZones:[{type:"toolAccess",width:width+12,height:height+12,depth:30}],compatibleMountTypes:["standoffs","snapFit","slideRails","raisedPlatform","dinClip"],tags:["modul","PCB"]
});

export const componentLibrary:PanelComponentDefinition[]=[
  board("esp32-devkit-v1-30","ESP32 DevKit V1 30pin",51,28,"datasheetVerified","Espressif"),
  board("esp32-devkit-v1-38","ESP32 DevKit V1 38pin",55,28,"approximate","Espressif"),
  board("esp32-wroom-32","ESP32-WROOM-32",25.5,18,"datasheetVerified","Espressif"),
  board("esp32-c3-super-mini","ESP32-C3 Super Mini",22.5,18,"approximate","Espressif"),
  board("esp32-s3-devkit","ESP32-S3 DevKit",69,25.4,"approximate","Espressif"),
  board("esp32-cam","ESP32-CAM",40.5,27,"approximate","AI-Thinker"),
  board("heltec-lora-v3","Heltec WiFi LoRa 32 V3",51,25,"approximate","Heltec"),
  board("heltec-lora-v4","Heltec WiFi LoRa 32 V4",51,25,"approximate","Heltec"),
  board("arduino-nano","Arduino Nano",45,18,"datasheetVerified","Arduino"),
  board("arduino-uno","Arduino Uno",68.6,53.4,"datasheetVerified","Arduino"),
  board("arduino-mega","Arduino Mega",101.5,53.4,"datasheetVerified","Arduino"),
  board("rpi-pico","Raspberry Pi Pico",51,21,"datasheetVerified","Raspberry Pi"),
  board("rpi-pico-w","Raspberry Pi Pico W",51,21,"datasheetVerified","Raspberry Pi"),
  board("rpi-zero-2w","Raspberry Pi Zero 2 W",65,30,"datasheetVerified","Raspberry Pi"),
  cut("lcd-16x2","LCD 16×2","Displeje","rectangle",71,25,"datasheetVerified"),
  cut("lcd-20x4","LCD 20×4","Displeje","rectangle",98,40),
  cut("oled-096","OLED 0,96″","Displeje","rectangle",25,14),
  cut("oled-13","OLED 1,3″","Displeje","rectangle",30,16),
  cut("ili9341-24","ILI9341 2,4″","Displeje","roundedRectangle",52,40),
  cut("ili9341-28","ILI9341 2,8″","Displeje","roundedRectangle",59,43),
  cut("ili9488-35","ILI9488 3,5″","Displeje","roundedRectangle",74,50),
  cut("nextion-35","Nextion 3,5″","Displeje","roundedRectangle",86,56),
  cut("gc9a01","GC9A01 kulatý displej","Displeje","circle",33),
  ...[8,12,16,19,22].map(size=>cut(`button-${size}`,`Tlačítko ${size} mm`,"Ovládání","circle",size,undefined,size===12||size===16?"datasheetVerified":"approximate")),
  cut("emergency-stop","Nouzové STOP","Ovládání","circle",22),
  cut("carling-switch","Carling spínač","Ovládání","roundedRectangle",37.2,21.2),
  cut("rotary-encoder","Rotační enkodér","Ovládání","circle",7),
  ...[3,5,8,12,16,19,22].map(size=>cut(`indicator-${size}`,`Kontrolka ${size} mm`,"Signalizace","circle",size)),
  cut("usb-a","USB-A","Konektory","roundedRectangle",14.5,7.2),
  cut("usb-c","USB-C","Konektory","roundedRectangle",10,4,"datasheetVerified"),
  cut("hdmi","HDMI","Konektory","roundedRectangle",15,6),
  cut("rj45","RJ45","Konektory","rectangle",16,14),
  cut("iec-c14","IEC C14","Konektory","roundedRectangle",28,20),
  cut("gx12","GX12","Konektory","circle",12),
  cut("gx16","GX16","Konektory","circle",16),
  cut("xlr-3","XLR 3pin","Konektory","circle",24),
  cut("dc-jack-5521","DC 5,5×2,1 mm","Konektory","circle",8),
  ...[["pg7",12.5],["pg9",15.2],["pg11",18.6],["pg13-5",20.4],["pg16",22.5],["pg21",28.3],["m12",12],["m16",16],["m20",20],["m25",25],["m32",32]].map(([name,size])=>cut(String(name),String(name).toUpperCase(),"Průchodky","circle",Number(size))),
  moduleDef("lm2596","LM2596","Napájení",43,21),
  moduleDef("xl4015","XL4015","Napájení",54,23),
  moduleDef("tp4056","TP4056","Napájení",26,17),
  moduleDef("relay-1","Relé 1 kanál","Napájení",50,26),
  moduleDef("relay-4","Relé 4 kanály","Napájení",75,55),
  moduleDef("ina219","INA219","Senzory",26,26),
  moduleDef("ina226","INA226","Senzory",28,22),
  moduleDef("dht22","DHT22","Senzory",28,16),
  moduleDef("hc-sr04","HC-SR04","Senzory",45,20),
  moduleDef("wago-221-2","WAGO 221 · 2 vodiče","DIN",18.6,13.8),
  moduleDef("wago-221-3","WAGO 221 · 3 vodiče","DIN",18.6,18.7),
  moduleDef("wago-221-5","WAGO 221 · 5 vodičů","DIN",18.6,30),
  moduleDef("din-ts35","DIN lišta TS35","DIN",100,35,"datasheetVerified"),
  moduleDef("battery-18650-1s","Držák 18650 1S","Baterie",78,21),
  moduleDef("battery-18650-2s","Držák 18650 2S","Baterie",78,42),
  ...[30,40,50,60,80,92,120,140].map(size=>cut(`fan-${size}`,`Ventilátor ${size} mm`,"Chlazení","circle",size-6)),
  cut("m2-clearance","M2 průchozí otvor","Montáž","circle",2.4,undefined,"datasheetVerified"),
  cut("m25-clearance","M2.5 průchozí otvor","Montáž","circle",2.9,undefined,"datasheetVerified"),
  cut("m3-clearance","M3 průchozí otvor","Montáž","circle",3.4,undefined,"datasheetVerified"),
  cut("m4-clearance","M4 průchozí otvor","Montáž","circle",4.5,undefined,"datasheetVerified"),
  cut("m5-clearance","M5 průchozí otvor","Montáž","circle",5.5,undefined,"datasheetVerified"),
  cut("m6-clearance","M6 průchozí otvor","Montáž","circle",6.6,undefined,"datasheetVerified"),
  cut("m8-clearance","M8 průchozí otvor","Montáž","circle",9,undefined,"datasheetVerified"),
];

export const componentById=(id:string,custom:PanelComponentDefinition[]=[])=>[...custom,...componentLibrary].find(item=>item.id===id);
