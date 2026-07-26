from io import BytesIO
from zipfile import ZipFile

from app.main import Project, build_panel, stl_bytes, three_mf_bytes


def project() -> Project:
    return Project.model_validate(
        {
            "version": 5,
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
    assert "Technický panel" in model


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
