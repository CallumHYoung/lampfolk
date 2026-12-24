class_name World
extends Node3D
## One place at a time: its walls, its furniture, and everyone in it. Knows how to walk, sit, move furniture and draw.
## It knows nothing about money or other computers: the signals tell game.gd what happened. The twin of web/js/world.js.
## Spots on the floor are Vector2(x, z).

signal sat(t: Thing, i: int)
signal act_ended
signal stepped(a: Actor)
signal door(i: int)
signal thud(t: Thing)

const SPEED := 2.35
const BULBS := ["persimmon", "butter", "rose", "mint", "honey", "lilac", "coral", "butter"]
const STRIPS := ["rice", "blush", "butter", "mint", "sky", "lilac"]
const ID_DOOR := 86
const ID_CRANE := 87
const ID_LETTER := 88
const ID_POT := 90
const ID_FLASH := 91
const ID_HOUSE := 100
const ID_FOLK := 130
const NOWHERE := Vector2(INF, INF)

class Thing:
	var kind := ""
	var id := 0
	var d := {}      ## its shape: size, tall, bulb ...
	var info := {}   ## its rules: price, use, seats ...
	var x := 0.
	var z := 0.
	var tx := 0.
	var tz := 0.
	var q := 0.
	var yaw := 0.
	var y := 0.
	var vy := 0.
	var lx := 0.
	var lz := 0.
	var open := 1.
	var vo := 0.
	var wait := 0.
	var lit := 1.
	var glow := 1.
	var dye := ""
	var pat := 0
	var off := false
	var grow := 5
	var wet := ""
	var size := 1.
	var swing := 0.
	var vs := 0.
	var row := 0
	var worn := ""
	var node: MeshInstance3D
	var bloom: MeshInstance3D
	var strips: Array[MeshInstance3D] = []
	var parts: Array[MeshInstance3D] = [] ## pieces of it that move by themselves
	var blooms := {}                     ## flowers standing on it
	var up := 0.          ## how far a garden bed has come up
	var game := {}        ## a sumo match: pos, at, push, t0, lost, fall
	var line := -1        ## which line of which play the theatre is on
	var card := 1.        ## how far its card has slid in
	var busy := 0         ## fireworks and cameras: not again before this moment

class Actor:
	var f: Folk
	var look := {}
	var x := 0.
	var y := 0.
	var z := 0.
	var yaw := 0.
	var sit := 0.
	var on := {}        ## {t, i} while on a seat
	var arc := {}       ## the hop between floor and seat
	var path: Array = []
	var goal := {}
	var act := ""
	var left := 0.
	var hello := 0.
	var bowing := 0.
	var reaching := 0.
	var turn: Variant = null
	var goto: Variant = null
	var steer: Variant = null
	var next := Callable()
	var through := false
	var foot := 0
	var name := ""
	var pid := ""
	var npc := {}
	var last := ""
	var k: Variant = null
	var l: Variant = null
	var bubble: Control
	var bubble_left := 0.
	func at() -> Vector2: return Vector2(x, z)
	func wear(to: Dictionary) -> void:
		look = to
		dress()
	func dress() -> void:
		var h := "Teacup" if act == "tea" else "Book" if act == "read" else ""
		var d := look.duplicate()
		if h != "": d.held = (Bank.data.parts.held[1] as Array).find(h)
		f.wear(d)
	## wave, bow, jump and reach are quick; dance, tea, read, koto and sit last until something else happens
	func do(a: String) -> void:
		if a == "wave": hello = 1.7
		elif a == "bow": bowing = 1.3
		elif a == "reach": reaching = .7
		elif a == "jump": f.vh = 3.4
		else:
			var was := act
			act = a
			left = 45. if a == "tea" else 60. if a == "read" else 1.2 if a == "drum" else 4. if a == "koto" else 1e9
			if was != a and (was in ["tea", "read"] or a in ["tea", "read"]): dress()
	func head() -> Vector3: return Vector3(x, y + f.hop + (.55 if f.lie > .5 else f.high * (.82 if sit > .5 else 1.)), z)

class House:
	var info := {}
	var open := 0.
	var lit := 0.
	var row := 0
	var seen := ""
	var node: MeshInstance3D
	var panels: Array[MeshInstance3D] = []
	var lamp: MeshInstance3D

var calm := false
var things: Array[Thing] = []
var people: Array[Actor] = []
var me: Actor
var n := 7
var quarter := 0
var up4: Array[float] = [1., 1., 0., 0.]
var zoom := 1.
var clock := 3.
var editing := false
var sel: Thing
var drag := {}
var houses: Array[House] = []
var room := {}
var crane := {}
var letter := {}
var song := {}
var hint := {}
var yaw := PI / 4
var spin := false
var dooropen := 0.
var target := Vector3(3.5, 1.7, 3.5)
var aim := Vector3(3.5, 1.7, 3.5)
var ppu := 60.
var mid := Vector2()
var area := Rect2()
var settled := false
var lamps: Array = []

var _shell := {}
var _walls: Array[MeshInstance3D] = []
var _panels: Array[MeshInstance3D] = []
var _baubles: Array = [[], []]
var _pond := []
var _extra := {}
var _tints := {}
var _here: Node3D
var flower := {}        ## by the door: kind, pid, mine, picked, x, z, go
var flashes: Array = [] ## fireworks lighting the room: at, k, col, i
var bloom := 0          ## which garden beds are open
var focus: Thing        ## the camera leans in on this
var _near := 1.
var _want := Vector2()

static func ease_to(a: float, b: float, k: float) -> float: return a + (b - a) * (1. - exp(-k))
static func wrap_angle(a: float) -> float: return wrapf(a, -PI, PI)
static func jround(v: float) -> float: return floorf(v + .5)
static func flicker(v: float) -> float: return 0. if v <= 0. else 1. if v >= 1. else v * (1. if sin(v * 44.) > -.2 else .3)

func _ready() -> void:
	_here = Node3D.new()
	add_child(_here)
	for i in 10: _pond.append([_piece("w:d:lily", true, self), null])
	for i in 2: _pond.append([_piece("w:d:lotus", true, self), null])
	for i in 5: _pond.append([_piece("w:d:boat", true, self), null])

func _piece(shape: String, casts := true, parent: Node = null) -> MeshInstance3D: return Bank.node(parent if parent else _here, Bank.shape(shape), casts)
func _tell(m: MeshInstance3D, what: StringName, v: Variant) -> void: m.set_instance_shader_parameter(what, v)
func _k(slot: String) -> int: return Paint.slot[slot]
## A palette row that is the room's own but for one colour. Shared by everything that asks for the same one.
func tinted(slot: String, c: Color) -> int:
	var key := slot + c.to_html()
	if not _tints.has(key): _tints[key] = Paint.like_room({_k(slot): c})
	return _tints[key]

# ---------- going somewhere
func enter(r: Dictionary, from: String) -> void:
	for a in people.duplicate(): if a != me: drop(a)
	for t in things: _lose(t)
	things.clear()
	for h in houses: if h: _lose_house(h)
	houses.clear()
	for c in _here.get_children(): c.queue_free()
	_shell = {}
	_walls = []
	_panels = []
	_baubles = [[], []]
	_extra = {}
	room = r
	n = int(r.size)
	if r.get("deck"): quarter = 0
	yaw = PI / 4 + quarter * PI / 2
	sel = null
	drag = {}
	editing = false
	crane = {}
	letter = {}
	song = {}
	hint = {}
	flower = {}
	flashes = []
	bloom = 0
	focus = null
	dooropen = 0.
	_build()
	var i := 0
	for t: Array in r.get("things", []):
		fold(make(t), i * .05)
		i += 1
	set_houses(r.get("houses", []))
	if me:
		var a := arrival(from)
		var w := randf() * TAU
		var far := .2 + randf() * .8
		var p: Vector2 = a[1] + Vector2(cos(w) * far, sin(w) * far * .6)
		if blocked(p) or not clear(a[1], p): p = a[1]
		me.x = a[0].x
		me.z = a[0].y
		me.y = 0.
		me.sit = 0.
		me.on = {}
		me.arc = {}
		me.goal = {}
		me.through = false
		me.next = Callable()
		me.path = [p]
		if str(room.get("id", "")).begins_with("home:"):
			var inside_ := Vector2(n / 2., .5)
			for q: Vector2 in ([] if room.get("mine", false) else [Vector2(.9, .95), Vector2(1.5, 1.9)]) + [Vector2(-1.7, 1.7), Vector2(-1.2, 2.3), Vector2(.9, 2.5)]:
				var beside := q + Vector2(n / 2. + randf() * .4, randf() * .25)
				if blocked(beside) or not clear(inside_, beside): continue
				me.path = [inside_, beside] # you stop to one side, not in front of the flower or the letter
				break
		me.yaw = atan2(p.x - me.x, p.y - me.z)
		if me.act != "": me.do("")
		me.f.fold(.25)

