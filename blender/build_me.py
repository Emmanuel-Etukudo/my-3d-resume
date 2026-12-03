"""
Build web/public/models/me.glb from blender/phone.glb — headless, no Blender UI.

    /Applications/Blender.app/Contents/MacOS/Blender --background --python blender/build_me.py
    # optional: also render a PNG per camera stop (with a test grid on the screen) into a folder
    ... --python blender/build_me.py -- --preview /some/folder

Tweak the look by editing the constants below and re-running.

What it produces (the contract Scene.tsx relies on, see CLAUDE.md):
  - `phone`   : the phone body (all parts joined)
  - `screen`  : the display, own material `ScreenMat`, UVs filling 0–1 upright (portrait)
  - `Camera`  : animated by the clip `CameraAction` @24fps
                frame 0 = hero, frame 50·k = résumé entry k, last frame = works
  - `focus-0`, `focus-1`..`focus-N`, `focus-works` : depth-of-field focus empties

Phone model: "Low Poly Mobile Phone" (https://skfb.ly/owJHu) by kimmy.k is licensed under
Creative Commons Attribution (http://creativecommons.org/licenses/by/4.0/). Modified: re-oriented,
rescaled, parts joined, screen split out with its own material and UVs.
"""

import math
import os
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "phone.glb")
OUT = os.path.join(HERE, "..", "web", "public", "models", "me.glb")

FPS = 24
FRAMES_PER_NODE = 50

# Phone height in scene units. Not real-world size on purpose: Scene.tsx's lights, shadows and
# depth-of-field were tuned for a ~1.9-unit-tall subject, so the phone is sized to match.
PHONE_HEIGHT = 1.2

# Camera lens — same vertical FOV as the original scene (~23°).
CAM_FOV_Y_DEG = 22.9
AUTHOR_ASPECT = 16 / 9  # aspect used to compute horizontal framing (sx)

# Camera stops. Angles are around the phone; the phone stands upright facing the viewer at az=0.
#   frame : animation frame
#   az    : degrees, + = camera moves to the phone's right (we see its right edge)
#   el    : degrees, + = camera above, looking down
#   dist  : distance from the look target
#   roll  : degrees, tilts the shot
#   sx,sy : where the target lands on screen (0..1, 0.5 = centre). The résumé text sits on the
#           right, so timeline stops keep the phone left (sx≈0.35). The hero leaves room on the left.
#   target: point on the phone to look at, in phone space (x right, y up, 0,0 = screen centre)
STOPS = [
    # hero
    dict(frame=0,   az=28,  el=6,   dist=4.4, roll=0,  sx=0.62, sy=0.52, target=(0, 0)),
    # résumé entries 1..6 (oldest → newest)
    dict(frame=50,  az=-16, el=4,   dist=3.6, roll=2,  sx=0.34, sy=0.52, target=(0, 0)),
    dict(frame=100, az=38,  el=10,  dist=3.6, roll=-5, sx=0.35, sy=0.52, target=(0, 0)),
    dict(frame=150, az=-8,  el=25,  dist=3.8, roll=0,  sx=0.35, sy=0.50, target=(0, 0)),
    dict(frame=200, az=-38, el=-12, dist=3.6, roll=5,  sx=0.35, sy=0.52, target=(0, 0)),
    dict(frame=250, az=24,  el=14,  dist=3.6, roll=-3, sx=0.35, sy=0.52, target=(0, 0)),
    dict(frame=300, az=12,  el=5,   dist=3.8, roll=0,  sx=0.35, sy=0.52, target=(0, 0)),
    # works: entrance (gallery slides up) then the phone pans out to the left
    dict(frame=350, az=4,   el=5,   dist=4.0, roll=0,  sx=0.33, sy=0.52, target=(0, 0)),
    dict(frame=400, az=4,   el=5,   dist=4.0, roll=0,  sx=-0.30, sy=0.52, target=(0, 0)),
]
# Résumé entries = stops between the hero and the works tail.
N_ENTRIES = 6
# Easing between stops: "smooth" (ease in/out at every stop) or "linear".
# Scene.tsx already pauses at each stop while scrolling, so this is a gentle extra.
EASE = "smooth"

# Phone body colour (sRGB hex). Graphite, so the screen is the brightest part of the phone.
CASE_COLOR = "#24272d"

# Draco is off: the mesh is tiny (~1.5k verts), and Draco would add a ~300 kB decoder download.
DRACO = False


