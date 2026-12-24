class_name Pictures
extends Node
## Small pictures for the buttons. Drawn a few at a time in a corner nobody sees, and kept.

const SHOTS := { # which parts to show, where to look, how much to fit, how far to turn
	"head": [["head", "eyes"], 0., .52], "hair": [["head", "eyes", "hair"], .02, .55], "top": [["head", "eyes", "top"], .13, .66], "eyes": [["head", "eyes"], "face", .25], "mouth": [["head", "eyes", "mouth"], "face", .25], "cheeks": [["head", "eyes", "cheeks"], "face", .30], "pat2": [["head", "eyes"], 0., .52], "glow": [["head", "eyes", "mouth", "cheeks", "body", "armL", "armR", "legL", "legR"], "all", .84],
	"outfit": [["body", "armL", "armR", "legL", "legR"], .16, .50], "sleeves": [["body", "armL", "armR"], .24, .42], "shoes": [["legL", "legR"], "feet", .27], "neck": [["body", "neck"], .34, .36], "back": [["body", "armL", "armR", "legL", "legR", "fixed", "sideL", "sideR", "tail"], .26, .72, PI + .55], "held": [["armR", "body", "held", "spin"], .36, .66], "pat": [["body", "armL", "armR"], .16, .44]}
const STAGES := 4

class Stage:
	var port := SubViewport.new()
	var cam := Camera3D.new()
	var root := Node3D.new()
	var folk: Folk
	var row := 0
	var job := []

var paper := ShaderMaterial.new()
var kept := {}
var queue := []
var stages: Array[Stage] = []

func _ready() -> void:
	paper.shader = load("res://shaders/thumb.gdshader")
	paper.set_shader_parameter("paints", Paint.texture)
	for i in STAGES:
		var s := Stage.new()
		s.port.own_world_3d = true
		s.port.transparent_bg = true
		s.port.msaa_3d = Viewport.MSAA_4X
		s.port.render_target_update_mode = SubViewport.UPDATE_DISABLED
		s.cam.projection = Camera3D.PROJECTION_ORTHOGONAL
		s.port.add_child(s.cam)
		s.port.add_child(s.root)
		add_child(s.port)
		s.cam.make_current()
		stages.append(s)
	RenderingServer.frame_post_draw.connect(_collect)

## Fills `into` with a picture of a thing, now or in a moment.
func thing(into: TextureRect, kind: String, dye := "", pat := 0, close := 1., px := 192) -> void: _ask(into, "%s.%s.%d.%.2f.%d" % [kind, dye, pat, close, px], px, _set_thing.bind(kind, dye, pat, close))
func flower(into: TextureRect, kind: int, has: bool) -> void: _ask(into, "flower%d.%s" % [kind, has], 168, _set_flower.bind(kind, has))
func piece(into: TextureRect, part: String, i: int, look: Dictionary) -> void:
	var d := look.duplicate()
	d[part] = i
	_ask(into, "%s.%s" % [part, Rules.pack_look(d)], 192, _set_piece.bind(part, d))
func _ask(into: TextureRect, key: String, px: int, set_up: Callable) -> void:
	if kept.has(key): into.texture = kept[key]
	else: queue.append([into, key, px, set_up])

func _process(_dt: float) -> void:
	for s in stages:
		while not queue.is_empty() and s.job.is_empty():
			var j: Array = queue.pop_front()
			if not is_instance_valid(j[0]) or j[0].is_queued_for_deletion(): continue
			if kept.has(j[1]):
				j[0].texture = kept[j[1]]
				continue
			s.job = j
			s.port.size = Vector2i.ONE * j[2]
			j[3].call(s)
			s.port.render_target_update_mode = SubViewport.UPDATE_ONCE

func _collect() -> void:
	for s in stages:
		if s.job.is_empty() or s.job.size() == 4 and _wait_one(s): continue
		var im := s.port.get_texture().get_image()
		if im:
			im.generate_mipmaps()
			var t := ImageTexture.create_from_image(im)
			if kept.size() > 700: kept.clear()
			kept[s.job[1]] = t
			if is_instance_valid(s.job[0]): s.job[0].texture = t
		for c in s.root.get_children(): c.queue_free()
		if s.folk: Paint.drop(s.folk.row)
		Paint.drop(s.row)
		s.folk = null
		s.row = 0
		s.job = []