## Where you come in, and where you walk to from there. Everyone ends up at a slightly different spot.
func arrival(from: String) -> Array:
	if room.get("doors"):
		for i in houses.size():
			if houses[i] and houses[i].info.get("id") == from:
				var h := house_at(i)
				return [h[0] - h[1] * .4, h[0] + h[1] * .9]
		if from == "garden":
			for t in things:
				if t.info.use == "way": return [Vector2(t.tx, t.tz), Vector2(t.tx, t.tz) + Vector2(sin(t.yaw), cos(t.yaw)) * 1.25]
		return [Vector2(n - .5, 7.2 / 9. * n), Vector2(n - 2., 7.2 / 9. * n)]
	return [Vector2(n / 2., -.62), Vector2(n / 2., 1.25)]

## Someone is already standing where you were heading: a clear spot close by instead.
func make_way() -> void:
	if me.path.is_empty(): return
	var p: Vector2 = me.path[-1]
	var room_at := func(q: Vector2) -> float:
		var s := 9.
		for o in people: if o != me: s = minf(s, (o.goto if o.goto != null else o.at()).distance_to(q))
		return s
	var best := p
	var s: float = room_at.call(p)
	if s > .95: return
	for i in 40:
		var r := .45 + i * .025
		var q := p + Vector2.from_angle(i * 2.4) * r
		if not inside(q) or blocked(q) or not clear(p, q): continue
		var k: float = minf(1.1, room_at.call(q)) - r * .05
		if k > s:
			s = k
			best = q
	if best != p: me.path.append(best)

func _build() -> void:
	if room.get("deck"):
		_shell.deck = _piece("w:garden%d" % n if room.get("garden") else "w:deck%d" % n)
		if room.get("posts"): _shell.posts = _piece("w:posts%d" % n)
		if room.get("doors"): _shell.pier = _piece("w:pier%d" % n)
		if room.get("exit"): _shell.pier = _piece("w:step%d" % n)
	else:
		_shell.base = _piece("w:base%d" % n)
		_shell.mat = _piece("w:mat")
		for i in 4: _walls.append(_piece("w:wall%d:%d" % [i, n], false))
		_shell.porch = _piece("w:porch%d" % n, false)
		for s in 2: _panels.append(_piece("w:door", false))
		for m: MeshInstance3D in [_shell.porch] + _panels:
			_tell(m, "body", Vector4(1.6, .105, 1, 0))
			_tell(m, "print_col", Vector4(1, 1, 1, ID_DOOR))
		var hangs: Array = Bank.data.hangs[str(n)]
		for k in 2:
			for i in hangs.size():
				var b := _piece("w:bauble")
				_tell(b, "body", Vector4(.13, .044, 1, tinted("shade", People.dye(BULBS[(i + k * 3) % 8]))))
				_tell(b, "print_col", Vector4(1, 1, 1, 64 + k * 11 + i))
				_baubles[k].append(b)
	_extra.ring = _piece("w:ring", false)

func set_houses(list: Array) -> void:
	for i in list.size():
		var info: Variant = list[i]
		if i >= houses.size(): houses.append(null)
		if info == null: continue
		if houses[i] == null:
			var h := House.new()
			h.lit = 1. if info.on else 0.
			h.node = _piece("thing:gate" if room.get("garden") else "w:house")
			if not room.get("garden"):
				for s in 2: h.panels.append(_piece("w:hpanel"))
				h.lamp = _piece("w:hlamp")
			houses[i] = h
		houses[i].info = info

func _lose_house(h: House) -> void: Paint.drop(h.row)
## Where house i stands, and which way it faces.
func house_at(i: int) -> Array:
	var per := 1 if room.get("exit") else 4
	var c := ((i % per) + .5) * n / per
	return [Vector2(c, 0), Vector2(0, 1)] if i < per else [Vector2(0, c), Vector2(1, 0)]

# ---------- furniture
func make(l: Array) -> Thing:
	var t := Thing.new()
	var used := things.map(func(o: Thing) -> int: return o.id)
	t.id = 6
	while t.id in used: t.id += 1
	t.kind = l[0]
	t.d = Bank.data.things[t.kind]
	t.info = Bank.game.things[t.kind]
	t.x = l[1]
	t.z = l[2]
	t.tx = t.x
	t.tz = t.z
	t.q = l[3] if l.size() > 3 else 0.
	t.yaw = t.q * PI / 2
	t.dye = l[4] if l.size() > 4 else ""
	t.pat = int(l[5]) if l.size() > 5 else 0
	t.off = bool(l[6]) if l.size() > 6 else false
	t.grow = int(l[7]) if l.size() > 7 else 5
	t.wet = l[8] if l.size() > 8 else ""
	t.size = tall(t.kind, t.grow)
	if t.d.tips: t.swing = t.d.sway * (1. if t.id % 2 else -1.)
	t.node = _piece("thing:" + t.kind)
	things.append(t)
	return t

func _lose(t: Thing) -> void:
	for m: Node in [t.node, t.bloom] + t.strips + t.parts + t.blooms.values(): if m: m.queue_free()
	Paint.drop(t.row)
	t.row = 0

func tall(kind: String, grow: int) -> float: return .66 + .068 * grow if Bank.game.things[kind].use == "water" else 1.
func fold(t: Thing, wait := 0.) -> void:
	if calm: return
	t.open = .05
	t.vo = 0.
	t.wait = wait
	t.lit = -wait - .35

func save() -> Array: return things.map(func(t: Thing) -> Array: return [t.kind, snappedf(t.tx, .01), snappedf(t.tz, .01), t.q, t.dye, t.pat, int(t.off), t.grow, t.wet])

## A new list for the same room. Pieces that are still there keep their place, and whoever sits on them stays sitting.
func relist(list: Array) -> void:
	var old: Array = things.duplicate()
	things.clear()
	var same := func(o: Thing, l: Array) -> bool: return o.kind == l[0] and absf(o.tx - l[1]) < .02 and absf(o.tz - l[2]) < .02
	for l: Array in list:
		if not Bank.data.things.has(l[0]): continue
		var t := make(l)
		var j := old.find_custom(func(o: Thing) -> bool: return o != null and same.call(o, l))
		if j < 0: j = old.find_custom(func(o: Thing) -> bool: return o != null and o.kind == l[0] and not list.any(func(m: Array) -> bool: return same.call(o, m)))
		if j < 0:
			fold(t)
			continue
		var o: Thing = old[j]
		old[j] = null
		for a in people:
			if a.on.get("t") == o: a.on.t = t
			if a.goal.get("t") == o: a.goal.t = t
			if a.arc.has("on") and a.arc.on.get("t") == o: a.arc.on.t = t
		if sel == o: sel = t
		if focus == o: focus = t
		for k in ["x", "z", "y", "vy", "yaw", "open", "vo", "wait", "lit", "swing", "vs", "glow", "size", "id", "up", "game", "line", "card", "busy"]: t.set(k, o.get(k))
		if song.get("t") == o: song.t = t
		_lose(o)
	for o: Thing in old: if o: _lose(o)
	for a in people:
		if not a.on.is_empty() and not a.on.t in things: hop_off(a)
		if a.goal.get("t") and not a.goal.t in things:
			a.goal = {}
			a.path = []
	if sel and not sel in things: sel = null
	if not song.is_empty() and not song.t in things: song = {}

func remove(t: Thing) -> void:
	things.erase(t)
	_lose(t)

func foot(t: Thing, q := INF) -> Vector2: return _foot(t.d, t.q if q == INF else q)
func _foot(d: Dictionary, q: float) -> Vector2: return Vector2(d.size[1], d.size[0]) / 2. if absf(sin(q * PI / 2)) > .7 else Vector2(d.size[0], d.size[1]) / 2.
func keep_in(d: Dictionary, p: Vector2, q: float) -> Vector2:
	var f := _foot(d, q)
	return Vector2(minf(n - f.x - .04, maxf(f.x + .04, jround(p.x * 4.) / 4.)), minf(n - f.y - .04, maxf(f.y + .04, jround(p.y * 4.) / 4.)))
func free_at(d: Dictionary, p: Vector2, q: float, but: Thing = null) -> bool:
	if d.flat: return true
	var f := _foot(d, q)
	if not room.get("deck") and p.y - f.y < 1. and absf(p.x - n / 2.) < f.x + .78: return false # keep the doorway clear
	for o in things:
		if o == but or o.d.flat: continue
		var c := foot(o)
		if absf(p.x - o.tx) <= f.x + c.x - .16 and absf(p.y - o.tz) <= f.y + c.y - .16: return false
	return true
