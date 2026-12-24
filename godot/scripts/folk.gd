class_name Folk
extends RefCounted
## One lampfolk: takes a look (just numbers), hangs the parts it names on the shared skeleton and moves it.

const HEADS := ["head", "mouth", "cheeks", "hair", "eyes", "top"]
const BODY := ["body", "neck", "fixed", "armL", "armR", "legL", "legR", "sideL", "sideR", "tail"]
const HELD := ["held", "spin"]
const SKIN := 0
const OUTFIT := 4

var id := 0
var d := {}
var node := {}
var root: Node3D
var row := 0
var head := {}
var suit := {}
var item := {}
var up := 0. ## how far the hat is lifted over the hair
var high := 1.
var hat := 0. ## how far a hat, or tall hair, stands above the top of the head
var hand := Transform3D()
var x := 0.
var y := 0.
var z := 0.
var yaw := 0.
var ph := 0.
var walk := 0.
var sit := 0.
var wave := 0.
var look := Vector2()
var lie := 0.
var dance := 0.
var bow := 0.
var reach := 0.
var lean := 0.
var open := 1.
var vo := 0.
var lit := 1.
var wait := 0.
var seat := 0.
var hop := 0.
var vh := 0.
var o := 0.
var blink := 1.
var pace := 7.5

func _init(parent: Node, l: Dictionary, i: int) -> void:
	id = i
	o = i * 1.7
	root = Node3D.new()
	parent.add_child(root)
	wear(l)

func _put(k: String, mesh: Mesh, casts := true) -> void:
	if node.has(k):
		if mesh == null:
			node[k].queue_free()
			node.erase(k)
		else: node[k].mesh = mesh
	elif mesh != null: node[k] = Bank.node(root, mesh, casts)

func wear(l: Dictionary) -> void:
	var was := d
	d = l.duplicate()
	var h := int(d.head)
	head = Bank.data.heads[h]
	suit = Bank.data.outfits[int(d.outfit)]
	item = Bank.data.held[int(d.held)]
	var top := People.option("top", d.top)
	var hair := People.option("hair", d.hair)
	var under := int(d.top > 0 and top != "Flower crown" and not top.contains("ears") and top != "Antlers")
	up = float(head.lift[str(int(d.top))][int(d.hair)]) if head.lift.has(str(int(d.top))) else 0. if head.nohair else .045 if hair == "Curls" else .02 if hair == "Tufts" else 0.
	_put("head", Bank.shape("head:%d" % h))
	_put("mouth", Bank.shape("mouth:%d:%d" % [h, d.mouth]), false)
	_put("cheeks", Bank.shape("cheeks:%d:%d" % [h, d.cheeks]), false)
	_put("hair", null if head.nohair else Bank.shape("hair:%d:%d:%d" % [h, d.hair, under]))
	_put("eyes", Bank.shape("eyes:%d:%d" % [h, d.eyes]), false)
	_put("top", Bank.shape("top:%d:%d" % [h, d.top]))
	_put("body", Bank.shape("body:%d" % d.outfit))
	_put("neck", Bank.shape("neck:%d:%d" % [d.outfit, d.neck]))
	_put("fixed", Bank.shape("fixed:%d" % d.back))
	for s in ["armL", "armR"]: _put(s, Bank.shape("arm:%d" % d.sleeves))
	if was.is_empty() or was.shoes != d.shoes or was.outfit != d.outfit or was.tall != d.tall:
		var leg := Bank.leg(d.shoes, suit.trousers, d.tall)
		_put("legL", leg)
		_put("legR", leg)
	for s in ["sideL", "sideR", "tail"]: _put(s, Bank.shape("%s:%d" % [s, d.back]))
	for s in HELD: _put(s, Bank.shape("%s:%d" % [s, d.held]))
	high = d.tall + suit.T + head.top * d.big
	var tip: float = head.top
	for k in ["head", "hair", "top"]: if node.has(k): tip = maxf(tip, node[k].mesh.get_aabb().end.y + (up if k == "top" else 0.))
	hat = (tip - head.top) * d.big
	row = Paint.own(People.colours(d), row)
	var hc := People.dye(d.cHead)
	var pc := People.dye(d.cPrint)
	var g: Array = Bank.data.glows[int(d.glow)][1]
	var flame := Vector4(g[0], g[1], g[2], 0)
	var hp := Paint.mix(hc, pc, .32)
	_all(HEADS, "body", Vector4(.40 * d.big, .098, 1, row))
	_all(HEADS, "prints", Vector4(d.pat2, SKIN, 0, -1))
	_all(HEADS, "print_col", Vector4(hp.r, hp.g, hp.b, id))
	_all(BODY, "body", Vector4(.36, .062, 1, row))
	_all(BODY, "prints", Vector4(d.pat, OUTFIT, 0, -1))
	_all(BODY, "print_col", Vector4(pc.r, pc.g, pc.b, id + 1))
	_all(HELD, "body", Vector4(.16 if item.glow > 0 else .5, .05, 1, row))
	_all(HELD, "prints", Vector4(0, -1, 0, -1))
	_all(HELD, "print_col", Vector4(1, 1, 1, id + 2))
	for set: Array in [HEADS, BODY, HELD]: _all(set, "tint", flame)

