"""PanelForge API – parametrické technické panely."""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Literal, cast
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
    feature: Literal["cutout", "pcbStandoff", "dinRailMount", "cableTie", "cableClip", "reinforcementRib", "edgeStop", "guideBushing", "label"] = "cutout"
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


class ComponentMount(BaseModel):
    id: str
    sourceElementId: str
    name: str
    type: Literal["standoffs", "snapFit", "slideRails", "raisedPlatform", "recessedPocket", "retainingFrame", "edgeClips", "dinClip", "custom"]
    x: float
    y: float
    z: float = 0
    width: float = Field(gt=0)
    height: float = Field(gt=0)
    mountHeight: float = Field(default=8, gt=0)
    baseThickness: float = Field(default=2, ge=1)
    clearance: float = Field(default=.3, ge=.1)
    wallThickness: float = Field(default=2, ge=1.2)
    holeDiameter: float = Field(default=3.2, gt=0)
    integrated: bool = True
    insertionDirection: Literal["front", "rear", "left", "right", "top"] = "top"
    removalDirection: Literal["front", "rear", "left", "right", "top"] = "top"
    ribCount: int = Field(default=0, ge=0, le=24)
    cableOpening: bool = False


class ServiceZone(BaseModel):
    id: str
    sourceElementId: str
    type: str
    x: float
    y: float
    z: float = 0
    width: float = Field(gt=0)
    height: float = Field(gt=0)
    depth: float = Field(gt=0)
    hidden: bool = False


