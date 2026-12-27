"""Genera los 4 modelos de herramientas (.glb) por código, sin Blender.

Convenciones (ver CLAUDE.md):
  - La punta está exactamente en (0, 0, 0) y el cuerpo se extiende hacia +Z.
  - Unidades en metros, < 300 triángulos y < 30 KB por modelo.
  - El material "AccentColor" es el que la app recolorea en tiempo real.

Uso:  .venv/bin/python scripts/generate_tools_glb.py
"""

import logging
from pathlib import Path

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

# Sin scipy, trimesh calcula las normales con numpy y lo avisa con un traceback inofensivo.
logging.getLogger("trimesh").setLevel(logging.CRITICAL)

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "assets" / "models"
MAX_TRIANGLES = 300
MAX_BYTES = 30 * 1024

COLORS = {
    "AccentColor": (59, 130, 246),
    "Wood": (222, 184, 135),
    "DarkPlastic": (45, 49, 56),
    "LightPlastic": (225, 226, 222),
    "Metal": (170, 175, 182),
    "Rubber": (236, 160, 160),
}


def lathe(profile, sections):
    """Superficie de revolución sobre Z. `profile` es una lista de (z, radio).

    Cada tramo tiene sus propios vértices: el sombreado queda suave alrededor
    del eje y con arista marcada entre tramos.
    """
    angles = np.linspace(0, 2 * np.pi, sections, endpoint=False)
    ring = np.column_stack([np.cos(angles), np.sin(angles)])
    vertices, faces = [], []
    for (z0, r0), (z1, r1) in zip(profile, profile[1:]):
        base = len(vertices)
        for z, r in ((z0, r0), (z1, r1)):
            vertices.extend([x * r, y * r, z] for x, y in ring)
        for i in range(sections):
            j = (i + 1) % sections
            a, b, c, d = base + i, base + j, base + sections + i, base + sections + j
            # Un radio 0 colapsa el anillo: se omite el triángulo degenerado.
            if r0 > 0:
                faces.append([a, b, d])
            if r1 > 0:
                faces.append([a, d, c])
    return trimesh.Trimesh(vertices, faces, process=False)


def box(width, height, z0, z1):
    mesh = trimesh.creation.box(extents=(width, height, z1 - z0))
    mesh.apply_translation([0, 0, (z0 + z1) / 2])
    mesh.unmerge_vertices()  # caras planas con aristas marcadas
    return mesh


# herramienta -> [(material, malla), ...]
TOOLS = {
    "pencil": [
        ("AccentColor", lathe([(0, 0), (0.005, 0.0011)], 6)),
        ("Wood", lathe([(0.005, 0.0011), (0.020, 0.0040)], 6)),
        ("AccentColor", lathe([(0.020, 0.0040), (0.140, 0.0040)], 6)),
        ("Metal", lathe([(0.140, 0.0043), (0.150, 0.0043)], 12)),
        ("Rubber", lathe([(0.150, 0.0040), (0.160, 0.0036), (0.160, 0)], 12)),
    ],
    "pen": [
        ("AccentColor", lathe([(0, 0), (0.003, 0.0008)], 12)),
        ("Metal", lathe([(0.003, 0.0008), (0.018, 0.0040)], 12)),
        ("DarkPlastic", lathe([(0.018, 0.0045), (0.115, 0.0050)], 12)),
        ("AccentColor", lathe([(0.115, 0.0054), (0.140, 0.0050), (0.140, 0)], 12)),
    ],
    "marker": [
        ("AccentColor", lathe([(0, 0), (0.003, 0.0025), (0.010, 0.0030)], 12)),
        ("DarkPlastic", lathe([(0.010, 0.0045), (0.022, 0.0085)], 12)),
        ("LightPlastic", lathe([(0.022, 0.0090), (0.100, 0.0090)], 12)),
        ("AccentColor", lathe([(0.100, 0.0095), (0.130, 0.0095), (0.130, 0)], 12)),
    ],
    "eraser": [
        ("Rubber", box(0.024, 0.012, 0, 0.022)),
        ("AccentColor", box(0.026, 0.014, 0.022, 0.060)),
    ],
}


def build(name, parts):
    # Una malla por material para gastar los mínimos draw calls en el visor.
    by_material = {}
    for material, mesh in parts:
        by_material.setdefault(material, []).append(mesh)

    scene = trimesh.Scene()
    for material, meshes in by_material.items():
        mesh = trimesh.util.concatenate(meshes)
        mesh.visual = trimesh.visual.TextureVisuals(
            material=PBRMaterial(
                name=material,
                baseColorFactor=[*COLORS[material], 255],
                metallicFactor=0.0,
                roughnessFactor=0.6,
            )
        )
        scene.add_geometry(mesh, node_name=material, geom_name=f"{name}_{material}")

    data = scene.export(file_type="glb", include_normals=True)
    triangles = sum(len(g.faces) for g in scene.geometry.values())
    lo, hi = scene.bounds

    # Si algo rompe las reglas, no se escribe el archivo.
    assert triangles < MAX_TRIANGLES, f"{name}: {triangles} triángulos"
    assert len(data) < MAX_BYTES, f"{name}: {len(data)} bytes"
    assert abs(lo[2]) < 1e-9 and hi[2] > 0, f"{name}: la punta no está en z=0"
    assert np.allclose(lo[:2] + hi[:2], 0, atol=1e-6), f"{name}: no está centrado"
    assert "AccentColor" in by_material, f"{name}: falta AccentColor"

    (OUT_DIR / f"{name}.glb").write_bytes(data)
    print(f"{name:<8}{triangles:>5} triángulos {len(data) / 1024:>6.1f} KB  largo {hi[2] * 100:.1f} cm")


if __name__ == "__main__":
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for tool, tool_parts in TOOLS.items():
        build(tool, tool_parts)
