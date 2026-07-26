"""PanelForge výrobní API."""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Literal
from zipfile import ZIP_DEFLATED, ZipFile
import xml.etree.ElementTree as ET

import cadquery as cq
from cadquery import exporters
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field, model_validator
from app.geometry.enclosure import EnclosureParameters, build_body, build_lid


class PanelSettings(BaseModel):
    width: float = Field(ge=40, le=1000)
    height: float = Field(ge=30, le=1000)
    thickness: float = Field(ge=1, le=100)
    cornerRadius: float = Field(default=0, ge=0, le=100)


class Manufacturing(BaseModel):
    globalClearance: float = Field(default=.2, ge=0, le=5)
    applyClearanceToCutouts: bool = True
    minimumWallThickness: float = Field(default=1.2, gt=0)
    minimumFeatureSize: float = Field(default=.5, gt=0)
    meshQuality: Literal["draft", "standard", "high"] = "standard"


class Element(BaseModel):
    id: str
    name: str = Field(max_length=200)
    category: str
    shape: Literal["circle", "rectangle", "roundedRectangle"]
    operation: Literal["cutThrough", "pocketFront"]
    x: float
    y: float
    width: float | None = Field(default=None, gt=0)
    height: float | None = Field(default=None, gt=0)
    diameter: float | None = Field(default=None, gt=0)
    rotation: float = 0
    depth: float | None = Field(default=None, gt=0)
    locked: bool = False
    hidden: bool = False


class EnclosureSettings(BaseModel):
    width: float = Field(gt=10, le=1000)
    height: float = Field(gt=10, le=1000)
    depth: float = Field(gt=5, le=1000)
    dimensionMode: Literal["outer", "inner"] = "inner"
    wallThickness: float = Field(default=2.4, ge=1, le=20)
    bottomThickness: float = Field(default=2.8, ge=1, le=20)
    cornerRadius: float = Field(default=5, ge=0, le=100)
    lidThickness: float = Field(default=3, ge=1, le=20)
    lidClearance: float = Field(default=.25, ge=.05, le=2)
    lidLipHeight: float = Field(default=3, ge=.5, le=15)
    bossDiameter: float = Field(default=8, ge=4, le=30)
    bossHoleDiameter: float = Field(default=3.2, ge=1, le=15)
    enabled: bool = True

    def parameters(self) -> EnclosureParameters:
        if self.dimensionMode == "inner":
            iw, idepth, ih = self.width, self.height, self.depth
        else:
            iw = self.width - 2 * self.wallThickness
            idepth = self.height - 2 * self.wallThickness
            ih = self.depth - self.bottomThickness
        return EnclosureParameters(
            inner_width=iw, inner_depth=idepth, inner_height=ih,
            wall=self.wallThickness, bottom=self.bottomThickness,
            lid_thickness=self.lidThickness, radius=self.cornerRadius,
            lid_clearance=self.lidClearance, guide_height=self.lidLipHeight,
            guide_wall=1.5, boss_diameter=self.bossDiameter,
            boss_hole=self.bossHoleDiameter,
        )


class Project(BaseModel):
    version: int = 1
    id: str
    name: str = Field(min_length=1, max_length=120)
    panel: PanelSettings
    enclosure: EnclosureSettings | None = None
    manufacturing: Manufacturing
    elements: list[Element] = Field(max_length=500)

    @model_validator(mode="after")
    def geometry_is_inside(self) -> "Project":
        for e in self.elements:
            r = (e.diameter or max(e.width or 0, e.height or 0)) / 2
            if e.x-r < 0 or e.y-r < 0 or e.x+r > self.panel.width or e.y+r > self.panel.height:
                raise ValueError(f"Prvek „{e.name}“ přesahuje okraj panelu.")
            if e.operation == "pocketFront" and (e.depth or 1) >= self.panel.thickness:
                raise ValueError(f"Kapsa „{e.name}“ je hlubší než panel.")
        return self


class ExportRequest(BaseModel):
    project: Project


def build_panel(p: Project) -> cq.Workplane:
    """Souřadnice editoru (vlevo nahoře) převádí do středu CQ; Y se obrací."""
    radius = min(p.panel.cornerRadius, p.panel.width/2, p.panel.height/2)
    panel = cq.Workplane("XY").rect(p.panel.width-2*radius, p.panel.height).extrude(p.panel.thickness)
    if radius:
        panel = panel.union(cq.Workplane("XY").rect(p.panel.width, p.panel.height-2*radius).extrude(p.panel.thickness))
        for x in (-p.panel.width/2+radius, p.panel.width/2-radius):
            for y in (-p.panel.height/2+radius, p.panel.height/2-radius):
                panel = panel.union(cq.Workplane("XY").center(x,y).circle(radius).extrude(p.panel.thickness))
    clearance = p.manufacturing.globalClearance if p.manufacturing.applyClearanceToCutouts else 0
    for e in p.elements:
        if e.hidden:
            continue
        x = e.x - p.panel.width / 2
        y = p.panel.height / 2 - e.y
        depth=p.panel.thickness+2 if e.operation=="cutThrough" else (e.depth or 1)
        wp=cq.Workplane("XY").center(x,y).workplane(offset=-1 if e.operation=="cutThrough" else p.panel.thickness-depth)
        if e.shape=="circle":
            cutter=wp.circle((e.diameter or 1)/2+clearance/2).extrude(depth)
        else:
            cutter=wp.rect((e.width or 1)+clearance,(e.height or 1)+clearance).extrude(depth)
        panel=panel.cut(cutter)
    if not panel.val().isValid() or panel.val().Volume() <= 0:
        raise ValueError("Výsledný model není platný solid.")
    return panel


