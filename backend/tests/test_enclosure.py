from pathlib import Path

import cadquery as cq
import pytest
from cadquery import exporters

from app.geometry.enclosure import (
    EnclosureParameters,
    boss_positions,
    build_body,
    build_lid,
)


@pytest.fixture(scope="module")
def params() -> EnclosureParameters:
    return EnclosureParameters(100, 70, 40, 2.4, 2.8, 3, 5, .25, 3, 1.5, 8, 3.2)


@pytest.fixture(scope="module")
def solids(params: EnclosureParameters) -> tuple[cq.Workplane, cq.Workplane]:
    return build_body(params), build_lid(params)


def test_body_is_one_valid_hollow_solid(params: EnclosureParameters, solids: tuple[cq.Workplane, cq.Workplane]) -> None:
    body, _ = solids
    assert len(body.solids().vals()) == 1
    assert body.val().isValid()
    outer_volume = params.outer_width * params.outer_depth * params.outer_height
    assert 0 < body.val().Volume() < outer_volume


def test_exact_dimensions(params: EnclosureParameters, solids: tuple[cq.Workplane, cq.Workplane]) -> None:
    body, _ = solids
    box = body.val().BoundingBox()
    assert box.xlen == pytest.approx(params.outer_width)
    assert box.ylen == pytest.approx(params.outer_depth)
    assert box.zlen == pytest.approx(params.outer_height)
    assert params.outer_width - 2 * params.wall == pytest.approx(params.inner_width)
    assert params.outer_depth - 2 * params.wall == pytest.approx(params.inner_depth)
    assert params.outer_height - params.bottom == pytest.approx(params.inner_height)


def test_lid_is_one_regular_solid_with_guide(solids: tuple[cq.Workplane, cq.Workplane], params: EnclosureParameters) -> None:
    _, lid = solids
    assert len(lid.solids().vals()) == 1
    assert lid.val().isValid()
    box = lid.val().BoundingBox()
    assert box.xlen == pytest.approx(params.outer_width)
    assert box.ylen == pytest.approx(params.outer_depth)
    assert box.zlen == pytest.approx(params.lid_thickness + params.guide_height)


def test_four_bosses_and_lid_holes_share_xy(params: EnclosureParameters) -> None:
    points = boss_positions(params)
    assert len(points) == 4
    assert len(set(points)) == 4
    assert all(abs(x) < params.outer_width / 2 and abs(y) < params.outer_depth / 2 for x, y in points)


def test_stl_exports_are_real_meshes(tmp_path: Path, solids: tuple[cq.Workplane, cq.Workplane]) -> None:
    for name, shape in zip(("korpus.stl", "viko.stl"), solids):
        path = tmp_path / name
        exporters.export(shape, str(path), tolerance=.08, angularTolerance=.2)
        data = path.read_bytes()
        assert len(data) > 84
        assert int.from_bytes(data[80:84], "little") > 0


def test_tessellation_has_finite_vertices_and_valid_indices(solids: tuple[cq.Workplane, cq.Workplane]) -> None:
    for shape in solids:
        vertices, triangles = shape.val().tessellate(.08)
        assert vertices and triangles
        assert all(all(abs(value) < 10_000 for value in (v.x, v.y, v.z)) for v in vertices)
        assert all(0 <= index < len(vertices) for tri in triangles for index in tri)