class Project(BaseModel):
    version: int = 6
    id: str
    name: str = Field(min_length=1, max_length=120)
    projectType: Literal["frontPanel", "internalPanel", "componentMount", "rackPanel", "template"] = "frontPanel"
    panel: PanelSettings
    manufacturing: Manufacturing
    elements: list[Element] = Field(max_length=500)
    mounts: list[ComponentMount] = Field(default_factory=list, max_length=200)
    serviceZones: list[ServiceZone] = Field(default_factory=list, max_length=500)

    @model_validator(mode="after")
    def validate_geometry(self) -> "Project":
        for element in self.elements:
            radius_x = (element.diameter or element.width or 0) / 2
            radius_y = (element.diameter or element.height or 0) / 2
            if (
                element.x - radius_x < 0
                or element.y - radius_y < 0
                or element.x + radius_x > self.panel.width
                or element.y + radius_y > self.panel.height
            ):
                raise ValueError(f"Prvek „{element.name}“ přesahuje okraj panelu.")
            if element.operation == "pocketFront" and (element.depth or 1) >= self.panel.thickness:
                raise ValueError(f"Kapsa „{element.name}“ je hlubší než panel.")
        for mount in self.mounts:
            if mount.x - mount.width / 2 < 0 or mount.x + mount.width / 2 > self.panel.width:
                raise ValueError(f"Držák „{mount.name}“ přesahuje šířku panelu.")
            if mount.y - mount.height / 2 < 0 or mount.y + mount.height / 2 > self.panel.height:
                raise ValueError(f"Držák „{mount.name}“ přesahuje výšku panelu.")
            if mount.type == "snapFit" and mount.wallThickness < self.manufacturing.minimumWallThickness:
                raise ValueError(f"Pružná packa držáku „{mount.name}“ je příliš tenká.")
        for index, first in enumerate(self.mounts):
            for second in self.mounts[index + 1:]:
                overlap_x = min(first.x + first.width / 2, second.x + second.width / 2) - max(first.x - first.width / 2, second.x - second.width / 2)
                overlap_y = min(first.y + first.height / 2, second.y + second.height / 2) - max(first.y - first.height / 2, second.y - second.height / 2)
                overlap_z = min(first.z + first.mountHeight, second.z + second.mountHeight) - max(first.z, second.z)
                if overlap_x > 0 and overlap_y > 0 and overlap_z > 0:
                    raise ValueError(
                        f"Držáky „{first.name}“ a „{second.name}“ kolidují v objemu "
                        f"{overlap_x:.1f} × {overlap_y:.1f} × {overlap_z:.1f} mm. "
                        "Posuňte jeden držák nebo změňte jeho výškovou úroveň."
                    )
        for mount in self.mounts:
            for zone in self.serviceZones:
                if zone.hidden or zone.sourceElementId == mount.sourceElementId:
                    continue
                overlap_x = min(mount.x + mount.width / 2, zone.x + zone.width / 2) - max(mount.x - mount.width / 2, zone.x - zone.width / 2)
                overlap_y = min(mount.y + mount.height / 2, zone.y + zone.height / 2) - max(mount.y - mount.height / 2, zone.y - zone.height / 2)
                overlap_z = min(mount.z + mount.mountHeight, zone.z + zone.depth) - max(mount.z, zone.z)
                if overlap_x > 0 and overlap_y > 0 and overlap_z > 0:
                    raise ValueError(
                        f"Držák „{mount.name}“ zasahuje do servisní zóny {zone.type}; "
                        f"kolize je {overlap_x:.1f} × {overlap_y:.1f} × {overlap_z:.1f} mm."
                    )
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
            din_mount = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).rect(width, length).extrude(height)
            panel = panel.union(din_mount)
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
        if element.feature == "label":
            label = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).text(element.name, element.height or 5, element.featureHeight or .8, halign="center", valign="center")
            panel = panel.union(label)
            continue
        if element.feature in {"cableClip", "reinforcementRib", "edgeStop"}:
            width, length = element.width or 12, element.height or 4
            height = element.featureHeight or (6 if element.feature == "cableClip" else 3)
            feature = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).rect(width, length).extrude(height)
            if element.feature == "cableClip":
                channel = cq.Workplane("XY").workplane(offset=project.panel.thickness + 2).center(x, y).rect(max(2, width - 4), max(2, length - 3)).extrude(height + 1)
                feature = feature.cut(channel)
            panel = panel.union(feature)
            continue
        if element.feature == "guideBushing":
            outer = cq.Workplane("XY").workplane(offset=project.panel.thickness).center(x, y).circle((element.diameter or 10) / 2).extrude(element.featureHeight or 8)
            inner = cq.Workplane("XY").workplane(offset=-1).center(x, y).circle((element.holeDiameter or 5) / 2).extrude(project.panel.thickness + (element.featureHeight or 8) + 2)
            panel = panel.union(outer).cut(inner)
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
    for mount in project.mounts:
        if not mount.integrated or mount.type == "retainingFrame":
            continue
        x = mount.x - project.panel.width / 2
        y = project.panel.height / 2 - mount.y
        z = project.panel.thickness
        w, h, wall, top = mount.width, mount.height, mount.wallThickness, mount.mountHeight
        if mount.type == "standoffs":
            inset = max(wall * 1.5, 3)
            for dx in (-w / 2 + inset, w / 2 - inset):
                for dy in (-h / 2 + inset, h / 2 - inset):
                    post = cq.Workplane("XY").workplane(offset=z).center(x + dx, y + dy).circle(max(wall * 1.8, mount.holeDiameter)).extrude(top)
                    panel = panel.union(post)
                    hole = cq.Workplane("XY").workplane(offset=-1).center(x + dx, y + dy).circle(mount.holeDiameter / 2).extrude(z + top + 2)
                    panel = panel.cut(hole)
                    if mount.ribCount:
                        rib_length = max(wall * 2.5, 4)
                        rib_x = x + dx + (-rib_length / 2 if dx > 0 else rib_length / 2)
                        panel = panel.union(cq.Workplane("XY").workplane(offset=z).center(rib_x, y + dy).rect(rib_length, wall).extrude(min(top, wall * 2)))
        elif mount.type == "raisedPlatform":
            platform = cq.Workplane("XY").workplane(offset=z + top).center(x, y).rect(w, h).extrude(mount.baseThickness)
            panel = panel.union(platform)
            for dx in (-w / 2 + wall * 1.5, w / 2 - wall * 1.5):
                for dy in (-h / 2 + wall * 1.5, h / 2 - wall * 1.5):
                    panel = panel.union(cq.Workplane("XY").workplane(offset=z).center(x + dx, y + dy).circle(wall).extrude(top))
            if mount.cableOpening:
                cable = cq.Workplane("XY").workplane(offset=z + top - .2).center(x, y).rect(max(8, w * .3), max(5, h * .2)).extrude(mount.baseThickness + .4)
                panel = panel.cut(cable)
        elif mount.type in {"snapFit", "edgeClips"}:
            for dx in (-w / 2 - mount.clearance - wall / 2, w / 2 + mount.clearance + wall / 2):
                upright = cq.Workplane("XY").workplane(offset=z).center(x + dx, y).rect(wall, h + wall * 2).extrude(top + wall)
                hook_x = dx - wall / 2 if dx > x else dx + wall / 2
                hook = cq.Workplane("XY").workplane(offset=z + top).center(x + hook_x, y).rect(wall * 2, h + wall * 2).extrude(wall)
                panel = panel.union(upright).union(hook)
        elif mount.type == "slideRails":
            for dx in (-w / 2 - mount.clearance - wall / 2, w / 2 + mount.clearance + wall / 2):
                rail = cq.Workplane("XY").workplane(offset=z).center(x + dx, y).rect(wall, h + wall * 2).extrude(top)
                ledge_x = dx - wall / 2 if dx > x else dx + wall / 2
                ledge = cq.Workplane("XY").workplane(offset=z + top - wall).center(x + ledge_x, y).rect(wall * 2, h + wall * 2).extrude(wall)
                panel = panel.union(rail).union(ledge)
            panel = panel.union(cq.Workplane("XY").workplane(offset=z).center(x, y + h / 2 + wall / 2).rect(w + wall * 2, wall).extrude(top))
        elif mount.type == "recessedPocket":
            depth = min(mount.baseThickness, project.panel.thickness - project.manufacturing.minimumWallThickness)
            if depth <= 0:
                raise ValueError(f"Pro kapsu „{mount.name}“ nezbývá výrobní stěna.")
            pocket = cq.Workplane("XY").workplane(offset=z - depth).center(x, y).rect(w + mount.clearance, h + mount.clearance).extrude(depth + .1)
            panel = panel.cut(pocket)
        elif mount.type == "dinClip":
            plate = cq.Workplane("XY").workplane(offset=z).center(x, y).rect(w, h).extrude(top)
            hook = cq.Workplane("XY").workplane(offset=z + top).center(x, y + h / 2 - wall).rect(w, wall * 2).extrude(wall * 2)
            panel = panel.union(plate).union(hook)
    panel = panel.combine()
    solids = panel.solids().vals()
    solid = cast(cq.Shape, solids[0]) if solids else None
    if len(solids) != 1 or solid is None or not solid.isValid() or solid.Volume() <= 0:
        raise ValueError("Výsledný panel není jeden platný solid.")
    return panel


