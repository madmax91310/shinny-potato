"""Fond dérivé ODbL 1.0, data.gouv.fr, IGN Admin Express. Python shapely 2.2, pyproj 3.8."""

import hashlib, json, sys
from pathlib import Path
from shapely.geometry import shape
from shapely.ops import transform, polylabel, unary_union
from shapely.affinity import affine_transform
from pyproj import Transformer

URL = "https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2025/geojson/departements-1000m.geojson"
raw = Path(sys.argv[1]).read_bytes()
assert (
    hashlib.sha256(raw).hexdigest()
    == "c4be02f0454addb63d8a327d008fe983561d3e063340825f953b3a4e59a2198f"
)
features = {
    f["properties"]["code"]: f
    for f in json.loads(raw)["features"]
    if len(f["properties"]["code"]) == 2
    or f["properties"]["code"] in ("971", "972", "973", "974", "976")
}
assert len(features) == 101
out = {}


def fit(codes, x, y, w, h, epsg=2154):
    project = Transformer.from_crs(4326, epsg, always_xy=True).transform
    shapes = {
        c: transform(project, shape(features[c]["geometry"])).buffer(0) for c in codes
    }
    a, b, d, e = unary_union(list(shapes.values())).bounds
    s = min(w / (d - a), h / (e - b))
    for c, g in shapes.items():
        g = affine_transform(
            g, [s, 0, 0, -s, x + w / 2 - s * (d + a) / 2, y + h / 2 + s * (b + e) / 2]
        )
        parts = list(g.geoms) if hasattr(g, "geoms") else [g]
        center = polylabel(max(parts, key=lambda p: p.area), tolerance=0.5)
        path = ""
        for p in parts:
            if p.area < 0.4:
                continue
            for ring in [p.exterior, *p.interiors]:
                path += (
                    "M"
                    + " ".join(f"{round(u)},{round(v)}" for u, v in ring.coords[:-1])
                    + "Z"
                )
        out[c] = dict(
            name=features[c]["properties"]["nom"],
            path=path,
            x=round(center.x),
            y=round(center.y),
        )


fit([c for c in features if len(c) == 2 and c not in ("2A", "2B")], 28, 145, 1024, 883)
fit(["2A", "2B"], 967, 869, 95, 160)
for i, c in enumerate(["971", "972", "973", "974", "976"]):
    fit([c], 34 + i * 206, 1058, 94, 93, 3857)
for c in ("75", "92", "93", "94"):
    features[c]["main"] = out[c]["path"]
fit(["75", "92", "93", "94"], 37, 709, 203, 195)
for c in ("75", "92", "93", "94"):
    out[c]["main"] = features[c]["main"]
print(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