func _all(set: Array, what: StringName, v: Variant) -> void:
	for k: String in set: if node.has(k): node[k].set_instance_shader_parameter(what, v)

func drop() -> void:
	root.queue_free()
	Paint.drop(row)
	row = 0

## Flat, like a lantern in a drawer.
func fold(w := 0.) -> void:
	open = .06
	vo = 0.
	lit = -w - .25
	wait = w

func step(dt: float, t: float, calm: bool) -> void:
	if calm:
		open = 1.
		lit = 1.
		wait = 0.
	if wait > 0.: wait -= dt
	else:
		vo += ((1. - open) * 210. - vo * 13.) * dt
		open += vo * dt
	lit = minf(1., lit + dt * 1.6)
	if hop > 0. or vh > 0.:
		vh -= 13. * dt
		hop += vh * dt
		if hop <= 0.:
			hop = 0.
			vh = 0.
			vo = -2.4
	var b := fmod(t + o * 3.1, 3.1 + (id % 5) * .5)
	blink = 1. if calm else minf(maxf(.08, absf(b - .08) / .08) if b < .16 else 1., 1. - lie * .92)
	ph += dt * pace * walk

static func move(a: float, b: float, c: float) -> Transform3D: return Transform3D(Basis(), Vector3(a, b, c))
static func rx(a: float) -> Transform3D: return Transform3D(Basis(Vector3.RIGHT, a), Vector3())
static func ry(a: float) -> Transform3D: return Transform3D(Basis(Vector3.UP, a), Vector3())
static func rz(a: float) -> Transform3D: return Transform3D(Basis(Vector3.BACK, a), Vector3())
static func size(a: float, b := a, c := a) -> Transform3D: return Transform3D(Basis.from_scale(Vector3(a, b, c)), Vector3())
static func flicker(v: float) -> float: return 0. if v <= 0. else 1. if v >= 1. else v * (1. if sin(v * 44.) > -.2 else .3)

func _place(k: String, m: Transform3D) -> void: if node.has(k): node[k].transform = m