## The best empty spot for something new: near the middle, a little to the front. [spot, turn] or [].
func spot(kind: String) -> Array:
	var d: Dictionary = Bank.data.things[kind]
	var m := Vector2.ONE * (n / 2. + .6)
	var best := INF
	var out := []
	for q in 2:
		for i in n * 4:
			for j in n * 4:
				var p := keep_in(d, Vector2(i, j) / 4., q)
				var s := p.distance_to(m) + q * .3
				if s < best and free_at(d, p, q):
					best = s
					out = [p, q]
	return out

func model(t: Thing) -> Transform3D:
	var c := cos(t.yaw)
	var s := sin(t.yaw)
	var w := pow(1. / maxf(.35, t.open), .35) * t.size
	var m := Transform3D(Vector3(c * w, 0, -s * w), Vector3(t.lx, t.open * t.size, t.lz), Vector3(s * w, 0, c * w), Vector3(t.x, t.y, t.z))
	return m * Folk.rx(t.swing) if t.d.rocks else m * Folk.rx(t.swing * .3) if t.kind == "chimes" else m

## Where a moving piece is just now: turned about its own point.
func part(t: Thing, p: Dictionary, m: Transform3D) -> Transform3D:
	var c := 0. if calm else clock
	var g := t.game
	m *= Folk.move(p.at[0], p.at[1], p.at[2])
	match p.how:
		"swing": return m * Folk.rx(t.swing)
		"sway", "tip", "spin": return m * Folk.rz(t.swing)
		"pendulum": return m * Folk.rz(sin(c * PI) * .11)
		"hour", "minute":
			var d := Time.get_time_dict_from_system()
			var mins: float = d.minute + d.second / 60.
			return m * Folk.rz(-TAU * ((int(d.hour) % 12 + mins / 60.) / 12. if p.how == "hour" else mins / 60.))
		"card": return m * Folk.move(0, pow(1. - minf(1., t.card), 3.) * .62, 0)
		"sumo":
			var side := int(p.side)
			var s := 1. if side else -1.
			var on: bool = not g.is_empty() and not g.has("lost")
			var f: float = minf(1., g.fall) if g.get("lost", -1) == side else 0.
			var x: float = s * .115 + g.get("at", 0.) * .024 - s * (g.push[side] if g.has("push") else 0.) * .05 + s * f * .36
			return m * Folk.move(x, -.36 * f * f + sin(f * PI) * .16, f * .05) * Folk.rz(-s * 1.45 * f + (sin(c * 8. + side * 2.) * .07 if on else 0.) + (sin(c * 9.) * .12 if g.get("lost", -1) == 1 - side else 0.))
	return m
## A point on whichever piece of it you sit on.
func carried(t: Thing, p: Vector3) -> Vector3:
	var m := model(t)
	if not (t.d.hangs or t.d.tips) or t.d.parts.is_empty(): return m * p
	var q: Dictionary = t.d.parts[0]
	return part(t, q, m) * (p - Vector3(q.at[0], q.at[1], q.at[2]))

# ---------- walking, on a grid of four cells to the metre
func blocked(p: Vector2, pad := .17) -> bool:
	for t in things:
		if t.d.flat or drag.get("t") == t: continue
		var f := foot(t)
		if absf(p.x - t.tx) < f.x + pad and absf(p.y - t.tz) < f.y + pad: return true
	return false
func cell(p: Vector2) -> int: return clampi(floori(p.x * 4.), 0, n * 4 - 1) + n * 4 * clampi(floori(p.y * 4.), 0, n * 4 - 1)
func spot_of(i: int) -> Vector2: return Vector2(i % (n * 4) + .5, i / (n * 4) + .5) / 4.
func _solid() -> PackedByteArray:
	var g := n * 4
	var no := PackedByteArray()
	no.resize(g * g)
	for t in things:
		if t.d.flat or drag.get("t") == t: continue
		var f := foot(t) + Vector2.ONE * .17
		for j in range(maxi(0, floori((t.tz - f.y) * 4.)), mini(g, ceili((t.tz + f.y) * 4.) + 1)):
			if absf((j + .5) / 4. - t.tz) >= f.y: continue
			for i in range(maxi(0, floori((t.tx - f.x) * 4.)), mini(g, ceili((t.tx + f.x) * 4.) + 1)): if absf((i + .5) / 4. - t.tx) < f.x: no[j * g + i] = 1
	return no
## Every cell you could walk to from where you are.
func flood(from: Variant = null) -> PackedByteArray:
	var g := n * 4
	var no := _solid()
	var ok := PackedByteArray()
	ok.resize(g * g)
	var q := [cell(from if from != null else me.at())]
	ok[q[0]] = 1
	while not q.is_empty():
		var c: int = q.pop_back()
		var x := c % g
		for s: int in [1 if x < g - 1 else 0, -1 if x > 0 else 0, g, -g]:
			var m := c + s
			if m < 0 or m >= g * g or ok[m] or no[m]: continue
			ok[m] = 1
			q.append(m)
	return ok
func nearest(p: Vector2, ok := PackedByteArray(), from := Callable()) -> Vector2:
	var no := _solid()
	var best := INF
	var out := Vector2.ONE * n / 2.
	for i in no.size():
		if no[i] or (not ok.is_empty() and not ok[i]): continue
		var c := spot_of(i)
		var d: float = from.call(c) if from.is_valid() else c.distance_to(p)
		if d < best:
			best = d
			out = c
	return out
func clear(a: Vector2, b: Vector2) -> bool:
	var k := ceili(a.distance_to(b) / .12)
	for i in range(1, k + 1): if blocked(a.lerp(b, float(i) / k), .15): return false
	return true
## The way there as a list of corners, or [] if there is none.
func route(from: Vector2, to: Vector2) -> Array:
	if blocked(to): return []
	var g := n * 4
	var s := cell(from)
	var e := cell(to)
	var grid := AStarGrid2D.new()
	grid.region = Rect2i(0, 0, g, g)
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	grid.update()
	var no := _solid()
	for i in no.size(): if no[i] and i != s and i != e: grid.set_point_solid(Vector2i(i % g, i / g))
	var ids := grid.get_id_path(Vector2i(s % g, s / g), Vector2i(e % g, e / g))
	if ids.is_empty(): return []
	var p: Array[Vector2] = []
	for i in range(1, ids.size() - 1): p.append((Vector2(ids[i]) + Vector2.ONE * .5) / 4.)
	p.append(to)
	var out := []
	var a := from
	while not p.is_empty():
		var k := p.size() - 1
		while k > 0 and not clear(a, p[k]): k -= 1
		a = p[k]
		out.append(a)
		p = p.slice(k + 1)
	return out

# ---------- seats
func seat(t: Thing, i: int) -> Dictionary:
	var s: Array = t.info.seats[i]
	var p := carried(t, Vector3(s[0], s[1], s[2]))
	var c := cos(t.q * PI / 2)
	var q := sin(t.q * PI / 2)
	var fx: float = s[4] if s.size() > 4 else s[0]
	var fz: float = s[5] if s.size() > 5 else t.d.size[1] / 2. + .30
	return {"at": p, "yaw": t.yaw + (s[3] if s.size() > 3 else 0.), "front": Vector2(t.tx + fx * c + fz * q, t.tz - fx * q + fz * c), "lie": 1. if t.info.use == "nap" else 0.}
func taken(t: Thing, i: int, but: Actor = null) -> bool: return people.any(func(a: Actor) -> bool: return a != but and a.on.get("t") == t and a.on.i == i)
func inside(p: Vector2) -> bool: return p.x > .12 and p.y > .12 and p.x < n - .12 and p.y < n - .12
## The way to a spot where you can use something: in front if there is room, or the nearest side that has some.
func stand(t: Thing) -> Array:
	var f := foot(t)
	var d := Vector2(sin(t.q * PI / 2), cos(t.q * PI / 2))
	var ok := flood()
	var here := me.at()
	var best := INF
	var out := []
	var sides := [d, Vector2(d.y, -d.x), Vector2(-d.y, d.x), -d]
	for i in 4:
		var p: Vector2 = Vector2(t.tx, t.tz) + sides[i] * (f + Vector2.ONE * .32)
		if not inside(p) or blocked(p, .14) or not ok[cell(p)]: continue
		var r := route(here, p)
		if r.is_empty(): continue
		var far := 1.6 if i else 0.
		var a := here
		for q: Vector2 in r:
			far += a.distance_to(q)
			a = q
		if far < best:
			best = far
			out = r
	if not out.is_empty(): return out
	var edge := func(p: Vector2) -> float: return Vector2(maxf(0, absf(p.x - t.tx) - f.x), maxf(0, absf(p.y - t.tz) - f.y)).length()
	var p := nearest(Vector2(t.tx, t.tz), ok, edge)
	return route(here, p) if edge.call(p) < 1.3 else [] # no side is free, so lean over from the closest spot