# ----------------------------------------------------------------------------------------------
def log(*a):
    print("[build_me]", *a)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    preview = None
    if "--preview" in argv:
        preview = os.path.abspath(argv[argv.index("--preview") + 1])
    return preview


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS
    sc.frame_start = 0
    sc.frame_end = STOPS[-1]["frame"]
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"


def import_phone():
    bpy.ops.import_scene.gltf(filepath=SRC)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # The display: the largest mesh using the black PhoneFace material (the others are lenses).
    face = [o for o in meshes if any(s.material and s.material.name.startswith("PhoneFace") for s in o.material_slots)]
    screen = max(face, key=lambda o: o.dimensions.x * o.dimensions.y * o.dimensions.z + sum(o.dimensions))
    front_cam = next(o for o in meshes if o.name.startswith("Camera_Front"))
    # Bake world transforms into the mesh data and drop the Sketchfab empties.
    for o in meshes:
        mw = o.matrix_world.copy()
        o.parent = None
        o.data = o.data.copy()  # some parts share mesh data
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
    for o in [o for o in bpy.data.objects if o.type != "MESH"]:
        bpy.data.objects.remove(o)
    return meshes, screen, front_cam


def centroid(o):
    return sum((v.co for v in o.data.vertices), Vector()) / len(o.data.vertices)


def screen_normal(o):
    n = Vector()
    for p in o.data.polygons:
        n += p.normal * p.area
    return n.normalized()


def orient(meshes, screen, front_cam):
    """Rotate/scale/centre so the phone stands up (+Z), screen facing the viewer (-Y), centred on the screen."""
    n = screen_normal(screen)
    c = centroid(screen)
    up = centroid(front_cam) - c  # the front camera sits at the top of the display side
    up = (up - up.dot(n) * n).normalized()
    right = up.cross(n)
    src = Matrix((right, up, n)).transposed()  # columns: right, up, normal
    tgt = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0))).transposed()  # right=+X, up=+Z, normal=-Y
    rot = (tgt @ src.transposed()).to_4x4()
    for o in meshes:
        o.data.transform(rot)
    # Scale to PHONE_HEIGHT and centre on the screen's centre.
    zs = [(o.matrix_world @ v.co).z for o in meshes for v in o.data.vertices]
    s = PHONE_HEIGHT / (max(zs) - min(zs))
    c = centroid(screen) * s
    m = Matrix.Translation(-c) @ Matrix.Scale(s, 4)
    for o in meshes:
        o.data.transform(m)
    for o in meshes:
        o.data.update()