## A stage asked for during this frame is drawn in this same frame, but colours reach the GPU at its end: wait one more.
func _wait_one(s: Stage) -> bool:
	s.job.append(true)
	s.port.render_target_update_mode = SubViewport.UPDATE_ONCE
	return true

func _aim(s: Stage, yaw: float, tilt: float, at: Vector3, half: float) -> void:
	var out := Vector3(sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt))
	s.cam.size = half * 2.
	s.cam.near = .1
	s.cam.far = 40.
	s.cam.transform = Transform3D(Basis.looking_at(-out), at + out * 15.)

func _set_thing(s: Stage, kind: String, dye: String, pat: int, close: float) -> void:
	var d: Dictionary = Bank.data.things[kind]
	var info: Dictionary = Bank.game.things[kind]
	var c := Paint.at(1., {})
	var slot: int = Paint.slot[info.dyes[0]]
	if dye != "":
		c[slot] = People.dye(dye)
		if info.dyes.size() > 1: c[Paint.slot[info.dyes[1]]] = Paint.shade(c[slot], .22)
	s.row = Paint.own(c)
	var m := Bank.node(s.root, Bank.shape("thing:" + kind), false)
	m.material_override = paper
	var pc := Paint.print_on(c[slot])
	var all: Array[MeshInstance3D] = [m]
	var rest := World.Thing.new() # its moving pieces, at rest
	rest.d = d
	if d.tips: rest.swing = d.sway
	for p: Dictionary in d.parts:
		var q := Bank.node(s.root, Bank.shape("thing:" + ("card0" if p.how == "card" else p.mesh)), false)
		q.material_override = paper
		q.transform = ((get_parent() as UI).game.world as World).part(rest, p, Transform3D.IDENTITY)
		all.append(q)
	for q in all:
		q.set_instance_shader_parameter("body", Vector4(1, .105, .5, s.row))
		q.set_instance_shader_parameter("prints", Vector4(pat, slot, 0, -1))
		q.set_instance_shader_parameter("print_col", Vector4(pc.r, pc.g, pc.b, 6))
		q.set_instance_shader_parameter("tint", Vector4(1.45, 1.32, 1.1, 0))
	var w: float = d.size[0]
	var l: float = d.size[1]
	const YAW := .62
	var half := maxf(maxf((w * cos(YAW) + l * sin(YAW)) / 2., (d.tall * cos(.5) + (w * sin(YAW) + l * cos(YAW)) * sin(.5)) / 2. * .96), .42) * 1.06 * close
	_aim(s, YAW, .5, Vector3(0, d.tall * .47, 0), half)

func _set_flower(s: Stage, kind: int, has: bool) -> void:
	var c := Paint.at(1., {})
	var f: Dictionary = Bank.game.flowers[kind]
	for q: Array in [["a2", f.a], ["chair2", f.b], ["a1", f.c]]: c[Paint.slot[q[0]]] = Color(q[1] as String)
	if not has: c.fill(Color(.56, .53, .46))
	s.row = Paint.own(c)
	var m := Bank.node(s.root, Bank.shape("thing:flower%d" % kind), false)
	m.material_override = paper
	m.set_instance_shader_parameter("body", Vector4(1, .105, .5, s.row))
	m.set_instance_shader_parameter("print_col", Vector4(1, 1, 1, 6))
	m.set_instance_shader_parameter("tint", Vector4(1.35, 1.25, 1.1, 0) if has else Vector4(.9, .9, .9, 0))
	var low := kind == 3 # the bluebell hangs its head
	_aim(s, .5, .62, Vector3(.07 if low else 0., .30 if low else .36, 0), .23 if low else .19)

func _set_piece(s: Stage, part: String, d: Dictionary) -> void:
	var q: Array = SHOTS[part]
	s.folk = Folk.new(s.root, d, 6)
	s.folk.draw(0, 1, true, [])
	for k: String in s.folk.node:
		s.folk.node[k].visible = k in q[0]
		s.folk.node[k].material_override = paper
	var hy: float = d.tall + s.folk.suit.T
	var y: float = 0.
	if q[1] is String: y = hy + s.folk.head.face * d.big - .01 if q[1] == "face" else .13 if q[1] == "feet" else .72
	elif "head" in q[0]: y = hy + (s.folk.head.h * .5 + q[1]) * d.big
	else: y = d.tall + q[1]
	_aim(s, q[3] if q.size() > 3 else -.1 if part == "held" else .28, .16, Vector3(.22 if part == "held" else 0., y, 0), q[2])