func hop(a: Actor, on: Dictionary) -> void:
	a.arc = {"t": 0., "a": [Vector3(a.x, a.y, a.z), a.yaw, a.sit], "on": on}
	a.path = []
	a.goal = {}
	a.on = on
func hop_off(a: Actor, to: Variant = null) -> Vector2:
	var s: Vector2 = seat(a.on.t, a.on.i).front if not a.on.is_empty() and a.on.t in things else a.at()
	var p: Vector2 = to if to != null else s if inside(s) and not blocked(s) else nearest(s)
	a.arc = {"t": 0., "a": [Vector3(a.x, a.y, a.z), a.yaw, a.sit], "to": p, "on": {}}
	a.on = {}
	a.path = []
	a.goal = {}
	return p

# ---------- what a tap makes you do. `then` runs when you get there
## Furniture shuts you in, or shuts that spot off: hop over it at the narrowest place, then carry on.
func over(to: Vector2, again: Callable) -> bool:
	var q := nearest(me.at(), flood(to))
	hop_off(me, q)
	me.arc.up = clampf(me.at().distance_to(q) * .55, .4, 1.3)
	me.next = again
	return true
func go(to: Vector2, then := Callable(), tried := false) -> bool:
	var a := me
	if not a.arc.is_empty() and a.on.is_empty():
		a.next = func() -> void: go(to, then, tried)
		return true
	if a.act != "" and a.act != "tea": a.do("")
	if not a.on.is_empty():
		hop_off(a)
		a.next = func() -> void: go(to, then, tried)
		return true
	var p := to
	var ok := flood()
	var shut := blocked(to)
	if shut or not ok[cell(to)]:
		p = nearest(to, ok)
		if p.distance_to(to) > (1.1 if shut else .45):
			var q := nearest(to) if shut else to
			if not tried and q.distance_to(to) < 1.1 and inside(q): return over(q, func() -> void: go(to, then, true))
			if then.is_valid() and p.distance_to(to) > 1.1: return false
	var r := route(a.at(), p)
	if r.is_empty(): return false
	a.path = r
	a.goal = {"then": then} if then.is_valid() else {}
	hint = {} if then.is_valid() else {"p": p, "t": 1.}
	return true

func go_sit(t: Thing, i: int) -> bool:
	var a := me
	if a.on.get("t") == t and a.on.i == i: return true
	var s := seat(t, i)
	var there := Vector2(s.at.x, s.at.z)
	var f: Vector2 = s.front
	if not inside(f) or blocked(f): f = nearest(f)
	if a.on.is_empty():
		var ok := flood()
		var g := f if ok[cell(f)] else nearest(there, ok)
		if g.distance_to(there) < 2.2: f = g
	if f.distance_to(there) > 2.2: return false
	return go(f, func() -> void:
		if t in things and not taken(t, i, a):
			hop(a, {"t": t, "i": i})
			sat.emit(t, i))

func go_use(t: Thing, then: Callable, tried := false) -> bool:
	var a := me
	var here := Vector2(t.tx, t.tz)
	if not a.on.is_empty():
		if a.at().distance_to(here) < 2.1 and a.on.t != t:
			then.call()
			return true
		hop_off(a)
		a.next = func() -> void: go_use(t, then, tried)
		return true
	if not a.arc.is_empty():
		a.next = func() -> void: go_use(t, then, tried)
		return true
	var face := func() -> void:
		a.turn = atan2(t.tx - a.x, t.tz - a.z)
		then.call()
	var f := foot(t)
	if absf(a.x - t.tx) < f.x + .55 and absf(a.z - t.tz) < f.y + .55:
		a.path = []
		face.call()
		return true
	var r := stand(t)
	if r.is_empty():
		var edge := func(p: Vector2) -> float: return Vector2(maxf(0, absf(p.x - t.tx) - f.x), maxf(0, absf(p.y - t.tz) - f.y)).length()
		var p := nearest(here, PackedByteArray(), edge)
		return not tried and edge.call(p) < 1.3 and over(p, func() -> void: go_use(t, then, true))
	if a.act != "" and a.act != "tea": a.do("")
	a.path = r
	a.goal = {"t": t, "then": face}
	return true

## Through the door, all the way, and only then does the place change.
func go_door(i := -1) -> bool:
	var p := Vector2(n / 2., -.70)
	var stop_at := Vector2(n / 2., .42)
	if room.get("doors") or room.get("exit"):
		var h := house_at(maxi(0, i))
		p = h[0] - h[1] * .42
		stop_at = h[0] + h[1] * .45
		i = maxi(0, i)
	else: i = -1
	return go(stop_at, func() -> void:
		me.path = [p]
		me.goal = {"then": func() -> void: door.emit(i)}
		me.through = true)
func stop() -> void:
	me.path = []
	me.goal = {}
	me.next = Callable()
	me.through = false

# ---------- one person, one moment
func live(a: Actor, dt: float) -> void:
	var f := a.f
	a.left -= dt
	if a.act != "" and a.left < 0:
		a.do("")
		if a == me: act_ended.emit()
	if not a.arc.is_empty():
		var r: Dictionary = a.arc
		r.t = minf(1., r.t + dt / (.42 + (r.get("up", .28) - .28) * .4))
		var k: float = r.t * r.t * (3. - 2. * r.t)
		var s: Dictionary = seat(r.on.t, r.on.i) if not r.on.is_empty() and r.on.t in things else {}
		var stop_at: Vector2 = r.get("to", a.at())
		var to: Vector3 = s.at if not s.is_empty() else Vector3(stop_at.x, 0, stop_at.y)
		var p: Vector3 = (r.a[0] as Vector3).lerp(to, k)
		a.x = p.x
		a.y = p.y + sin(k * PI) * r.get("up", .28)
		a.z = p.z
		a.yaw = r.a[1] + (wrap_angle(s.yaw - r.a[1]) * k if not s.is_empty() else 0.)
		a.sit = lerpf(r.a[2], 1. if not s.is_empty() and s.lie == 0. else 0., k)
		f.lie = ease_to(f.lie, s.get("lie", 0.), dt * 9)
		f.walk = 0.
		if r.t >= 1.:
			a.arc = {}
			f.vo = 0. if calm else -2.2
			if not s.is_empty():
				r.on.t.vo = 0. if calm else -1.6
				if r.on.t.d.rocks: r.on.t.vs += 1.1
				elif r.on.t.d.hangs: r.on.t.vs += r.on.t.d.sway * 5.
			else: a.y = 0.
			var next := a.next
			a.next = Callable()
			if next.is_valid(): next.call()
	elif not a.on.is_empty():
		var s := seat(a.on.t, a.on.i)
		a.x = s.at.x
		a.y = s.at.y
		a.z = s.at.z
		a.yaw += wrap_angle(s.yaw - a.yaw) * (1. - exp(-10. * dt))
		a.sit = 0. if s.lie else 1.
		f.lie = ease_to(f.lie, s.lie, dt * 9)
		f.walk = ease_to(f.walk, 0, dt * 9)
	else:
		f.lie = ease_to(f.lie, 0, dt * 9)
		a.sit = ease_to(a.sit, 1. if a.act == "sit" else 0., dt * 9)
		a.y = a.sit * .04
		var v := Vector2()
		if a.steer != null:
			v = a.steer
			var was_in := blocked(a.at(), .12)
			var out := func(p: Vector2) -> bool: return not inside(p) or (blocked(p, .12) and not was_in)
			var nx := a.x + v.x * SPEED * dt
			var nz := a.z + v.y * SPEED * dt
			var mx: bool = not out.call(Vector2(nx, a.z))
			var mz: bool = not out.call(Vector2(nx if mx else a.x, nz))
			if mx: a.x = nx
			if mz: a.z = nz
			if not mx and not mz: v = Vector2()
		elif not a.path.is_empty():
			var p: Vector2 = a.path[0]
			var d := p.distance_to(a.at())
			var far := SPEED * dt
			if d <= far + .01:
				a.x = p.x
				a.z = p.y
				a.path = a.path.slice(1)
				if a.path.is_empty():
					var g := a.goal
					a.goal = {}
					if g.has("then"): g.then.call()
			else:
				v = (p - a.at()) / d
				a.x += v.x * far
				a.z += v.y * far
		elif a.goto != null:
			var p: Vector2 = a.goto
			var d := p.distance_to(a.at())
			if d > 3.2:
				a.x = p.x
				a.z = p.y
				if not calm: f.fold()
			elif d > .012:
				var far := minf(d, maxf(d * 7., SPEED * .8) * dt)
				var way := (p - a.at()) / d
				if d > .05: v = way
				a.x += way.x * far
				a.z += way.y * far
		var going := v.length() > .1
		if going:
			a.turn = null
			a.yaw += wrap_angle(atan2(v.x, v.y) - a.yaw) * (1. - exp(-12. * dt))
		elif a.turn != null: a.yaw += wrap_angle(a.turn - a.yaw) * (1. - exp(-9. * dt))
		f.walk = ease_to(f.walk, 1. if going else 0., dt * 10)
		f.pace = 12.5
		if going:
			var k := floori(f.ph / PI)
			if k != a.foot:
				a.foot = k
				stepped.emit(a)
	a.hello = maxf(0, a.hello - dt)
	a.bowing = maxf(0, a.bowing - dt)
	a.reaching = maxf(0, a.reaching - dt)
	f.wave = ease_to(f.wave, 1. if a.hello > 0 else 0., dt * 8)
	f.bow = ease_to(f.bow, 1. if a.bowing > .3 else 0., dt * 9)
	f.reach = ease_to(f.reach, 1. if a.reaching > 0 or a.act in ["koto", "drum"] else 0., dt * 11)
	f.dance = ease_to(f.dance, 1. - f.walk if a.act == "dance" else 0., dt * 7)
	f.lean = 0.
	if not a.on.is_empty() and f.lie < .5:
		var t: Thing = a.on.t
		f.lean = t.swing if t.d.rocks or t.d.hangs else t.swing * (1. if a.on.i else -1.) if t.d.tips else 0.
	var near: Actor
	var best := 2.6
	for o in people:
		if o == a: continue
		var d := o.at().distance_to(a.at())
		if d < best:
			best = d
			near = o
	var rel := wrap_angle(atan2(near.x - a.x, near.z - a.z) - a.yaw) if near else 9.
	f.look = Vector2(ease_to(f.look.x, clampf(rel * .7, -.6, .6) if absf(rel) < 1.25 and f.lie < .5 else sin(clock * .31 + f.o * 3.) * .32 * (1. - f.walk), dt * 4), ease_to(f.look.y, .24 if a.act == "read" else .2 if a.act == "koto" else 0., dt * 5))
	f.x = a.x
	f.y = a.y
	f.z = a.z
	f.yaw = a.yaw
	f.sit = a.sit
	f.seat = 0.
	f.step(dt, clock + f.o, calm)

