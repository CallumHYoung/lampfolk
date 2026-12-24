class_name Play
## What opens on top of the room for the bigger toys: paper sumo, the telescope, the camera, the guest book, your flowers.
## The rules (how hard a push is, tonight's moon, who signed) live in rules.gd. The twin of web/js/play.js.

static func now() -> float: return Time.get_ticks_msec() / 1000.

# ---------- paper sumo. `send` tells the room: 0 start, 1-5 a push from you, 11-15 one from a practice partner, 90 and 91 who won
class Ring extends Control:
	var t: World.Thing
	var side := 0
	var other: Callable
	var send: Callable
	var note: Label
	var go: Button
	var _hit := -1
	var _theirs := -1
	var _word := ""
	var _left := 0.
	func _init(thing: World.Thing, i: int, who: Callable, tell: Callable) -> void:
		t = thing
		side = i
		other = who
		send = tell
		custom_minimum_size = Vector2(376, 124)
		mouse_filter = MOUSE_FILTER_IGNORE
	func live() -> bool: return not t.game.is_empty() and not t.game.has("lost")
	func phase() -> float: return (Play.now() - t.game.t0 - Rules.SUMO.wait) / Rules.SUMO.beat
	func press() -> void:
		if not live():
			_hit = -1
			_theirs = -1
			return send.call(0)
		var p := phase()
		var k := floori(p + .5)
		if k < 0 or k == _hit: return
		_hit = k
		var v := Rules.sumo_push((p - k) * Rules.SUMO.beat)
		_word = ["", "Early" if p < k else "Late", "Close", "Good", "Great", "Perfect"][v]
		_left = .8
		send.call(v)
	func _process(dt: float) -> void:
		var g := t.game
		var who: String = other.call()
		_left -= dt
		if live():
			var k := floori(phase() + .12)
			if who == "" and k >= 0 and k > _theirs:
				_theirs = k
				send.call(11 + [0, 1, 1, 2, 2, 2, 3, 3][randi() % 8])
			if live() and (side == 0 or who == "") and (absf(g.pos) >= Rules.SUMO.edge or Play.now() - g.t0 > Rules.SUMO.long): send.call(90 if g.pos >= 0 else 91)
		var on := live()
		note.text = (_word if _left > 0 else "Ready" if phase() < -.4 else "Push when the ring meets the line") if on else ("Out of the ring. Bow, and go again." if g.lost == side else "You win.") if not g.is_empty() else "Nobody across from you yet, so a practice partner will do." if who == "" else "You and %s." % who
		go.text = "Push" if on else "Start" if g.is_empty() else "Again"
		queue_redraw()
	func _draw() -> void:
		var ink: Color = Kit.c.text
		var hot: Color = Kit.c.on
		var y := size.y / 2.
		var left := 126.
		var w := size.x - 150.
		var at := clampf(left + w / 2. + (t.game.get("at", 0.) * (-1. if side else 1.)) / Rules.SUMO.edge * w / 2., left, left + w)
		draw_style_box(Kit.flat(Kit.c.edge, 6), Rect2(left - 6, y - 6, w + 12, 12))
		draw_style_box(Kit.flat(hot, 6), Rect2(left - 6, y - 6, at - left + 12, 12))
		draw_circle(Vector2(at, y), 13, ink, true, -1, true)
		draw_rect(Rect2(at - 1.5, y - 7, 3, 14), Kit.c.panel)
		var m := Vector2(62, y)
		draw_arc(m, 24, 0, TAU, 64, ink, 5, true)
		if not live(): return
		var p := phase()
		var f := fposmod(p, 1.)
		var near := maxf(0., 1. - absf(p - floorf(p + .5)) * Rules.SUMO.beat / .15)
		draw_arc(m, 24. + (1. - f) * 34., 0, TAU, 72, Color(hot, .2 if p < -1. else .35 + .65 * f), 5, true)
		draw_circle(m, 9. + near * 7., Color(hot, .25 + .75 * near), true, -1, true)

