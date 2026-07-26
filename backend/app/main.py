"""PanelForge API – parametrické technické panely."""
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


class PanelSettings(BaseModel):
    width: float = Field(ge=40, le=1000)
    height: float = Field(ge=30, le=1000)
    thickness: float = Field(ge=1, le=100)
    cornerRadius: float = Field(default=0, ge=0, le=100)
    edgeBevel: float = Field(default=0, ge=0, le=10)
    edgeFillet: float = Field(default=0, ge=0, le=10)
    material: str = "PETG"
    orientation: Literal["landscape", "portrait"] = "landscape"
    previewColor: str = "#d7ddd9"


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
    operation: Literal["cutThrough", "pocketFront", "additive"]
    feature: Literal["cutout", "pcbStandoff", "dinRailMount", "cableTie"] = "cutout"
    x: float
    y: float
    width: float | None = Field(default=None, gt=0)
    height: float | None = Field(default=None, gt=0)
    diameter: float | None = Field(default=None, gt=0)
    rotation: float = 0
    depth: float | None = Field(default=None, gt=0)
    featureHeight: float | None = Field(default=None, gt=0)
    holeDiameter: float | None = Field(default=None, gt=0)
    spacing: float | None = Field(default=None, gt=0)
    locked: bool = False
    hidden: bool = False


class Project(BaseModel):
    version: int = 5
    id: str
    name: str = Field(min_length=1, max_length=120)
    projectType: Literal["frontPanel", "internalPanel", "rackPanel", "template"] = "frontPanel"
    panel: PanelSettings
    manufacturing: Manufacturing
    elements: list[Element] = Field(max_length=500)

    @model_validator(mode="after")
    def validate_geometry(self) -> "Project":
        for element in self.elements:
            radius = (element.diameter or max(element.width or 0, element.height or 0)) / 2
            if (
                element.x - radius < 0
                or element.y - radius < 0
                or element.x + radius > self.panel.width
                or element.y + radius > self.panel.height
            ):
                raise ValueError(f"Prvek „{element.name}“ přesahuje okraj panelu.")
            if element.operation == "pocketFront" and (element.depth or 1) >= self.panel.thickness:
                raise ValueError(f"Kapsa „{element.name}“ je hlubší než panel.")
        return self


class ExportRequest(BaseModel):
    project: Project


def build_panel(project: Project) -> cq.Workplane:
    radius = min(project.panel.cornerRadius, project.panel.width / 2, project.panel.height / 2)
    panel = cq.Workplane("XY").rect(project.panel.width - 2 * radius, project.panel.height).extrude(project.panel.thickness)
    if radius:
        panel = panel.union(cq.Workplane("XY").rect(project.panel.width, project.panel.height - 2 * radius).extrude(project.panel.thickness))
        for x in (-project.panel.width / 2 + radius, project.panel.width / 2 - radius):
            for y in (-project.panel.height / 2 + radius, project.panel.height / 2 - radius):
                panel = panel.union(cq.Workplane("XY").center(x, y).circle(radius).extrude(project.panel.thickness))
    clearance = project.manufacturing.globalClearance if project.manufacturing.applyClearanceToCutouts else 0
    for element in project.elements:
        if element.hidden:
            continue
        x = element.x - project.panel.width / 2
        y = project.panel.height / 2 - element.y
        if element.feature == "pcbStandoff":
            height = element.featureHeight or 8
            diameter = element.diameter or 8
            boss = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).circle(diameter / 2).extrude(height)
            panel = panel.union(boss)
            hole = cq.Workplane("XY").center(x, y).workplane(offset=-1).circle((element.holeDiameter or 3.2) / 2).extrude(project.panel.thickness + height + 2)
            panel = panel.cut(hole)
            continue
        if element.feature == "dinRailMount":
            height = element.featureHeight or 5
            width, length = element.width or 45, element.height or 12
            mount = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).rect(width, length).extrude(height)
            panel = panel.union(mount)
            spacing = element.spacing or min(30, width / 2)
            for dx in (-spacing / 2, spacing / 2):
                hole = cq.Workplane("XY").center(x + dx, y).workplane(offset=-1).circle((element.holeDiameter or 4.2) / 2).extrude(project.panel.thickness + height + 2)
                panel = panel.cut(hole)
            continue
        if element.feature == "cableTie":
            spacing, slot_height = element.spacing or 8, element.height or 8
            for dx in (-spacing / 2, spacing / 2):
                slot = cq.Workplane("XY").center(x + dx, y).workplane(offset=-1).rect(2.5 + clearance, slot_height + clearance).extrude(project.panel.thickness + 2)
                panel = panel.cut(slot)
            continue
        if element.operation == "additive":
            continue
        depth = project.panel.thickness + 2 if element.operation == "cutThrough" else (element.depth or 1)
        offset = -1 if element.operation == "cutThrough" else project.panel.thickness - depth
        workplane = cq.Workplane("XY").center(x, y).workplane(offset=offset)
        if element.shape == "circle":
            cutter = workplane.circle((element.diameter or 1) / 2 + clearance / 2).extrude(depth)
        else:
            cutter = workplane.rect((element.width or 1) + clearance, (element.height or 1) + clearance).extrude(depth)
        panel = panel.cut(cutter)
    panel = panel.combine()
    solids = panel.solids().vals()
    if len(solids) != 1 or not solids[0].isValid() or solids[0].Volume() <= 0:
        raise ValueError("Výsledný panel není jeden platný solid.")
    return panel