func add(look: Dictionary, at: Vector2, facing := 0., on := {}, wait := 0.) -> Actor:
	var used := people.map(func(a: Actor) -> int: return a.f.id)
	var i := 0
	while ID_FOLK + i * 3 in used: i += 1
	var a := Actor.new()
	a.look = look
	a.f = Folk.new(self, look, ID_FOLK + i * 3)
	a.x = at.x
	a.z = at.y
	a.yaw = facing
	people.append(a)
	if not on.is_empty():
		a.on = on
		var s := seat(on.t, on.i)
		a.x = s.at.x
		a.y = s.at.y
		a.z = s.at.z
		a.yaw = s.yaw
		a.sit = 0. if s.lie else 1.
		a.f.lie = s.lie
	a.f.fold(wait)
	return a
func drop(a: Actor) -> void:
	a.f.drop()
	if is_instance_valid(a.bubble): a.bubble.queue_free()
	people.erase(a)

# ---------- one moment of the whole place
func step(dt: float) -> void:
	clock += dt
	if not spin: yaw = ease_to(yaw, PI / 4 + quarter * PI / 2, dt * 7)
	var faces := [sin(yaw), cos(yaw), -sin(yaw), -cos(yaw)]
	for i in 4: up4[i] = 0. if room.get("deck") else ease_to(up4[i], 1. if faces[i] > .06 else 0., dt * 9)
	for t in things:
		var held: bool = drag.get("t") == t and drag.moved
		var was := Vector2(t.x, t.z)
		t.x = ease_to(t.x, t.tx, dt * 16)
		t.z = ease_to(t.z, t.tz, dt * 16)
		var v := (Vector2(t.x, t.z) - was) / dt
		t.lx = ease_to(t.lx, clampf(-v.x * .045, -.22, .22) if held else 0., dt * 10)
		t.lz = ease_to(t.lz, clampf(-v.y * .045, -.22, .22) if held else 0., dt * 10)
		t.yaw = ease_to(t.yaw, t.q * PI / 2, dt * 12)
		if held:
			t.y = ease_to(t.y, .42, dt * 12)
			t.vy = 0.
		elif t.y > 0 or t.vy > 0:
			t.vy -= 17. * dt
			t.y += t.vy * dt
			if t.y <= 0:
				t.y = 0.
				t.vy = 0.
				if not calm: t.vo = -2.8
		if t.wait > 0: t.wait -= dt
		else:
			t.vo += ((1. - t.open) * 190. - t.vo * 14.) * dt
			t.open += t.vo * dt
		if calm: t.open = 1.
		t.lit = minf(1., t.lit + dt * 1.7)
		t.glow = ease_to(t.glow, 0. if t.off else 1., dt * 10)
		t.size = ease_to(t.size, tall(t.kind, t.grow), dt * 3)
		_moving(t, dt)
		if not (t.d.rocks or t.d.hangs or t.kind == "chimes"): continue
		var amp: float = t.d.sway
		var ride: bool = t.kind != "chimes" and people.any(func(a: Actor) -> bool: return a.on.get("t") == t and a.arc.is_empty())
		if ride and not calm and absf(t.swing) < amp: t.vs += (-1. if t.vs < 0 else 1.) * dt * 11. * amp
		t.vs += (-t.swing * (90. if t.kind == "chimes" else 7.5) - t.vs * (.35 if ride else 1.4)) * dt
		t.swing += t.vs * dt
		if calm:
			t.swing = 0.
			t.vs = 0.
	for a in people.duplicate(): live(a, dt)
	var by := func(p: Vector2, r: float) -> bool: return people.any(func(a: Actor) -> bool: return a.at().distance_to(p) < r and (not a.path.is_empty() or a.goto != null or a.steer != null or a.z < .2 or a.x < .2))
	dooropen = ease_to(dooropen, 1. if not room.get("deck") and by.call(Vector2(n / 2., -.1), 1.15) else 0., dt * 7)
	for i in houses.size():
		var h := houses[i]
		if not h: continue
		var w := house_at(i)
		h.open = ease_to(h.open, 1. if by.call(w[0] + w[1] * .1, .85) else 0., dt * 8)
		h.lit = ease_to(h.lit, 1. if h.info.on else 0., dt * 4)
	if flower.get("go", 1.) < 1.: flower.go = minf(1., flower.go + dt * 1.6)
	for f: Dictionary in flashes: f.k -= dt * 1.5
	flashes = flashes.filter(func(f: Dictionary) -> bool: return f.k > 0)
	if not hint.is_empty():
		hint.t -= dt * 1.6
		if hint.t <= 0: hint = {}
	if not crane.is_empty():
		if crane.has("fly"):
			crane.fly += dt
			if crane.fly > 1.5: crane = {}
		else: crane.age = crane.get("age", 0.) + dt
	if letter.has("go"):
		letter.go += dt * 2.5
		if letter.go > 1: letter = {}

## Things that move in their own way: seesaws, windmills, paper wrestlers, the flowers coming up.
func _moving(t: Thing, dt: float) -> void:
	if t.d.tips:
		var on := [0, 1].map(func(i: int) -> bool: return people.any(func(a: Actor) -> bool: return a.on.get("t") == t and a.on.i == i and a.arc.is_empty()))
		var most: float = t.d.sway
		var to: float = (0. if calm else most * (1. if sin(clock * 2.5) > 0 else -1.)) if on[0] and on[1] else most if on[0] else -most if on[1] else (-most if t.swing < 0 else most)
		t.vs += ((to - t.swing) * 34. - t.vs * 6.5) * dt
		t.swing += t.vs * dt
		if absf(t.swing) > most:
			t.swing = signf(t.swing) * most
			if absf(t.vs) > .6 and (on[0] or on[1]): thud.emit(t)
			t.vs *= -.25
	match t.kind:
		"windmill":
			t.vs = ease_to(t.vs, 0. if calm else .55 + .35 * sin(clock * .4 + t.id), dt * .55)
			t.swing = fmod(t.swing + t.vs * dt, TAU)
		"bed": t.up = ease_to(t.up, float(bloom >> t.pat & 1), dt * (99. if calm else 2.2))
		"theatre": t.card = minf(1., t.card + dt * 2.6)
		"sumo":
			var g := t.game
			if g.is_empty(): return
			g.at = ease_to(g.at, g.pos, dt * 9)
			for i in 2: g.push[i] = maxf(0, g.push[i] - dt * 4.)
			if g.has("lost"): g.fall = minf(1., g.fall + dt * 2.2)