## Puts every part where it belongs and tells the shader about the light inside. Lamps that reach other things go in `lamps`.
func draw(t: float, power: float, calm: bool, lamps: Array) -> void:
	var T := 0. if calm else t + o
	var sw := sin(ph)
	var w := walk
	var dn := dance
	var beat := T * 6.2
	var thin := pow(1. / maxf(.35, open), .35)
	var base := move(x, y + hop, z) * ry(yaw + sin(T * 1.55) * .7 * dn) * rx(-PI / 2 * lie + lean) * size(thin, open, thin)
	var hip := lerpf(d.tall, seat + .045, sit) + absf(cos(ph)) * .030 * w + sin(T * 1.7) * .005 - (.5 + .5 * sin(beat * 2.)) * .035 * dn
	var body := base * move(0, hip, 0) * rz(sw * .055 * w + sin(T * .9) * .012 + sin(beat) * .13 * dn) * rx(.07 * w + bow * .8)
	var broad := body * size(d.wide, 1, d.wide)
	_place("body", broad)
	_place("neck", broad)
	_place("fixed", broad * move(0, .30, -suit.back - .01))
	var hd := body * move(0, suit.T - .012, 0) * rz(-sw * .045 * w + sin(T * .7) * .030) * ry(look.x) * rx(look.y - .02 + sin(T * 1.7 - .6) * .012) * size(d.big)
	for k in ["head", "mouth", "cheeks", "hair"]: _place(k, hd)
	var ey: float = head.face + .022 * head.s
	_place("eyes", hd * move(0, ey, 0) * size(1, blink, 1) * move(0, -ey, 0))
	_place("top", hd * move(0, head.top * .8, 0) * rz(-sw * .05 * w + sin(T * 1.1 + 1.) * .018 - vo * .01) * move(0, -head.top * .8 + up, 0))
	for s: float in [-1., 1.]: _place("legL" if s < 0 else "legR", base * move(s * .088 * d.wide, hip, sit * .10) * rx(-s * sw * .62 * w - sit * (1.42 + sin(T * 1.3 + s) * .06)) * rz(s * sit * .10))
	var hold := int(d.held) > 0
	for s: float in [-1., 1.]:
		var raise: float = item.lift + sin(T * 1.7) * .02 if hold and (s > 0 or item.both) else 0.
		var wv: float = wave if s < 0 and not item.both else 0.
		var out: float = (-.42 if item.both else .72) if raise else 0.
		var a := body * move(s * suit.sh[0] * d.wide, suit.sh[1], 0) * ry(s * out) * rz(s * (lerpf(lerpf(.14 if raise else suit.splay * (d.wide * .6 + .4), 1.75 + .75 * sin(beat + s * 1.57), 0. if raise else dn), 2.35 + sin(T * 9.) * .26, wv) + sin(T * 1.7) * .015)) * rx(-raise * (1. - .08 * absf(sw) * w) - wv * .25 - reach * (1.25 + sin(T * 15. + s) * .22) + (0. if raise else s * sw * .60 * w - sit * .55))
		_place("armL" if s < 0 else "armR", a)
		if s > 0 and node.has("held"):
			var p := a * Vector3(0, Bank.data.handy, 0. if item.both else .012)
			hand = move(p.x, p.y, p.z) * ry(yaw + (0. if item.both else .10)) * rz(-.06 - sw * .05 * w + sin(T * 1.1) * .02) * size(thin, open, thin)
			_place("held", hand)
			if node.has("spin"): _place("spin", hand * move(item.spin[0], item.spin[1], item.spin[2]) * rz(-T * 2.6 - ph))
	var bz: float = -suit.back * d.wide - .01
	for s: float in [-1., 1.]: _place("sideL" if s < 0 else "sideR", body * move(s * .03, .30, bz) * ry(s * (.42 + .16 * sin(T * 2.6) + .3 * w * sin(ph * 2.))))
	if node.has("tail"):
		if People.option("back", d.back) == "Koi banner": _place("tail", body * move(.12, .30, bz - .10) * ry(.5 + sin(T * 1.2) * .35) * move(-.12, 0, .10))
		else: _place("tail", body * move(0, .06, -suit.low * d.wide + .02) * ry(sin(T * 1.5) * .28 + sw * .35 * w) * rx(sin(T * 1.1) * .06))
	var gl := power * flicker(lit) * (1. if calm else 1. + .03 * sin(T * 2.3) * sin(T * 3.7))
	_glow(HEADS, hd * Vector3(0, head.h * .36, .03), gl * 1.42)
	var at := body * Vector3(0, .15, .02)
	_glow(BODY, at, gl * .92)
	if gl > .004:
		var g: Array = Bank.data.glows[int(d.glow)][1]
		var f := Vector3(g[0], g[1], g[2])
		lamps.append([at, gl * .92 * .62, Paint.mix(People.dye(d.cHead), People.dye(d.cOutfit), .5), f, id + 1])
		if item.glow > 0: lamps.append([hand * Vector3(item.bulb[0], item.bulb[1], item.bulb[2]), gl * 1.25 * .45, Color("#ffd27a"), f, id + 2])
	if node.has("held"): _glow(HELD, hand * (Vector3(item.bulb[0], item.bulb[1], item.bulb[2]) if item.bulb else Vector3(0, .2, 0)), gl * (1.25 if item.glow > 0 else .45))

func _glow(set: Array, at: Vector3, v: float) -> void: _all(set, "bulb", Vector4(at.x, at.y, at.z, v))
