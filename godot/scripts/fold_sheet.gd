class_name FoldSheet
extends Control
## The folding desk. You drag a corner to the ring and the sheet really folds, along the line half way between the two.

signal finished
signal folded

var model := {}
var front := Color("#ffd05c")
var back := Color("#fff6e4")
var calm := false
var sheets := []
var at := 0
var hand: Variant = null
var _back := {}
var _t := 0.
var _end := 0.

func _init(m: Dictionary, colour: Color) -> void:
	model = m
	front = colour
	custom_minimum_size = Vector2(376, 376)
	focus_mode = FOCUS_ALL
	clip_contents = true
	mouse_default_cursor_shape = CURSOR_POINTING_HAND
	tooltip_text = ""
	var p := PackedVector2Array([Vector2(0, 1), Vector2(1, 0), Vector2(0, -1), Vector2(-1, 0)]) if m.get("diamond") else PackedVector2Array([Vector2(-.8, .8), Vector2(.8, .8), Vector2(.8, -.8), Vector2(-.8, -.8)])
	sheets = [{"p": p, "back": false}]

func _step() -> Array: return model.steps[at] if at < model.steps.size() else []
func _k() -> float: return minf(size.x, size.y) * .42
func _px(p: Vector2) -> Vector2: return size / 2. + Vector2(p.x, -p.y) * _k()
func _un(p: Vector2) -> Vector2: return Vector2(p.x - size.x / 2., size.y / 2. - p.y) / _k()
func _from() -> Vector2: return Vector2(_step()[0], _step()[1])
func _to() -> Vector2: return Vector2(_step()[2], _step()[3])

func _gui_input(e: InputEvent) -> void:
	if _step().is_empty() or not _back.is_empty(): return
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			grab_focus()
			if _un(e.position).distance_to(_from()) <= .34: hand = _un(e.position)
		elif hand != null:
			var ok := (hand as Vector2).distance_to(_to()) < .24
			_back = {"a": hand, "b": _to() if ok else _from(), "t": 0., "ok": ok}
		accept_event()
	elif e is InputEventMouseMotion and hand != null: hand = _un(e.position)
	elif e.is_action_pressed("ui_accept"):
		auto()
		accept_event()

## Folds one step by itself, for anyone who cannot drag.
func auto() -> void: if not _step().is_empty() and _back.is_empty(): _back = {"a": _from(), "b": _to(), "t": 1. if calm else -.4, "ok": true}

func _process(dt: float) -> void:
	_t += dt
	if _end > 0: _end += dt
	if not _back.is_empty():
		_back.t = minf(1., _back.t + dt * 5.)
		hand = (_back.a as Vector2).lerp(_back.b, maxf(0, _back.t))
		if _back.t >= 1.:
			var ok: bool = _back.ok
			_back = {}
			hand = null
			if ok:
				var r := Rules.fold_sheets(sheets, _from(), _to())
				sheets = r.stay + r.move
				at += 1
				folded.emit()
				if at >= model.steps.size():
					_end = .001
					finished.emit()
	queue_redraw()

func _sheet(s: Dictionary) -> void:
	var p := PackedVector2Array()
	for q: Vector2 in s.p: p.append(_px(q))
	var fill := back if s.back else front
	for i in 5: # a soft shadow
		var q := PackedVector2Array()
		for v in p: q.append(v + Vector2(0, 2. + i * 1.4))
		draw_colored_polygon(q, Color(0, 0, 0, .035))
		draw_polyline(q + PackedVector2Array([q[0]]), Color(0, 0, 0, .03), 3. + i * 2., true)
	draw_colored_polygon(p, fill)
	var thread := Color("#7a523820") if s.back else Color("#ffffff2e")
	for i in 26:
		var a := i * 2.4
		var o := size / 2. + Vector2(cos(a * 1.7), sin(a * 2.3)) * _k() * .8
		var line := PackedVector2Array()
		for j in 7:
			var u := j / 6.
			line.append(o + Vector2.from_angle(a) * _k() * .32 * u * (1. - u) + Vector2.from_angle(a + .7) * _k() * .3 * u * u)
		for piece in Geometry2D.intersect_polyline_with_polygon(line, p): if piece.size() > 1: draw_polyline(piece, thread, 1.2, true)
	draw_polyline(p + PackedVector2Array([p[0]]), Color(0, 0, 0, .14), 1., true)

func _draw() -> void:
	draw_style_box(Kit.flat(Kit.c.soft, 22), Rect2(Vector2(), size))
	var k := _k()
	var s := _step()
	var show := sheets
	var crease := PackedVector2Array()
	if not s.is_empty() and hand != null and (hand as Vector2).distance_to(_from()) > .02:
		var r := Rules.fold_sheets(sheets, _from(), hand)
		show = r.stay + r.move
		var side := Vector2(-r.u.y, r.u.x) * 2.
		crease = PackedVector2Array([_px(r.u * r.c + side), _px(r.u * r.c - side)])
	if _end > 0:
		var hop := 0. if calm else absf(sin(_end * 6.)) * exp(-_end * 1.8) * .16
		var q := 0. if calm else sin(_end * 12.) * exp(-_end * 2.6) * .10
		draw_set_transform(Vector2(-size.x / 2. * q, size.y / 2. * q - hop * k), 0, Vector2(1. + q, 1. - q))
	for f: Dictionary in show: _sheet(f)
	if _end > 0:
		for m: Array in model.marks: draw_circle(_px(Vector2(m[0], m[1])), m[2] * k, Color("#2a1c1c"), true, -1, true)
		draw_set_transform(Vector2())
		return
	if s.is_empty(): return
	if not crease.is_empty(): draw_dashed_line(crease[0], crease[1], Color(0, 0, 0, .2), k * .008, k * .03, true, true)
	var on := Color("#ff7f3f") if Kit.c == Kit.NIGHT else Color("#c8431f")
	var a := _px(hand if hand != null else _from())
	var b := _px(_to())
	if hand == null: # a dotted path from the corner to the ring
		var bend := (a + b) / 2. + Vector2(-(b.y - a.y), b.x - a.x) * .18
		var n := int(a.distance_to(b) / (k * .056))
		for i in range(1, n):
			var u := float(i) / n
			draw_circle(a.lerp(bend, u).lerp(bend.lerp(b, u), u), k * .011, on, true, -1, true)
	draw_arc(b, k * (.052 + (0. if calm else .006 + .006 * sin(_t * 4.))), 0, TAU, 40, on, k * .018, true)
	draw_circle(a, k * .062, on, true, -1, true)
	draw_circle(a, k * .026, Color("#fff8ea"), true, -1, true)