# ---------- the camera: straight lines, no perspective
const TILT := 33. * PI / 180.
func frame(ar: Rect2) -> void:
	area = ar
	var k := 1.03 if room.get("doors") else 1.
	var z := _zoom_now()
	_want = ar.position + ar.size * Vector2(.5, .515)
	if not settled:
		_near = z
		mid = _want
	ppu = minf(ar.size.x / (n * 1.53 * k), ar.size.y / (n * 1.02 + 2.75)) * _near
	var f := minf(1., (z - 1.) * 1.6)
	var c := n / 2.
	var at := Vector2(focus.x, focus.z) if focus else me.at() if me else Vector2(c, c)
	aim = Vector3(lerpf(c, at.x, f), lerpf(1.15 if room.get("deck") else 1.72, .8, f), lerpf(c, at.y, f))
	if not settled:
		target = aim
		settled = true
func _zoom_now() -> float: return maxf(zoom, 3.7) if focus else zoom
func follow(dt: float) -> void:
	frame(area)
	var k := dt * (99. if calm else 9.)
	_near = ease_to(_near, _zoom_now(), k)
	mid = mid.lerp(_want, 1. - exp(-k))
	target = target.lerp(aim, 1. - exp(-dt * 6.))
func axis_right() -> Vector3: return Vector3(cos(yaw), 0, -sin(yaw))
func axis_up() -> Vector3: return Vector3(-sin(yaw) * sin(TILT), cos(TILT), -cos(yaw) * sin(TILT))
func axis_out() -> Vector3: return Vector3(sin(yaw) * cos(TILT), sin(TILT), cos(yaw) * cos(TILT))
func to_screen(p: Vector3) -> Vector2: return mid + Vector2((p - target).dot(axis_right()), -(p - target).dot(axis_up())) * ppu
func ray(s: Vector2) -> Vector3: return target + axis_right() * ((s.x - mid.x) / ppu) + axis_up() * ((mid.y - s.y) / ppu)
func on_floor(s: Vector2, h := 0.) -> Vector2:
	var p := ray(s)
	var d := axis_out()
	p += d * ((h - p.y) / d.y)
	return Vector2(p.x, p.z)

# ---------- what gets drawn
func wall_at(i: int, h: float) -> Transform3D:
	var v := Vector3(0, h, 0)
	match i:
		0: return Transform3D(Vector3(0, 0, -1), v, Vector3(1, 0, 0), Vector3(0, 0, n))
		1: return Transform3D(Vector3(1, 0, 0), v, Vector3(0, 0, 1), Vector3())
		2: return Transform3D(Vector3(0, 0, 1), v, Vector3(-1, 0, 0), Vector3(n, 0, 0))
	return Transform3D(Vector3(-1, 0, 0), v, Vector3(0, 0, -1), Vector3(n, 0, n))

func _lamp(at: Vector3, power: float, col: Color, id: int, flame := Vector3(1.75, 1.42, 1.)) -> void: if power > .003: lamps.append([at, power, col, flame, id])
func _breath(a: float, b: float, i: int) -> float: return 0. if calm else sin(clock * .9 + a * 2. + b * 3. + i) * .010

## Puts everything where it belongs and fills `lamps` with every light that reaches other things.
func draw(sky: Dictionary) -> void:
	var lamp: float = sky.lamp
	lamps = []
	if not room.get("deck"):
		for i in 4:
			_walls[i].visible = up4[i] > .01
			_walls[i].transform = wall_at(i, up4[i])
		var u := up4[1]
		var w := wall_at(1, u)
		_shell.porch.visible = u > .01
		_shell.porch.transform = w
		_shell.mat.position = Vector3(n / 2., 0, .40)
		var g := (.35 + lamp * .5) * (.35 + .65 * dooropen) * u
		var dw: float = Bank.data.door.w
		for s in 2:
			_panels[s].visible = u > .01
			_panels[s].transform = w * Folk.move(n / 2. + (s * 2 - 1) * (dw / 4. + dooropen * dw * .47), 0, .075 + s * .012)
		for m: MeshInstance3D in [_shell.porch] + _panels: _tell(m, "bulb", Vector4(n / 2., 1.3, -.3, g))
		if dooropen > .05: _lamp(Vector3(n / 2., 1.3, -.3), g * 1.4 * dooropen, Color("#ffd98a"), ID_DOOR)
		var hangs: Array = Bank.data.hangs[str(n)]
		for k in 2:
			for i in hangs.size():
				var b: MeshInstance3D = _baubles[k][i]
				b.visible = up4[k + 1] > .6
				if not b.visible: continue
				b.transform = wall_at(k + 1, 1.) * Folk.move(hangs[i][0], hangs[i][1], hangs[i][2]) * Folk.rz(0. if calm else sin(clock * .9 + i * 1.3) * .07)
				var at := b.transform * Vector3(0, -.17, 0)
				var p := lamp * 1.15 * smoothstep(.6, 1., up4[k + 1])
				_tell(b, "bulb", Vector4(at.x, at.y, at.z, p))
				if i % 2: _lamp(at, p * .30, People.dye(BULBS[(i + k * 3) % 8]), 64 + k * 11 + i)
	for t in things: _draw_thing(t, lamp)
	_draw_houses(lamp)
	_draw_crane(lamp)
	_draw_letter(lamp)
	_draw_pot(lamp)
	for f: Dictionary in flashes: _lamp(f.at, f.k * f.k * 5.4, f.col, ID_FLASH + f.i)
	var ring: MeshInstance3D = _extra.ring
	ring.visible = not hint.is_empty() and not calm
	if ring.visible:
		var s: float = .55 + (1. - hint.t) * .7
		ring.transform = Folk.move(hint.p.x, 0, hint.p.y) * Folk.size(s, hint.t, s)
	for a in people: a.f.draw(clock, lamp, calm, lamps)
	_draw_pond(lamp)

## The drifting lights, for the rings they make on the water.
var floats := PackedVector4Array()
func _draw_pond(lamp: float) -> void:
	const WET := -.355
	var c := n / 2.
	var doors: bool = room.get("doors", 0) as bool
	var lotus := 10
	for i in 10:
		var a := i * .628 + sin(i * 7.3) * .25
		var r := c + 1.75 + fmod(i * .618, 1.) * 1.5 + absf(sin(2. * a)) * c * .32 + (1.1 if doors and (cos(a) < -.3 or sin(a) < -.3) else 0.)
		var x := c + cos(a) * r
		var z := c + sin(a) * r
		_pond[i][0].transform = Folk.move(x, WET + _breath(x, z, i), z) * Folk.ry(i * 2.1) * Folk.size(.40 + fmod(i * .37, 1.) * .24)
		if i == 1 or i == 6:
			_float(_pond[lotus][0], Vector3(x, WET + .02, z), 1. - i * .02, i, 60 + int(i > 1), lamp * .6, Color("#ff8aa2"), .3)
			lotus += 1
	floats = PackedVector4Array()
	var far := n * .985 + (.75 if doors else 0.)
	for i in 5:
		var a := i * 1.257 + .5 + clock * .012
		var r := far + (i % 2) * .8
		var x := c + cos(a) * r
		var z := c + sin(a) * r
		floats.append(Vector4(x, z, .2, i))
		_float(_pond[12 + i][0], Vector3(x, WET + .03 + _breath(x, z, i), z), .72, a * 2., 240 + i, lamp * .9, Color("#ffd98a"), .22)
func _float(m: MeshInstance3D, at: Vector3, s: float, turn: float, id: int, power: float, col: Color, up: float) -> void:
	m.transform = Transform3D(Basis(), at) * Folk.ry(turn) * Folk.size(s)
	var p := power * (1. if calm else 1. + .05 * sin(clock * 3.1 + id * 2.))
	var b := at + Vector3(0, up * s, 0)
	_tell(m, "bulb", Vector4(b.x, b.y, b.z, p))
	_tell(m, "body", Vector4(.34 * s, .07, 1, 0))
	_tell(m, "print_col", Vector4(1, 1, 1, id))
	_lamp(b, p * .5, col, id)

func _dress(t: Thing) -> void:
	if t.kind == "bed": # its number is a kind of flower, not a print
		if t.worn == "": _tell(t.node, "body", Vector4(t.d.R, .105, .5, 0))
		t.worn = "bed"
		return
	if t.worn == t.dye + "." + str(t.pat): return
	t.worn = t.dye + "." + str(t.pat)
	if t.dye == "":
		Paint.drop(t.row)
		t.row = 0
	else:
		var c := People.dye(t.dye)
		var over := {_k(t.info.dyes[0]): c}
		if t.info.dyes.size() > 1: over[_k(t.info.dyes[1])] = Paint.shade(c, .22)
		t.row = Paint.like_room(over, t.row)
	var far: float = t.d.R
	for m: MeshInstance3D in [t.node, t.bloom] + t.parts:
		if not m: continue
		_tell(m, "body", Vector4(far, .105, .5, t.row))
		_tell(m, "prints", Vector4(t.pat, _k(t.info.dyes[0]), 0, -1))