static func sumo(ui: UI, t: World.Thing, side: int, other: Callable, send: Callable) -> void:
	var v := Kit.column(8)
	v.add_child(ui.card_top("Paper sumo", "Close"))
	var r := Ring.new(t, side, other, send)
	v.add_child(r)
	r.note = Kit.text("", "Small")
	r.note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(r.note)
	r.go = Kit.button("Start", "Fill", r.press, true)
	r.go.custom_minimum_size.y = 54
	r.go.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS # the timing is the game, so it counts from the moment you press
	r.go.focus_mode = Control.FOCUS_NONE
	v.add_child(r.go)
	ui.show_card(v)
	ui.push = r.press

# ---------- the telescope: tonight's real moon, and one of our own constellations
class Stars extends Control:
	var stars: Dictionary
	var moon := 0.
	var calm := false
	var _t := 0.
	func _init(s: Dictionary, p: float, still: bool) -> void:
		stars = s
		moon = p
		calm = still
		if calm: _t = 9.
		custom_minimum_size = Vector2(376, 376)
	func _process(dt: float) -> void:
		_t += dt
		queue_redraw()
	func _draw() -> void:
		var c := size / 2.
		var r := minf(size.x, size.y) / 2. - 3.
		for i in 40: # deep blue at the rim, paler toward the ground
			var k := i / 39.
			var q := r * (1. - k * .97)
			draw_circle(c + Vector2(0, (r - q) * .30), q, Color("#0a1c30").lerp(Color("#173a55"), minf(1., k * 2.4)).lerp(Color("#2d5c78"), maxf(0., k * 1.7 - .7)), true, -1, true)
		for i in 90:
			var q := r * sqrt((i + .5) / 90.) * .97
			var w := 1.5 if i % 7 else 2.4
			draw_rect(Rect2(c + Vector2.from_angle(i * 2.39996) * q, Vector2(w, w)), Color(1, .94, .82, .35 + .35 * sin((0. if calm else _t) * (1. + i % 5 * .4) + i)))
		var at := func(s: Array) -> Vector2: return c + Vector2(-.16 + s[0] * .62, .16 - s[1] * .62) * r
		for n in stars.lines.size():
			var k := clampf(_t * 2.2 - .5 - n * .55, 0., 1.)
			if k <= 0: continue
			var a: Vector2 = at.call(stars.stars[stars.lines[n][0]])
			var b: Vector2 = at.call(stars.stars[stars.lines[n][1]])
			draw_line(a, a.lerp(b, k), Color("#ffd98aa6"), 2, true)
		for i in stars.stars.size():
			var p: Vector2 = at.call(stars.stars[i])
			var big: float = 4.2 + i % 3 + (0. if calm else sin(_t * 2. + i) * .6)
			var shape := PackedVector2Array()
			for k in 8: shape.append(p + Vector2.from_angle(k * PI / 4. - PI / 2.) * big * (.42 if k % 2 else 1.5))
			draw_colored_polygon(shape, Color("#fff3d6"))
		# the moon: a dark disc, then the lit part between its rim and the line of shadow
		var m := c + Vector2(.56, -.54) * r
		var mr := r * .20
		var e := cos(moon * TAU)
		var s := 1. if moon < .5 else -1.
		for i in 8: draw_circle(m, mr + 16. - i * 2., Color(1., .91, .72, .035 * (1. - e) / 2. * (1. + i * .25)), true, -1, true)
		draw_circle(m, mr, Color("#284a60"), true, -1, true)
		if e < .985:
			for i in 48: # in thin strips, because a crescent is a shape no polygon filler likes
				var a0 := -PI / 2. + i / 48. * PI
				var a1 := -PI / 2. + (i + 1) / 48. * PI
				var q := PackedVector2Array([m + Vector2(s * cos(a0) * e, sin(a0)) * mr, m + Vector2(s * cos(a0), sin(a0)) * mr, m + Vector2(s * cos(a1), sin(a1)) * mr, m + Vector2(s * cos(a1) * e, sin(a1)) * mr])
				draw_primitive(q.slice(0, 3), PackedColorArray([Color("#fff0cc")]), PackedVector2Array())
				draw_primitive(PackedVector2Array([q[0], q[2], q[3]]), PackedColorArray([Color("#fff0cc")]), PackedVector2Array())
			draw_arc(m, mr, -PI / 2. if s > 0 else PI / 2., PI / 2. if s > 0 else PI * 1.5, 40, Color("#fff0cc"), 1.5, true)
		draw_arc(c, r, 0, TAU, 128, Color("#c9974a"), 5, true)