def stl_bytes(project: Project) -> bytes:
    with TemporaryDirectory() as directory:
        path = Path(directory) / "panel.stl"
        exporters.export(build_panel(project), str(path), tolerance=.03, angularTolerance=.1)
        return path.read_bytes()


def three_mf_bytes(project: Project) -> bytes:
    vertices, triangles = build_panel(project).val().tessellate(.05)
    root = ET.Element("model", {"unit": "millimeter", "xmlns": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"})
    resources = ET.SubElement(root, "resources")
    obj = ET.SubElement(resources, "object", {"id": "1", "name": "Technický panel", "type": "model"})
    mesh = ET.SubElement(obj, "mesh")
    vertex_xml = ET.SubElement(mesh, "vertices")
    for vertex in vertices:
        ET.SubElement(vertex_xml, "vertex", {"x": str(vertex.x), "y": str(vertex.y), "z": str(vertex.z)})
    triangle_xml = ET.SubElement(mesh, "triangles")
    for triangle in triangles:
        ET.SubElement(triangle_xml, "triangle", {"v1": str(triangle[0]), "v2": str(triangle[1]), "v3": str(triangle[2])})
    ET.SubElement(ET.SubElement(root, "build"), "item", {"objectid": "1"})
    out = BytesIO()
    with ZipFile(out, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        archive.writestr("_rels/.rels", '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        archive.writestr("3D/3dmodel.model", ET.tostring(root, encoding="utf-8", xml_declaration=True))
    return out.getvalue()


app = FastAPI(title="PanelForge Panel API", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:3000"], allow_methods=["*"], allow_headers=["*"])


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "generator": "CadQuery panel"}


@app.post("/api/generate/stl")
def generate_stl(request: ExportRequest) -> Response:
    try:
        data = stl_bytes(request.project)
    except Exception as exc:
        raise HTTPException(422, detail=f"STL export selhal: {exc}") from exc
    return Response(data, media_type="model/stl", headers={"Content-Disposition": 'attachment; filename="panel.stl"'})


@app.post("/api/generate/3mf")
def generate_3mf(request: ExportRequest) -> Response:
    try:
        data = three_mf_bytes(request.project)
    except Exception as exc:
        raise HTTPException(422, detail=f"3MF export selhal: {exc}") from exc
    return Response(data, media_type="model/3mf", headers={"Content-Disposition": 'attachment; filename="panel.3mf"'})