func _draw_thing(t: Thing, lamp: float) -> void:
	var blooms: bool = t.info.use == "water" and t.grow >= 5
	if blooms and not t.bloom:
		t.bloom = _piece("thing:bloom" + t.kind)
		t.worn = "?"
	elif not blooms and t.bloom:
		t.bloom.queue_free()
		t.bloom = null
	if t.parts.size() < t.d.parts.size():
		for p: Dictionary in t.d.parts: t.parts.append(_piece("thing:" + ("card0" if p.how == "card" else p.mesh)))
		t.worn = "?"
	_dress(t)
	var m := model(t)
	var slot: String = t.info.dyes[0]
	var lit_slot: String = slot if t.dye != "" and slot != "a1" else t.d.col if t.d.col != "" else slot
	var c := Paint.colour(t.row, _k(lit_slot))
	var pc := Paint.print_on(Paint.colour(t.row, _k(slot)))
	var breath: float = 0. if calm else sin(clock * 1.7) * .016 if t.d.breathes else absf(sin(clock * 4.2)) * .012 if song.get("t") == t else 0.
	var glow: float = (lamp + (.25 if not t.game.is_empty() and not t.game.has("lost") else 0.)) * t.d.glow * flicker(t.lit) * t.glow * (1. if calm else 1. + .03 * sin(clock * 2.1 + t.id * 2.7))
	var picked := .5 + .2 * sin(clock * 5.) if sel == t and editing else 0.
	var bad: bool = drag.get("t") == t and drag.moved and not drag.ok
	var power := maxf(glow, maxf(picked, .8 if bad else 0.))
	var at: Vector3 = m * Vector3(t.d.bulb[0], t.d.bulb[1], t.d.bulb[2]) if t.d.bulb else m * Vector3(0, t.d.tall * .4, 0) if power > 0 else Vector3(0, -99, 0)
	var flame := Vector3(2.2, .5, .4) if bad else Vector3(1.75, 1.42, 1.)
	if t.kind == "bed": return _draw_bed(t, m, lamp)
	for i in t.parts.size():
		var p: Dictionary = t.d.parts[i]
		if p.how == "card": t.parts[i].mesh = Bank.shape("thing:card%d" % (maxi(0, t.line) % 3))
		t.parts[i].transform = part(t, p, m)
	for q: MeshInstance3D in [t.node, t.bloom] + t.parts:
		if not q: continue
		if not q in t.parts: q.transform = m
		_tell(q, "bulb", Vector4(at.x, at.y, at.z, power))
		_tell(q, "print_col", Vector4(pc.r, pc.g, pc.b, t.id))
		_tell(q, "tint", Vector4(flame.x, flame.y, flame.z, breath if q == t.node else 0.))
	if t.d.bulb and not bad and glow > .003: _lamp(at, glow, c, t.id, flame)
	if t.kind == "stand":
		for i in Rules.KINDS:
			var has: bool = int(room.get("flowers", 0)) >> i & 1
			if has and not t.blooms.has(i): t.blooms[i] = _flower("thing:flower%d" % i, i, t.id, .4)
			if not t.blooms.has(i): continue
			var s: Array = Bank.data.potSpots[i]
			t.blooms[i].visible = has
			t.blooms[i].transform = m * Folk.move(s[0], s[1] + .13, s[2]) * Folk.ry(i * 1.9) * Folk.size(.86)
			_tell(t.blooms[i], "bulb", Vector4(at.x, at.y, at.z, power))
	if t.kind == "wishtree":
		var notes: Array = (room.get("notes", []) as Array).slice(-12)
		while t.strips.size() < notes.size():
			var s := _piece("thing:strip")
			_tell(s, "body", Vector4(.8, .105, 1, tinted("cream", People.dye(STRIPS[t.strips.size() % 6]))))
			t.strips.append(s)
		while t.strips.size() > notes.size(): (t.strips.pop_back() as Node).queue_free()
		for i in notes.size():
			var w: Array = Bank.data.wishSpots[i]
			t.strips[i].transform = m * Folk.move(w[0], w[1], w[2]) * Folk.ry(w[3] + (0. if calm else sin(clock * .8 + i) * .5)) * Folk.rx(0. if calm else sin(clock * 1.4 + i * 2.) * .09)

## One flower, in the colours of its kind.
func _flower(shape: String, kind: int, id: int, far: float) -> MeshInstance3D:
	var key := "flower%d" % kind
	if not _tints.has(key):
		var f: Dictionary = Bank.game.flowers[kind]
		_tints[key] = Paint.like_room({_k("a2"): Color(f.a as String), _k("chair2"): Color(f.b as String), _k("a1"): Color(f.c as String)})
	var m := _piece(shape)
	_tell(m, "body", Vector4(far, .105, 1, _tints[key]))
	_tell(m, "print_col", Vector4(1, 1, 1, id))
	return m
func _draw_bed(t: Thing, m: Transform3D, lamp: float) -> void:
	var k := t.up
	if not t.blooms.has(0): t.blooms[0] = _flower("thing:bed%d" % t.pat, t.pat, t.id, t.d.R)
	var at := m * Vector3(t.d.bulb[0], t.d.bulb[1], t.d.bulb[2])
	var glow := (.10 + lamp) * k
	t.node.transform = m
	t.blooms[0].visible = k > .02
	t.blooms[0].transform = m * Folk.move(0, .19 * (1. - k), 0) * Folk.rz(0. if calm else sin(clock * 1.1 + t.id) * .018) * Folk.size(.5 + .5 * k, maxf(k, .001), .5 + .5 * k)
	_tell(t.node, "print_col", Vector4(1, 1, 1, t.id))
	for q: MeshInstance3D in [t.node, t.blooms[0]]: _tell(q, "bulb", Vector4(at.x, at.y, at.z, glow))
	_lamp(at, glow * .8 * lamp, Color(Bank.game.flowers[t.pat].a as String), t.id)

## The flower by the door.
func _draw_pot(lamp: float) -> void:
	if flower.is_empty():
		for k in ["pot", "stem"]: if _extra.has(k): _extra[k].visible = false
		return
	var f := flower
	if _extra.get("stemkind") != f.kind:
		if _extra.has("stem"): _extra.stem.queue_free()
		_extra.stem = _flower("thing:flower%d" % f.kind, f.kind, ID_POT, .42)
		_extra.stemkind = f.kind
	if not _extra.has("pot"):
		_extra.pot = _piece("thing:doorpot")
		_tell(_extra.pot, "body", Vector4(.42, .105, 1, 0))
		_tell(_extra.pot, "print_col", Vector4(1, 1, 1, ID_POT))
	var m := Folk.move(f.x, 0, f.z) * Folk.size(1.12)
	var g: float = f.get("go", 0.)
	_extra.pot.visible = true
	_extra.pot.transform = m
	_extra.stem.visible = not f.picked or (g > 0 and g < 1)
	_extra.stem.transform = m * Folk.move(0, .15 + g * g * 1.3, 0) * Folk.ry(.8 + g * 5.) * Folk.rz(0. if calm else sin(clock * 1.6) * .05) * Folk.size(maxf(.001, 1.06 * (1. - pow(g, 4.))))
	var glow: float = 0. if f.picked else (.25 if f.mine else .5 + .22 * sin(clock * 2.4)) * (.35 + lamp * .8)
	for k in ["pot", "stem"]: _tell(_extra[k], "bulb", Vector4(f.x, .55, f.z, glow))
	_lamp(Vector3(f.x, .55, f.z), glow * .6, Color(Bank.game.flowers[f.kind].a as String), ID_POT)