static func telescope(ui: UI, day: String, calm: bool) -> void:
	var p := Rules.moon_at(Time.get_unix_time_from_system() * 1000.)
	var s: Dictionary = Bank.game.sky[Rules.pick("sky", day, Bank.game.sky.size())]
	var v := Kit.column(14)
	v.add_child(Kit.text(Rules.moon_name(p), "Big"))
	v.add_child(Stars.new(s, p, calm))
	v.add_child(Kit.text("%s. %s" % [s.name, s.tale], "Tale", true))
	_close(ui, v)
static func _close(ui: UI, v: Control) -> void:
	var b := Kit.button("Close", "Fill", ui.close_box, true)
	v.add_child(b)
	ui.box(v)
	b.grab_focus.call_deferred()

# ---------- a photograph of the room, straight from the picture on the screen, on a white card
static func develop(ui: UI, view: Image, area: Rect2, mid: Vector2, screen: Vector2, title: String, when: String) -> Image:
	var d := view.get_width() / screen.x
	var w := minf(minf(area.size.x, area.size.y * 1.34), screen.x - 8)
	var h := minf(w * .75, screen.y - 8)
	var from := (mid - Vector2(w, h) / 2.).clamp(Vector2(), screen - Vector2(w, h))
	var shot := view.get_region(Rect2i(from * d, Vector2(w, h) * d))
	const W := 1280.
	const EDGE := 46.
	var tall := roundf(W * h / w)
	shot.resize(int(W), int(tall), Image.INTERPOLATE_LANCZOS)
	var port := SubViewport.new() # the card is laid out off screen, once
	port.size = Vector2i(int(W + EDGE * 2), int(tall + EDGE + 132))
	port.render_target_update_mode = SubViewport.UPDATE_ONCE
	var back := ColorRect.new()
	back.color = Color("#fffaf0")
	back.size = port.size
	port.add_child(back)
	var pic := TextureRect.new()
	pic.texture = ImageTexture.create_from_image(shot)
	pic.position = Vector2(EDGE, EDGE)
	port.add_child(pic)
	for q: Array in [[title, Kit.serif, 46, "#2a1c1c", 0, W - 330.], [when, Kit.plain, 27, "#7a5a48", 2, W - 12.]]:
		var l := Label.new()
		l.text = q[0]
		l.add_theme_font_override("font", q[1])
		l.add_theme_font_size_override("font_size", q[2])
		l.add_theme_color_override("font_color", Color(q[3] as String))
		l.horizontal_alignment = q[4]
		l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		l.clip_text = true
		l.position = Vector2(EDGE + 6, EDGE + tall)
		l.size = Vector2(q[5], 132)
		port.add_child(l)
	ui.add_child(port)
	await RenderingServer.frame_post_draw
	var out := port.get_texture().get_image()
	port.queue_free()
	return out

static func photo_card(ui: UI, photo: Image, title: String) -> void:
	photo.generate_mipmaps()
	var v := Kit.column(14)
	var head := Kit.text("Got it", "Big")
	v.add_child(head)
	var pic := TextureRect.new()
	pic.texture = ImageTexture.create_from_image(photo)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	pic.custom_minimum_size = Vector2(560, 560. * photo.get_height() / photo.get_width())
	v.add_child(pic)
	var r := Kit.row()
	r.add_child(Kit.button("Close", "Line", ui.close_box, true))
	var keep := Kit.button("Save picture", "Fill", func() -> void: pass, true)
	keep.pressed.connect(func() -> void:
		var place := OS.get_system_dir(OS.SYSTEM_DIR_PICTURES).path_join("Lampfolk")
		DirAccess.make_dir_recursive_absolute(place)
		var file := place.path_join("%s %s.png" % [title.validate_filename().replace(".", ""), Time.get_datetime_string_from_system().replace(":", "-").replace("T", " ")])
		head.text = "Saved in Pictures, Lampfolk" if photo.save_png(file) == OK else "That could not be saved"
		keep.disabled = true)
	r.add_child(keep)
	v.add_child(r)
	ui.box(v)