def generate_front_panel(project: Project) -> cq.Workplane:
    return build_panel(project)


def generate_internal_panel(project: Project) -> cq.Workplane:
    return build_panel(project)


def generate_component_mount(project: Project) -> cq.Workplane:
    return build_panel(project)


def generate_rack_panel(project: Project) -> cq.Workplane:
    return build_panel(project)


def generate_din_panel(project: Project) -> cq.Workplane:
    return build_panel(project)


def generate_template(project: Project) -> cq.Workplane:
    return build_panel(project)


def build_project(project: Project) -> cq.Workplane:
    generators = {
        "frontPanel": generate_front_panel,
        "internalPanel": generate_internal_panel,
        "componentMount": generate_component_mount,
        "rackPanel": generate_rack_panel,
        "template": generate_template,
    }
    return generators[project.projectType](project)


def build_retaining_frame(mount: ComponentMount) -> cq.Workplane:
    outer = cq.Workplane("XY").rect(mount.width + mount.wallThickness * 4, mount.height + mount.wallThickness * 4).extrude(mount.baseThickness)
    inner = cq.Workplane("XY").rect(mount.width + mount.clearance, mount.height + mount.clearance).extrude(mount.baseThickness + 1)
    frame = outer.cut(inner)
    for x in (-mount.width / 2 - mount.wallThickness, mount.width / 2 + mount.wallThickness):
        for y in (-mount.height / 2 - mount.wallThickness, mount.height / 2 + mount.wallThickness):
            frame = frame.cut(cq.Workplane("XY").center(x, y).circle(mount.holeDiameter / 2).extrude(mount.baseThickness + 1))
    return frame