func _draw_crane(lamp: float) -> void:
	if crane.is_empty():
		for k in ["crane", "wingL", "wingR"]: if _extra.has(k): _extra[k].visible = false
		return
	if not _extra.has("crane"):
		_extra.crane = _piece("thing:cranebody")
		_extra.wingL = _piece("thing:wingL")
		_extra.wingR = _piece("thing:wingR")
	var flying := crane.has("fly")
	var age: float = crane.get("age", 0.)
	var fl: float = crane.get("fly", 0.)
	var up := fl * fl * 1.9 + fl * .5 if flying else (0. if calm else maxf(0, sin(clock * 1.6)) * .10) + maxf(0, 1. - age * 1.4) * 2.6
	var a: float = crane.get("yaw0", 0.) + fl * 3.4 if flying else clock * .25
	if not flying: crane.yaw0 = a
	var x: float = crane.p.x + sin(a) * fl * .7
	var z: float = crane.p.y + cos(a) * fl * .7
	var flap := sin(clock * 2.4) * .16 if not flying and age > 1 else sin(clock * 17.) * .75
	var k := 1.55 * maxf(0, 1. - maxf(0, fl - 1.) * 2.)
	var m := Folk.move(x, up, z) * Folk.ry(a) * Folk.size(maxf(k, .001))
	_extra.crane.transform = m
	_extra.wingL.transform = m * Folk.move(0, .06, 0) * Folk.rz(-flap) * Folk.move(0, -.06, 0)
	_extra.wingR.transform = m * Folk.move(0, .06, 0) * Folk.rz(flap) * Folk.move(0, -.06, 0)
	for q: String in ["crane", "wingL", "wingR"]:
		_extra[q].visible = true
		_tell(_extra[q], "bulb", Vector4(x, up + .2, z, .55 + .75 * lamp))
		_tell(_extra[q], "body", Vector4(.6, .105, 1, 0))
		_tell(_extra[q], "print_col", Vector4(1, 1, 1, ID_CRANE))
		_tell(_extra[q], "tint", Vector4(1.7, 1.5, 1.05, 0))
	_lamp(Vector3(x, up + .2, z), (.55 + .75 * lamp) * .7, Color("#ffe6b0"), ID_CRANE, Vector3(1.7, 1.5, 1.05))

func _draw_letter(lamp: float) -> void:
	if letter.is_empty():
		if _extra.has("letter"): _extra.letter.visible = false
		return
	if not _extra.has("letter"):
		_extra.letter = _piece("thing:letter")
		_tell(_extra.letter, "print_col", Vector4(1, 1, 1, ID_LETTER))
		_tell(_extra.letter, "body", Vector4(.6, .105, 1, 0))
	var k: float = 1. - letter.get("go", 0.)
	_extra.letter.visible = true
	_extra.letter.transform = Folk.move(letter.p.x, (0. if calm else absf(sin(clock * 2.1)) * .03) + (1. - k) * .9, letter.p.y) * Folk.ry(.5) * Folk.size(maxf(.001, k * 1.05))
	_tell(_extra.letter, "bulb", Vector4(letter.p.x, .3, letter.p.y, (.35 + .35 * sin(clock * 3.)) * (.4 + lamp * .8)))

func _draw_houses(lamp: float) -> void:
	var hs: Dictionary = Bank.data.house
	for i in houses.size():
		var h := houses[i]
		if not h: continue
		if room.get("garden"): # the way out of the garden is an arch
			var d: Dictionary = Bank.data.things.gate
			var gm := Folk.move(n / 2., 0, -.34)
			var ga := gm * Vector3(d.bulb[0], d.bulb[1], d.bulb[2])
			var gg: float = (.12 + lamp) * d.glow
			h.node.transform = gm
			_tell(h.node, "body", Vector4(d.R, .105, 1, 0))
			_tell(h.node, "print_col", Vector4(1, 1, 1, ID_HOUSE))
			_tell(h.node, "bulb", Vector4(ga.x, ga.y, ga.z, gg))
			_lamp(ga, gg, Color("#ffd98a"), ID_HOUSE)
			continue
		var w := house_at(i)
		var id := ID_HOUSE + i
		var empty: bool = h.info.get("empty", false)
		var day := snappedf(minf(1., .30 + .70 * (1. - lamp)), .01)
		var key := str(h.info.color, empty, day)
		if key != h.seen:
			h.seen = key
			var c := Color(h.info.color as String)
			if empty: c = Paint.mix(c, Color(.55, .52, .46), .55)
			var dim := .42 + .20 * day
			h.row = Paint.like_room({_k("a2"): c, _k("b2"): Color(c.r * dim, c.g * dim, c.b * dim)}, h.row)
			for m: MeshInstance3D in [h.node] + h.panels:
				_tell(m, "body", Vector4(1.1, .105, 1, h.row))
				_tell(m, "print_col", Vector4(1, 1, 1, id))
			_tell(h.lamp, "print_col", Vector4(1, 1, 1, id + 12))
		var m := Folk.move(w[0].x, 0, w[0].y) * Folk.ry(PI / 2 if w[1].x else 0.) * Folk.move(0, 0, -hs.deep)
		var at := m * Vector3(0, 1.35, .35)
		var g := (.18 + .60 * lamp) * (.35 + .65 * h.lit) * (.7 + .6 * h.open)
		h.node.transform = m
		for s in 2: h.panels[s].transform = m * Folk.move((s * 2 - 1) * (hs.door / 4. + h.open * .50), .10, hs.deep - .235 - s * .045)
		for q: MeshInstance3D in [h.node] + h.panels: _tell(q, "bulb", Vector4(at.x, at.y, at.z, g))
		if not empty: _lamp(at, g * .55, Color("#ffcf85"), id)
		var l := m * Folk.move(hs.w / 2. - .17, 1.72, hs.deep + .16) * Folk.rz(0. if calm else sin(clock * 1.1 + i) * .06)
		var b := l * Vector3(0, -.05, 0)
		var p := h.lit * (.25 + 1.15 * lamp)
		h.lamp.transform = l
		_tell(h.lamp, "bulb", Vector4(b.x, b.y, b.z, p))
		_tell(h.lamp, "body", Vector4(.2, .05, 1, tinted("shade", Color("#ffd98a") if h.lit > .5 else Color("#b9ad93"))))
		if h.lit > .1: _lamp(b, p * .55, Color("#ffd98a"), id + 12)

# ---------- pointing at things. game.gd decides what a tap means
func hit(s: Vector2) -> Dictionary:
	var from := ray(s) + axis_out() * 30.
	var dir := -axis_out()
	var best := INF
	var out := {}
	var tries := []
	if not editing: for a in people: for k: String in a.f.node: if not k in ["cheeks", "mouth"]: tries.append([a.f.node[k], {"who": a}])
	for t in things: for m: MeshInstance3D in [t.node] + t.parts: tries.append([m, {"t": t}])
	for i in houses.size(): if houses[i]: for m: MeshInstance3D in [houses[i].node, houses[i].lamp] + houses[i].panels: if m: tries.append([m, {"house": i}])
	if not room.get("deck") and up4[1] > .5: for m: MeshInstance3D in [_shell.porch, _shell.mat] + _panels: tries.append([m, {"house": -1}])
	if not crane.is_empty(): for k in ["crane", "wingL", "wingR"]: if _extra.has(k): tries.append([_extra[k], {"crane": true}])
	if not letter.is_empty() and _extra.has("letter"): tries.append([_extra.letter, {"letter": true}])
	if not flower.is_empty(): for k in ["pot", "stem"]: if _extra.has(k): tries.append([_extra[k], {"pot": true}])
	for q: Array in tries:
		var node: MeshInstance3D = q[0]
		var back := node.transform.affine_inverse()
		if not node.visible or not is_finite(back.origin.x): continue
		var o := back * from
		var v := back.basis * dir
		var d := Bank.touch(node.mesh, o, v.normalized()) / v.length()
		if d < best:
			best = d
			out = q[1]
	if out.is_empty():
		var p := on_floor(s)
		if not crane.is_empty() and p.distance_to(crane.p) < .45: return {"crane": true}
		if not letter.is_empty() and p.distance_to(letter.p) < .45: return {"letter": true}
		if at_pot(s): return {"pot": true}
		var h := 1.6
		while h >= 0.: # tripods and poles are mostly air, so a tap between the legs still means the thing
			var q := on_floor(s, h)
			for t in things: if h <= t.d.tall and q.distance_to(Vector2(t.x, t.z)) < t.d.thin: return {"t": t}
			if room.get("garden") and h > .1 and q.distance_to(Vector2(n / 2., -.34)) < .62: return {"house": 0}
			h -= .08
		return {"floor": p, "in": inside(p)}
	if out.get("who") == me and at_pot(s) and not flower.mine and not flower.picked: return {"pot": true}
	return out
## A flower is mostly air, and your own back may be in the way of it.
func at_pot(s: Vector2) -> bool: return not flower.is_empty() and [0., .2, .4, .6, .8].any(func(h: float) -> bool: return on_floor(s, h).distance_to(Vector2(flower.x, flower.z)) < .3)
## The free seat of t closest to a point on the screen, or -1.
func near(t: Thing, s: Vector2) -> int:
	var p := on_floor(s, .5)
	var best := INF
	var out := -1
	for i in t.info.get("seats", []).size():
		if taken(t, i, me): continue
		var q: Vector3 = seat(t, i).at
		var d := Vector2(q.x, q.z).distance_to(p)
		if d < best:
			best = d
			out = i
	return out