# ---------- the guest book. can: "sign", "done" (today), "out" (nobody home to hand it to you), or "mine"
static func _ago(day: String, today: String) -> String:
	if day == "": return "a while ago"
	var n := roundi((Time.get_unix_time_from_datetime_string(today + "T12:00:00") - Time.get_unix_time_from_datetime_string(day + "T12:00:00")) / 86400.)
	if n < 60: return "today" if n <= 0 else "yesterday" if n == 1 else "%d days ago" % n
	return "%s %s" % [["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][clampi(int(day.substr(5, 2)) - 1, 0, 11)], day.left(4)]
static func guest_book(ui: UI, rows: Array, can: String, today: String, sign: Callable) -> void:
	var v := Kit.column(12)
	v.add_child(Kit.text("Guest book", "Big"))
	if rows.is_empty(): v.add_child(Kit.text("Nobody has signed yet. Ask somebody round." if can == "mine" else "The first page is empty.", "", true))
	else:
		var s := ScrollContainer.new()
		s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		s.custom_minimum_size.y = minf(340, rows.size() * 65.)
		var l := Kit.column(5)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		for q: Array in rows:
			var c := Kit.box("Soft")
			var r := Kit.row(12)
			r.add_child(Kit.Lantern.new(Color(q[1] as String)))
			var times := int(q[2])
			r.add_child(ui.two(q[0], "%s, last %s" % ["Once" if times == 1 else "Twice" if times == 2 else "%d times" % times, _ago(q[3], today)]))
			c.add_child(r)
			l.add_child(c)
		s.add_child(l)
		v.add_child(s)
	if can == "out": v.add_child(Kit.text("They are out. You can sign it when they are home.", "Small", true))
	elif can == "mine" and not rows.is_empty(): v.add_child(Kit.text("Everyone who signed, newest first.", "Small", true))
	var r := Kit.row()
	r.add_child(Kit.button("Close", "Line", ui.close_box, true))
	if can in ["sign", "done"]:
		var b := Kit.button("Sign it" if can == "sign" else "Signed today", "Fill", sign, true)
		b.disabled = can == "done"
		r.add_child(b)
	v.add_child(r)
	ui.box(v)

# ---------- flowers you have found, as eight little pictures. The ones you have not are only shapes
static func blooms(ui: UI, mask: int) -> GridContainer:
	var g := Kit.grid(4)
	for i in Rules.KINDS:
		var has := mask >> i & 1 == 1
		var c := Kit.box("Pic")
		if not has: c.add_theme_stylebox_override("panel", Kit.flat(Color.TRANSPARENT, 18, Vector2(), 1.5, Kit.c.edge))
		c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var v := Kit.column(-4)
		var pic := TextureRect.new()
		pic.custom_minimum_size = Vector2(76, 78)
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if not has: pic.modulate.a = .42
		ui.pictures.flower(pic, i, has)
		v.add_child(pic)
		var l := Kit.text(Bank.game.flowers[i].name, "Head" if has else "Small")
		l.add_theme_font_size_override("font_size", 13)
		if not has: l.modulate.a = .75
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(l)
		var m := MarginContainer.new()
		m.add_theme_constant_override("margin_bottom", 8)
		m.mouse_filter = Control.MOUSE_FILTER_IGNORE
		m.add_child(v)
		c.add_child(m)
		c.mouse_filter = Control.MOUSE_FILTER_PASS
		g.add_child(c)
	return g
static func flower_box(ui: UI, mask: int, whose: String) -> void:
	var n := Rules.count(mask)
	var v := Kit.column(14)
	v.add_child(Kit.text("%s’s flowers" % whose if whose != "" else "Your flowers", "Big", true))
	v.add_child(blooms(ui, mask))
	v.add_child(Kit.text("%d of 8 found." % n if whose != "" else "All eight. Every bed in the Paper Garden opens when you walk in." if n == Rules.KINDS else "%d of 8 found. There is one by the door of every room you visit, and it changes each day." % n, "Small", true))
	_close(ui, v)