def printable_objects(project: Project) -> list[tuple[str, cq.Workplane]]:
    objects = [("Hlavní panel", build_project(project))]
    objects.extend((mount.name, build_retaining_frame(mount)) for mount in project.mounts if mount.type == "retainingFrame" or not mount.integrated)
    return objects


def stl_bytes(project: Project) -> bytes:
    with TemporaryDirectory() as directory:
        path = Path(directory) / "panel.stl"
        exporters.export(build_project(project), str(path), tolerance=.03, angularTolerance=.1)
        return path.read_bytes()


def stl_package_bytes(project: Project) -> bytes:
    out = BytesIO()
    with TemporaryDirectory() as directory, ZipFile(out, "w", ZIP_DEFLATED) as archive:
        for index, (name, solid) in enumerate(printable_objects(project), start=1):
            path = Path(directory) / f"{index:02d}.stl"
            exporters.export(solid, str(path), tolerance=.03, angularTolerance=.1)
            archive.writestr(f"{index:02d}-{name}.stl", path.read_bytes())
    return out.getvalue()


def three_mf_bytes(project: Project) -> bytes:
    root = ET.Element("model", {"unit": "millimeter", "xmlns": "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"})
    resources = ET.SubElement(root, "resources")
    build = ET.SubElement(root, "build")
    for index, (name, solid) in enumerate(printable_objects(project), start=1):
        shape = cast(cq.Shape, solid.val())
        vertices, triangles = shape.tessellate(.05)
        obj = ET.SubElement(resources, "object", {"id": str(index), "name": name, "type": "model"})
        mesh = ET.SubElement(obj, "mesh")
        vertex_xml = ET.SubElement(mesh, "vertices")
        for vertex in vertices:
            ET.SubElement(vertex_xml, "vertex", {"x": str(vertex.x), "y": str(vertex.y), "z": str(vertex.z)})
        triangle_xml = ET.SubElement(mesh, "triangles")
        for triangle in triangles:
            ET.SubElement(triangle_xml, "triangle", {"v1": str(triangle[0]), "v2": str(triangle[1]), "v3": str(triangle[2])})
        ET.SubElement(build, "item", {"objectid": str(index)})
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


@app.post("/api/generate/preview")
def generate_preview(request: ExportRequest) -> dict:
    try:
        objects = []
        for name, workplane in printable_objects(request.project):
            shape = cast(cq.Shape, workplane.val())
            vertices, triangles = shape.tessellate(.08)
            box = shape.BoundingBox()
            objects.append({
                "name": name,
                "vertices": [[point.x, point.y, point.z] for point in vertices],
                "triangles": [list(triangle) for triangle in triangles],
                "volume": shape.Volume(),
                "boundingBox": {
                    "min": [box.xmin, box.ymin, box.zmin],
                    "max": [box.xmax, box.ymax, box.zmax],
                },
            })
        return {
            "projectType": request.project.projectType,
            "valid": True,
            "solidCount": len(objects),
            "objects": objects,
        }
    except Exception as exc:
        raise HTTPException(422, detail=f"Přesný náhled selhal: {exc}") from exc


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


@app.post("/api/generate/stl-package")
def generate_stl_package(request: ExportRequest) -> Response:
    try:
        data = stl_package_bytes(request.project)
    except Exception as exc:
        raise HTTPException(422, detail=f"Balíček STL selhal: {exc}") from exc
    return Response(data, media_type="application/zip", headers={"Content-Disposition": 'attachment; filename="panel-parts.zip"'})