def finish_screen(screen, meshes):
    """Own material + UVs covering 0..1 upright; nudge it just in front of the body."""
    screen.name = screen.data.name = "screen"
    mat = bpy.data.materials.new("ScreenMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.02, 0.02, 0.025, 1)
    bsdf.inputs["Roughness"].default_value = 0.25
    screen.data.materials.clear()
    screen.data.materials.append(mat)

    vs = screen.data.vertices
    xs = [v.co.x for v in vs]
    zs = [v.co.z for v in vs]
    x0, x1, z0, z1 = min(xs), max(xs), min(zs), max(zs)
    uv = screen.data.uv_layers.active or screen.data.uv_layers.new(name="UVMap")
    for loop in screen.data.loops:
        co = vs[loop.vertex_index].co
        uv.data[loop.index].uv = ((co.x - x0) / (x1 - x0), (co.z - z0) / (z1 - z0))

    # Avoid z-fighting with the case: sit the display slightly in front of anything behind it.
    body_front = min(v.co.y for o in meshes if o is not screen for v in o.data.vertices
                     if x0 < v.co.x < x1 and z0 < v.co.z < z1)
    screen_y = max(v.co.y for v in vs)
    if screen_y > body_front - 0.002:
        dy = (body_front - 0.002) - screen_y
        screen.data.transform(Matrix.Translation((0, dy, 0)))
    screen.data.update()
    w, h = x1 - x0, z1 - z0
    log(f"screen {w:.3f} x {h:.3f} (aspect 1:{h / w:.2f}) at y={max(v.co.y for v in vs):.4f}")
    return dict(w=w, h=h, y=max(v.co.y for v in vs))


def srgb_to_linear(hex_color):
    def ch(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = hex_color.lstrip("#")
    return (ch(h[0:2]), ch(h[2:4]), ch(h[4:6]), 1.0)


def recolor_case():
    mat = bpy.data.materials.get("PhoneCase_Mat")
    if mat and mat.node_tree:
        mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = srgb_to_linear(CASE_COLOR)


def join_body(meshes, screen):
    body = [o for o in meshes if o is not screen]
    with bpy.context.temp_override(active_object=body[0], selected_editable_objects=body, selected_objects=body):
        bpy.ops.object.join()
    body[0].name = body[0].data.name = "phone"
    return body[0]


def ease(t):
    if EASE == "linear":
        return t
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def camera_at(stop, screen_y):
    """World matrix for a stop's parameters."""
    az, el, roll = (math.radians(stop[k]) for k in ("az", "el", "roll"))
    tx, tz = stop["target"]
    target = Vector((tx, screen_y, tz))
    d = stop["dist"]
    offset = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * d
    pos = target + offset
    q = (target - pos).to_track_quat("-Z", "Y")  # Blender cameras look down -Z, +Y up
    q = q @ Quaternion((0, 0, 1), roll)
    # Frame the target at (sx, sy) by sliding the camera sideways (keeps the view direction).
    tan_y = math.tan(math.radians(CAM_FOV_Y_DEG) / 2)
    tan_x = tan_y * AUTHOR_ASPECT
    rot = q.to_matrix()
    pos = pos - rot.col[0] * (stop["sx"] - 0.5) * 2 * tan_x * d - rot.col[1] * (stop["sy"] - 0.5) * 2 * tan_y * d
    return pos, q


def stop_at_frame(f):
    for a, b in zip(STOPS, STOPS[1:]):
        if a["frame"] <= f <= b["frame"]:
            t = ease((f - a["frame"]) / (b["frame"] - a["frame"]))
            s = {k: lerp(a[k], b[k], t) for k in ("az", "el", "dist", "roll", "sx", "sy")}
            s["target"] = tuple(lerp(a["target"][i], b["target"][i], t) for i in range(2))
            return s
    return STOPS[-1]


def add_camera(screen_y):
    data = bpy.data.cameras.new("Camera")
    data.sensor_fit = "VERTICAL"
    data.angle_y = math.radians(CAM_FOV_Y_DEG)
    data.clip_start, data.clip_end = 0.1, 100
    cam = bpy.data.objects.new("Camera", data)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    cam.rotation_mode = "QUATERNION"
    prev = None
    # Bake every frame: interpolating orbit parameters keeps the camera on a smooth arc around the
    # phone (keying only the stops would cut straight lines through it).
    for f in range(STOPS[0]["frame"], STOPS[-1]["frame"] + 1):
        pos, q = camera_at(stop_at_frame(f), screen_y)
        if prev is not None and prev.dot(q) < 0:
            q.negate()
        prev = q
        cam.location = pos
        cam.rotation_quaternion = q
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_quaternion", frame=f)
    cam.animation_data.action.name = "CameraAction"
    return cam


def add_focus(screen_y):
    names = ["focus-0"] + [f"focus-{i}" for i in range(1, N_ENTRIES + 1)] + ["focus-works"]
    for name in names:
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.05
        e.location = (0, screen_y, 0)  # screen centre, so depth-of-field keeps the screenshot sharp
        bpy.context.scene.collection.objects.link(e)
    return names


def export():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(OUT),
        export_format="GLB",
        export_cameras=True,
        export_animations=True,
        export_frame_range=True,
        export_yup=True,
        export_apply=True,
        export_draco_mesh_compression_enable=DRACO,
    )


def preview(folder):
    """Render one PNG per stop with a test grid on the screen (checks framing + UV orientation)."""
    os.makedirs(folder, exist_ok=True)
    img = bpy.data.images.new("uvtest", 512, 1024)
    img.generated_type = "COLOR_GRID"
    mat = bpy.data.materials["ScreenMat"]
    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    mat.node_tree.links.new(tex.outputs["Color"], mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    for s in STOPS:
        sc.frame_set(s["frame"])
        sc.render.filepath = os.path.join(folder, f"stop-{s['frame']:03d}.png")
        bpy.ops.render.render(write_still=True)
    log("previews ->", folder)


def main():
    preview_dir = parse_args()
    reset_scene()
    meshes, screen, front_cam = import_phone()
    orient(meshes, screen, front_cam)
    info = finish_screen(screen, meshes)
    recolor_case()
    join_body(meshes, screen)
    add_camera(info["y"])
    names = add_focus(info["y"])
    export()
    log(f"wrote {os.path.abspath(OUT)} ({os.path.getsize(OUT) / 1024:.0f} kB)")
    log("FOCUS_POINTS for web/src/data/focusPoints.ts:")
    print("export const FOCUS_POINTS = [" + ", ".join(f"'{n}'" for n in names[1:-1]) + "] as const")
    if preview_dir:
        preview(preview_dir)


main()
