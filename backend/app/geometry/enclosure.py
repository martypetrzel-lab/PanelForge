"""Autoritativní CadQuery generátor základní šroubovací krabičky."""
from dataclasses import dataclass

import cadquery as cq


@dataclass(frozen=True)
class EnclosureParameters:
    inner_width: float
    inner_depth: float
    inner_height: float
    wall: float
    bottom: float
    lid_thickness: float
    radius: float
    lid_clearance: float
    guide_height: float
    guide_wall: float
    boss_diameter: float
    boss_hole: float

    @property
    def outer_width(self) -> float:
        return self.inner_width + 2 * self.wall

    @property
    def outer_depth(self) -> float:
        return self.inner_depth + 2 * self.wall

    @property
    def outer_height(self) -> float:
        return self.inner_height + self.bottom

    @property
    def inner_radius(self) -> float:
        return max(0.0, self.radius - self.wall)

    def validate(self) -> None:
        if min(self.inner_width, self.inner_depth, self.inner_height) <= 0:
            raise ValueError("Vnitřní rozměry musí být kladné.")
        if self.wall <= 0 or self.bottom <= 0 or self.lid_thickness <= 0:
            raise ValueError("Tloušťky musí být kladné.")
        if not 0.05 <= self.lid_clearance <= 2:
            raise ValueError("Vůle víka musí být mezi 0,05 a 2 mm.")
        if self.radius > min(self.outer_width, self.outer_depth) / 2:
            raise ValueError("Rádius rohů je příliš velký.")
        if self.boss_diameter <= self.boss_hole + 1.2:
            raise ValueError("Sloupek nemá dostatečnou tloušťku kolem otvoru.")


def rounded_prism(width: float, depth: float, height: float, radius: float, z: float = 0) -> cq.Workplane:
    """Jeden sjednocený zaoblený hranol se spodní plochou v z."""
    r = min(max(radius, 0), width / 2, depth / 2)
    if r == 0:
        return cq.Workplane("XY").workplane(offset=z).rect(width, depth).extrude(height)
    core_x = cq.Workplane("XY").workplane(offset=z).rect(width - 2 * r, depth).extrude(height)
    core_y = cq.Workplane("XY").workplane(offset=z).rect(width, depth - 2 * r).extrude(height)
    result = core_x.union(core_y)
    for x in (-width / 2 + r, width / 2 - r):
        for y in (-depth / 2 + r, depth / 2 - r):
            result = result.union(cq.Workplane("XY").workplane(offset=z).center(x, y).circle(r).extrude(height))
    return result.combine()


def boss_positions(p: EnclosureParameters) -> list[tuple[float, float]]:
    inset = max(p.boss_diameter / 2 + 0.8, p.wall + p.boss_diameter / 2)
    x = p.outer_width / 2 - inset
    y = p.outer_depth / 2 - inset
    return [(-x, -y), (x, -y), (x, y), (-x, y)]


def validate_solid(shape: cq.Workplane, name: str) -> None:
    solids = shape.solids().vals()
    if len(solids) != 1:
        raise ValueError(f"{name} musí být právě jeden solid, nalezeno {len(solids)}.")
    solid = solids[0]
    if not solid.isValid() or solid.Volume() <= 0:
        raise ValueError(f"{name} není platný uzavřený solid.")
    box = solid.BoundingBox()
    if min(box.xlen, box.ylen, box.zlen) <= 0:
        raise ValueError(f"{name} má neplatný bounding box.")


def build_body(p: EnclosureParameters) -> cq.Workplane:
    """Boolean outer-cut-inner; následně sjednocené a provrtané rohové sloupky."""
    p.validate()
    outer = rounded_prism(p.outer_width, p.outer_depth, p.outer_height, p.radius)
    inner = rounded_prism(
        p.inner_width,
        p.inner_depth,
        p.inner_height + 1.0,
        p.inner_radius,
        p.bottom,
    )
    body = outer.cut(inner)
    boss_height = p.inner_height - max(p.guide_height + 0.8, 2)
    for x, y in boss_positions(p):
        boss = cq.Workplane("XY").center(x, y).circle(p.boss_diameter / 2).extrude(boss_height + p.bottom)
        hole = cq.Workplane("XY").center(x, y).circle(p.boss_hole / 2).workplane(offset=p.bottom).extrude(boss_height + 1)
        body = body.union(boss).cut(hole)
    body = body.combine()
    validate_solid(body, "Korpus")
    return body


def build_lid(p: EnclosureParameters) -> cq.Workplane:
    """Deska, boolean sjednocené vodicí osazení a shodné otvory pro šrouby."""
    p.validate()
    plate = rounded_prism(p.outer_width, p.outer_depth, p.lid_thickness, p.radius)
    guide_outer_w = p.inner_width - 2 * p.lid_clearance
    guide_outer_d = p.inner_depth - 2 * p.lid_clearance
    guide_inner_w = guide_outer_w - 2 * p.guide_wall
    guide_inner_d = guide_outer_d - 2 * p.guide_wall
    guide_outer = rounded_prism(guide_outer_w, guide_outer_d, p.guide_height, max(0, p.inner_radius - p.lid_clearance), -p.guide_height)
    guide_inner = rounded_prism(guide_inner_w, guide_inner_d, p.guide_height + 1, max(0, p.inner_radius - p.lid_clearance - p.guide_wall), -p.guide_height - .5)
    lid = plate.union(guide_outer.cut(guide_inner))
    for x, y in boss_positions(p):
        cutter = cq.Workplane("XY").workplane(offset=-p.guide_height - 1).center(x, y).circle(p.boss_hole / 2).extrude(p.guide_height + p.lid_thickness + 2)
        lid = lid.cut(cutter)
    lid = lid.combine()
    validate_solid(lid, "Víko")
    return lid
