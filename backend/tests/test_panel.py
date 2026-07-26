from io import BytesIO
from zipfile import ZipFile

import pytest

from app.main import Project, build_panel, build_project, printable_objects, stl_bytes, three_mf_bytes


def project() -> Project:
    return Project.model_validate(
        {
            "version": 6,
            "id": "test-panel",
            "name": "Testovací panel",
            "projectType": "frontPanel",
            "panel": {"width": 120, "height": 60, "thickness": 3, "cornerRadius": 4},
            "manufacturing": {
                "globalClearance": 0.2,
                "applyClearanceToCutouts": True,
                "minimumWallThickness": 1.2,
                "minimumFeatureSize": 0.5,
                "meshQuality": "standard",
            },
            "elements": [
                {
                    "id": "hole",
                    "name": "M4",
                    "category": "Montáž",
                    "shape": "circle",
                    "operation": "cutThrough",
                    "x": 20,
                    "y": 20,
                    "diameter": 4.5,
                    "rotation": 0,
                    "locked": False,
                    "hidden": False,
                }
            ],
        }
    )


def test_panel_is_single_valid_solid_with_cutout() -> None:
    solid = build_panel(project()).solids().val()
    expected_without_cutout = 120 * 60 * 3
    assert solid.isValid()
    assert 0 < solid.Volume() < expected_without_cutout


def test_stl_export_has_binary_facets() -> None:
    data = stl_bytes(project())
    assert len(data) > 84


def test_3mf_export_contains_one_panel_in_millimeters() -> None:
    data = three_mf_bytes(project())
    with ZipFile(BytesIO(data)) as archive:
        model = archive.read("3D/3dmodel.model").decode("utf-8")
    assert model.count("<object") == 1
    assert 'unit="millimeter"' in model
    assert "Hlavní panel" in model


def test_internal_features_create_valid_manufacturing_solid() -> None:
    data = project().model_dump()
    data["projectType"] = "internalPanel"
    data["elements"] = [
        {
            "id": "post",
            "name": "PCB sloupek M3",
            "category": "PCB a DIN",
            "shape": "circle",
            "operation": "additive",
            "feature": "pcbStandoff",
            "x": 25,
            "y": 30,
            "diameter": 8,
            "featureHeight": 8,
            "holeDiameter": 3.2,
        },
        {
            "id": "rail",
            "name": "Držák DIN TS35",
            "category": "PCB a DIN",
            "shape": "rectangle",
            "operation": "additive",
            "feature": "dinRailMount",
            "x": 70,
            "y": 30,
            "width": 45,
            "height": 12,
            "featureHeight": 5,
            "holeDiameter": 4.2,
            "spacing": 30,
        },
        {
            "id": "tie",
            "name": "Průvlak pásky",
            "category": "Kabely",
            "shape": "rectangle",
            "operation": "cutThrough",
            "feature": "cableTie",
            "x": 105,
            "y": 30,
            "width": 14,
            "height": 8,
            "spacing": 8,
        },
    ]
    solid = build_panel(Project.model_validate(data)).solids().val()
    assert solid.isValid()
    assert solid.Volume() > 120 * 60 * 3


def project_with_mount(mount_type: str, integrated: bool = True) -> Project:
    data = project().model_dump()
    data["elements"] = []
    data["mounts"] = [
        {
            "id": f"mount-{mount_type}",
            "sourceElementId": "component",
            "name": f"Test {mount_type}",
            "type": mount_type,
            "x": 60,
            "y": 30,
            "width": 30,
            "height": 20,
            "mountHeight": 8,
            "baseThickness": 2,
            "clearance": 0.3,
            "wallThickness": 2,
            "holeDiameter": 3.2,
            "integrated": integrated,
        }
    ]
    return Project.model_validate(data)


def test_integrated_mount_types_are_valid_single_solids() -> None:
    for mount_type in ("standoffs", "raisedPlatform", "snapFit", "slideRails", "recessedPocket", "dinClip"):
        solid = build_panel(project_with_mount(mount_type)).solids().val()
        assert solid.isValid(), mount_type
        assert solid.Volume() > 0, mount_type


def test_retaining_frame_is_separate_printable_3mf_object() -> None:
    mounted = project_with_mount("retainingFrame", integrated=False)
    objects = printable_objects(mounted)
    assert [name for name, _ in objects] == ["Hlavní panel", "Test retainingFrame"]
    data = three_mf_bytes(mounted)
    with ZipFile(BytesIO(data)) as archive:
        model = archive.read("3D/3dmodel.model").decode("utf-8")
    assert model.count("<object") == 2
    assert "Test retainingFrame" in model


def test_overlapping_mounts_report_3d_collision() -> None:
    data = project_with_mount("standoffs").model_dump()
    second = {**data["mounts"][0], "id": "second", "name": "Druhý držák", "x": 65}
    data["mounts"].append(second)
    with pytest.raises(ValueError, match="kolidují v objemu"):
        Project.model_validate(data)


def test_internal_cable_clip_and_template_edge_stop_are_joined_solids() -> None:
    data = project().model_dump()
    data["projectType"] = "template"
    data["elements"] = [
        {
            "id": "stop",
            "name": "Okrajový doraz",
            "category": "Šablona",
            "shape": "rectangle",
            "operation": "additive",
            "feature": "edgeStop",
            "x": 60,
            "y": 3,
            "width": 110,
            "height": 5,
            "featureHeight": 10,
        },
        {
            "id": "drill",
            "name": "Vrtací otvor",
            "category": "Šablona",
            "shape": "circle",
            "operation": "cutThrough",
            "feature": "cutout",
            "x": 20,
            "y": 20,
            "diameter": 5,
        },
    ]
    solid = build_project(Project.model_validate(data)).solids().val()
    assert solid.isValid()
    assert solid.Volume() > 120 * 60 * 3


def test_standoffs_with_ribs_and_platform_cable_opening_are_valid() -> None:
    standoffs = project_with_mount("standoffs")
    standoffs.mounts[0].ribCount = 8
    assert build_project(standoffs).solids().val().isValid()
    platform = project_with_mount("raisedPlatform")
    platform.mounts[0].cableOpening = True
    assert build_project(platform).solids().val().isValid()