def stl_bytes(project: Project) -> bytes:
    with TemporaryDirectory() as directory:
        path=Path(directory)/"panel.stl"
        exporters.export(build_panel(project), str(path), tolerance=.03, angularTolerance=.1)
        return path.read_bytes()


def shape_stl_bytes(shape: cq.Workplane) -> bytes:
    with TemporaryDirectory() as directory:
        path = Path(directory) / "part.stl"
        exporters.export(shape, str(path), tolerance=.03, angularTolerance=.1)
        return path.read_bytes()


def add_3mf_object(resources: ET.Element, object_id: int, name: str, shape: cq.Workplane) -> None:
    vertices, triangles = shape.val().tessellate(.05)
    obj = ET.SubElement(resources, "object", {"id": str(object_id), "name": name, "type": "model"})
    mesh = ET.SubElement(obj, "mesh")
    vs = ET.SubElement(mesh, "vertices")
    for v in vertices:
        ET.SubElement(vs, "vertex", {"x": str(v.x), "y": str(v.y), "z": str(v.z)})
    ts = ET.SubElement(mesh, "triangles")
    for t in triangles:
        ET.SubElement(ts, "triangle", {"v1": str(t[0]), "v2": str(t[1]), "v3": str(t[2])})


app=FastAPI(title="PanelForge API",version="1.0.0")
app.add_middleware(CORSMiddleware,allow_origins=["http://localhost:3000","http://localhost:5173"],allow_methods=["*"],allow_headers=["*"])


@app.get("/api/health")
def health() -> dict[str,str]:
    return {"status":"ok","generator":"CadQuery"}


@app.post("/api/generate/stl")
def generate_stl(request: ExportRequest) -> Response:
    try:
        data=stl_bytes(request.project)
    except Exception as exc:
        raise HTTPException(422,detail=f"STL export selhal: {exc}") from exc
    name=request.project.name.replace('"','')
    return Response(data,media_type="model/stl",headers={"Content-Disposition":f'attachment; filename="{name}.stl"'})


@app.post("/api/generate/3mf")
def generate_3mf(request: ExportRequest) -> Response:
    """3MF vytvoří z CadQuery STL meshe přes tessellaci B-Repu."""
    shape=build_panel(request.project).val()
    vertices,triangles=shape.tessellate(.05)
    root=ET.Element("model",{"unit":"millimeter","xmlns":"http://schemas.microsoft.com/3dmanufacturing/core/2015/02"})
    resources=ET.SubElement(root,"resources")
    obj=ET.SubElement(resources,"object",{"id":"1","name":"Přední panel","type":"model"})
    mesh=ET.SubElement(obj,"mesh")
    vs=ET.SubElement(mesh,"vertices")
    for v in vertices:
        ET.SubElement(vs,"vertex",{"x":str(v.x),"y":str(v.y),"z":str(v.z)})
    ts=ET.SubElement(mesh,"triangles")
    for t in triangles:
        ET.SubElement(ts,"triangle",{"v1":str(t[0]),"v2":str(t[1]),"v3":str(t[2])})
    ET.SubElement(ET.SubElement(root,"build"),"item",{"objectid":"1"})
    out=BytesIO()
    with ZipFile(out,"w",ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml",'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels",'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model",ET.tostring(root,encoding="utf-8",xml_declaration=True))
    return Response(out.getvalue(),media_type="model/3mf",headers={"Content-Disposition":f'attachment; filename="{request.project.name}.3mf"'})


@app.post("/api/generate/enclosure/preview")
def enclosure_preview(request: ExportRequest, part: Literal["body", "lid"] = "body") -> Response:
    if request.project.enclosure is None:
        raise HTTPException(422, detail="Projekt neobsahuje parametry krabičky.")
    params = request.project.enclosure.parameters()
    shape = build_body(params) if part == "body" else build_lid(params)
    return Response(shape_stl_bytes(shape), media_type="model/stl")


@app.post("/api/generate/enclosure/stl")
def enclosure_stl(request: ExportRequest, part: Literal["body", "lid"] = "body") -> Response:
    if request.project.enclosure is None:
        raise HTTPException(422, detail="Projekt neobsahuje parametry krabičky.")
    params = request.project.enclosure.parameters()
    shape = build_body(params) if part == "body" else build_lid(params)
    filename = "korpus.stl" if part == "body" else "viko.stl"
    return Response(shape_stl_bytes(shape), media_type="model/stl", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@app.post("/api/generate/enclosure/3mf")
def enclosure_3mf(request: ExportRequest) -> Response:
    if request.project.enclosure is None:
        raise HTTPException(422, detail="Projekt neobsahuje parametry krabičky.")
    params = request.project.enclosure.parameters()
    body, lid = build_body(params), build_lid(params)
    root = ET.Element("model", {"unit": "millimeter", "xmlns": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"})
    resources = ET.SubElement(root, "resources")
    add_3mf_object(resources, 1, "Korpus", body)
    add_3mf_object(resources, 2, "Víko", lid)
    build = ET.SubElement(root, "build")
    ET.SubElement(build, "item", {"objectid": "1"})
    ET.SubElement(build, "item", {"objectid": "2"})
    out = BytesIO()
    with ZipFile(out, "w", ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr("3D/3dmodel.model", ET.tostring(root, encoding="utf-8", xml_declaration=True))
    return Response(out.getvalue(), media_type="model/3mf", headers={"Content-Disposition": 'attachment; filename="projekt.3mf"'})
