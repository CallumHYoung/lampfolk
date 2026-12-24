class_name UI
extends CanvasLayer
## Everything on top of the picture: panels, cards, names, speech, little floating bits.
## It asks the game to do things and never changes it by itself. The twin of web/js/ui.js.

const VISIT := {"real": "Real time", "morning": "Morning", "day": "Day", "sunset": "Sunset", "night": "Night"}
const BLURB := {"sit": "You and your visitors can sit on it.", "nap": "Somewhere to lie down.", "rock": "It rocks while you sit in it.", "bathe": "Climb in for a warm soak.", "light": "Tap it to light it or put it out.", "read": "Take a very short story from it.", "tea": "Pour yourself a cup of tea.", "fold": "One sheet of paper a day. Fold it and keep it.", "dress": "Change how you look behind it.", "smell": "Lean in. It smells nice.", "water": "Water it once a day. After a few days it flowers.", "feed": "The fish are always hungry.", "pet": "She likes it. Mostly.", "ring": "Everyone in the room hears them.", "dance": "Step on and dance.", "drum": "Everyone in the room hears it. Everyone.", "wish": "Visitors tie wishes to it for you to read.", "music": "Three records. Everyone hears the same song.", "koto": "Nine strings you can really play. Keys 1 to 9 work too.", "swing": "Room for two. Click it again to go higher.", "den": "Crawl in, and there is a story waiting. Room for two.", "sign": "Visitors sign it, and it counts how often they come back.", "blow": "It turns by itself. Blow on it and it really goes.", "flowers": "Shows every flower you have found. Visitors can see it too.", "time": "It keeps real time.", "shake": "Shake it and the petals come down.", "firework": "Three paper fireworks a go, and it never runs out. Everyone sees them.", "photo": "Counts to three and takes a picture of everybody in the room. You can keep it.", "ride": "It needs two, really. One of you will be stuck at the bottom otherwise.", "show": "Four tiny plays, one card at a time. Everyone in the room can watch.", "stars": "Tonight’s real moon, and stars nobody else has named.", "sumo": "Sit down across from a friend and push. On your own, you get a practice partner."}
const MARGIN := 30.

var game: Node # game.gd
var pictures := Pictures.new()
var open := ""
var part := "head"
var dye := "cOutfit"
var tab := "shop"
var shelf := "Seats"
var want := ""
var past := []
var locks := []
var sheet: FoldSheet
var night := false

var over := Control.new()
var root := Control.new()
var title: Label
var line: Button
var count: Label
var mute: Button
var purse_bar: PanelContainer
var say_bar: PanelContainer
var text: LineEdit
var log_box: VBoxContainer
var wheel_box: PanelContainer
var nav: PanelContainer
var nav_buttons := {}
var panel: PanelContainer
var card: PanelContainer
var koto := []
var push := Callable() ## what the space bar does while a sumo match is open
var white: ColorRect
var _caps := {}
var toast_box: PanelContainer
var tip: PanelContainer
var dim: ColorRect
var dialog: PanelContainer
var doors: Doors
var _after := Callable()
var _toast_left := 0.
var _tags := {}
var _bits := []
var _key := ""
var _sizing := false
var _last_string := -1

## Two paper screens that slide shut while the place changes.
class Doors extends Control:
	var shut := 0.
	func _init() -> void:
		set_anchors_preset(PRESET_FULL_RECT)
		mouse_filter = MOUSE_FILTER_IGNORE
	func to(v: float, secs: float) -> void:
		var t := create_tween()
		t.tween_property(self, "shut", v, secs).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
		t.parallel().tween_method(func(_x: float) -> void: queue_redraw(), 0., 1., secs)
		await t.finished
	func _draw() -> void:
		if shut <= .001: return
		var w := size.x / 2.
		for s in 2:
			var x := -w * (1. - shut) if s == 0 else size.x - w * shut
			draw_rect(Rect2(x, 0, w + 1, size.y), Kit.c.sheet)
			for i in range(1, 4): draw_rect(Rect2(x + w * i / 4. - 2.5, 0, 5, size.y), Kit.c.bar)
			for i in range(1, 6): draw_rect(Rect2(x, size.y * i / 6. - 2.5, w + 1, 5), Kit.c.bar)
			for q: Rect2 in [Rect2(x, 0, w + 1, 14), Rect2(x, size.y - 14, w + 1, 14), Rect2(x + (w - 14 if s == 0 else 0.), 0, 14, size.y)]: draw_rect(q, Kit.c.wood)

## A speech bubble with its little tail.
class Say extends PanelContainer:
	func _draw() -> void: draw_colored_polygon(PackedVector2Array([Vector2(size.x / 2. - 7, size.y - 1), Vector2(size.x / 2. + 7, size.y - 1), Vector2(size.x / 2., size.y + 7)]), Color("#fffaf0"))

func _init(g: Node) -> void: game = g

func _ready() -> void:
	layer = 2
	add_child(pictures)
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(root)
	over.set_anchors_preset(Control.PRESET_FULL_RECT)
	over.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.clip_contents = true
	root.add_child(over)
	# top left: where you are
	var head := Kit.column(0)
	_pin(head, 0, 0)
	title = Kit.text("", "Room")
	line = Kit.button("", "Clear", func() -> void: toggle("rooms"))
	line.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	head.add_child(title)
	var tuck := MarginContainer.new()
	tuck.add_theme_constant_override("margin_left", -12)
	tuck.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tuck.add_child(line)
	head.add_child(tuck)
	# top right: your origami
	purse_bar = Kit.box("Bar")
	var p := Kit.row(2)
	var inside := Kit.row(8)
	inside.add_child(Kit.icon("crane", 26, "on"))
	count = Kit.text("0", "Count")
	inside.add_child(count)
	var wrap := MarginContainer.new()
	for q: Array in [["left", 12], ["right", 14]]: wrap.add_theme_constant_override("margin_" + q[0], q[1])
	wrap.add_child(inside)
	var today := Kit.card(wrap, "Pic", func() -> void: toggle("today"))
	today.add_theme_stylebox_override("panel", StyleBoxEmpty.new())
	today.custom_minimum_size.y = 44
	today.get_meta("button").tooltip_text = "Origami. See what you can find today"
	p.add_child(today)
	mute = Kit.button("", "", func() -> void: game.set_sound(not game.save.sound))
	mute.icon = load("res://art/sound.svg")
	mute.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mute.tooltip_text = "Sound"
	p.add_child(mute)
	purse_bar.add_child(p)
	_pin(purse_bar, 1, 0)
	# bottom left: talking
	log_box = Kit.column(3)
	_pin(log_box, 0, 1, Vector2(0, -62))
	say_bar = Kit.box("Bar")
	var r := Kit.row(4)
	var moves := Kit.button("", "", func() -> void: wheel(not wheel_box.visible))
	moves.icon = load("res://art/moves.svg")
	moves.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	moves.tooltip_text = "Moves"
	r.add_child(moves)
	text = LineEdit.new()
	text.placeholder_text = "Say something"
	text.max_length = 120
	text.custom_minimum_size = Vector2(290, 44)
	text.keep_editing_on_text_submit = false
	text.text_submitted.connect(func(_t: String) -> void: _say())
	r.add_child(text)
	var send := Kit.button("", "", _say)
	send.icon = load("res://art/send.svg")
	send.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	send.tooltip_text = "Say it"
	r.add_child(send)
	say_bar.add_child(r)
	_pin(say_bar, 0, 1)
	wheel_box = Kit.box("Bar")
	var w := Kit.grid(6, 2)
	for m: Dictionary in Bank.game.moves: w.add_child(Kit.button(m.name, "", func() -> void: game.move(m.id)))
	wheel_box.add_child(w)
	wheel_box.hide()
	_pin(wheel_box, 0, 1, Vector2(0, -60))
	# bottom right: the menu
	nav = Kit.box("Bar")
	var n := Kit.row(4)
	for q: Array in [["decorate", "Decorate"], ["look", "Look"], ["rooms", "Rooms"]]:
		var b := Kit.choice(q[1], false, func() -> void: toggle(q[0]), "")
		b.custom_minimum_size.y = 44
		nav_buttons[q[0]] = b
		n.add_child(b)
	nav.add_child(n)
	_pin(nav, 1, 1)
	panel = Kit.box()
	panel.custom_minimum_size.x = 372
	panel.anchor_left = 1
	panel.anchor_right = 1
	panel.anchor_bottom = 1
	panel.offset_left = -372 - MARGIN
	panel.offset_right = -MARGIN
	panel.offset_top = 82
	panel.offset_bottom = -84
	panel.hide()
	root.add_child(panel)
	card = Kit.box()
	card.hide()
	_pin(card, .5, 1, Vector2(0, -74))
	tip = Kit.box("Tip")
	tip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tip.add_child(Kit.text("", "Head"))
	tip.hide()
	root.add_child(tip)
	dim = ColorRect.new()
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.gui_input.connect(func(e: InputEvent) -> void: if e is InputEventMouseButton and e.pressed: close_box())
	dim.hide()
	root.add_child(dim)
	dialog = Kit.box()
	dialog.hide()
	_pin(dialog, .5, .5)
	toast_box = Kit.box("Toast")
	toast_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_box.modulate.a = 0
	_pin(toast_box, .5, 1, Vector2(0, -74))
	white = ColorRect.new()
	white.color = Color("#fffaf0")
	white.modulate.a = 0
	white.set_anchors_preset(Control.PRESET_FULL_RECT)
	white.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(white)
	doors = Doors.new()
	root.add_child(doors)
	_retheme()

## Fixes a box to a corner or an edge and lets it grow away from there.
func _pin(c: Control, x: float, y: float, by := Vector2()) -> void:
	c.set_anchor_and_offset(SIDE_LEFT, x, by.x + (MARGIN if x == 0. else -MARGIN if x == 1. else 0.), true)
	c.set_anchor_and_offset(SIDE_RIGHT, x, by.x + (MARGIN if x == 0. else -MARGIN if x == 1. else 0.), true)
	c.set_anchor_and_offset(SIDE_TOP, y, by.y + (22. if y == 0. else -22. if y == 1. else 0.), true)
	c.set_anchor_and_offset(SIDE_BOTTOM, y, by.y + (22. if y == 0. else -22. if y == 1. else 0.), true)
	c.grow_horizontal = Control.GROW_DIRECTION_END if x == 0. else Control.GROW_DIRECTION_BEGIN if x == 1. else Control.GROW_DIRECTION_BOTH
	c.grow_vertical = Control.GROW_DIRECTION_END if y == 0. else Control.GROW_DIRECTION_BEGIN if y == 1. else Control.GROW_DIRECTION_BOTH
	root.add_child(c)
func _fit(c: Control) -> void: c.reset_size.call_deferred()

func set_night(on: bool) -> void:
	if on == night: return
	night = on
	_retheme()
func _retheme() -> void:
	Kit.c = Kit.NIGHT if night else Kit.DAY
	root.theme = Kit.theme_night if night else Kit.theme_day
	dim.color = Kit.c.shade
	if purse_bar: (purse_bar.find_children("*", "TextureRect", true, false)[0] as TextureRect).self_modulate = Kit.c.on
	if open != "": paint()

## The part of the window the room may use.
func free_area() -> Rect2:
	var s := root.size
	if push.is_valid() and card.visible: return Rect2(0, 26, s.x, maxf(200, card.position.y - 26)) # above the sumo card
	return Rect2(0, 34, panel.position.x if open != "" else s.x, s.y - 60)
func _clear(c: Node) -> void:
	for q in c.get_children():
		c.remove_child(q)
		q.queue_free()
func typing() -> bool: return get_viewport().gui_get_focus_owner() is LineEdit

# ---------- the panel
func toggle(p: String) -> void: show_panel("" if open == p else p)
func show_panel(p: String) -> void:
	var was := open
	if p == "decorate" and not game.mine():
		toast("This is not your room. Go home to move furniture.")
		p = was
	for k: String in nav_buttons: nav_buttons[k].set_pressed_no_signal(k == p)
	if p == was: return
	open = p
	want = ""
	if was == "look": game.done_look()
	if p == "decorate" and game.save.chest.is_empty() and tab == "chest": tab = "shop"
	game.set_editing(p == "decorate")
	panel.visible = p != ""
	if p != "":
		wheel(false)
		hide_card()
		_key = ""
		paint()
		panel.modulate.a = 0
		create_tween().tween_property(panel, "modulate:a", 1., .16)

func paint() -> void:
	if open == "": return
	var now := ".".join([open, tab, shelf, want, part, str(game.world.sel.id) if game.world.sel else ""])
	var old := panel.find_children("Body", "ScrollContainer", true, false)
	var keep: int = old[0].scroll_vertical if not old.is_empty() and now == _key else 0
	var had := get_viewport().gui_get_focus_owner()
	var hold: String = had.get_meta("k") if had and panel.is_ancestor_of(had) and had.has_meta("k") else ""
	_key = now
	_clear(panel)
	var v := Kit.column(10)
	panel.add_child(v)
	match open:
		"decorate": _decorate(v)
		"look": _look(v)
		"rooms": _rooms(v)
		"today": _today(v)
	var body: ScrollContainer = panel.find_children("Body", "ScrollContainer", true, false)[0]
	if keep: body.set_deferred("scroll_vertical", keep)
	if hold != "": for b in panel.find_children("*", "Control", true, false): if b.has_meta("k") and b.get_meta("k") == hold: (b as Control).grab_focus.call_deferred()

func _top(v: Control, name_: String, extra: Array = []) -> void:
	var r := Kit.row(4)
	var t := Kit.text(name_, "Title")
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	r.add_child(t)
	for b: Control in extra: r.add_child(b)
	r.add_child(Kit.button("Done", "Line", func() -> void: show_panel("")))
	v.add_child(r)
func _body(v: Control) -> VBoxContainer:
	var s := ScrollContainer.new()
	s.name = "Body"
	s.size_flags_vertical = Control.SIZE_EXPAND_FILL
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(s)
	var b := Kit.column(12)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.add_child(b)
	return b
func _tabs(v: Control, list: Array, now: String, pick: Callable) -> void:
	var f := Kit.flow(2)
	for q: Array in list: f.add_child(Kit.choice(q[1], q[0] == now, func() -> void: pick.call(q[0]), ""))
	v.add_child(f)
## A grid of pictures. fill(TextureRect, index) puts the picture in.
func _pics(list: Array, chosen: int, fill: Callable, press: Callable, prices := []) -> GridContainer:
	var g := Kit.grid(3)
	for i in list.size():
		var t := TextureRect.new()
		t.custom_minimum_size = Vector2(110, 110)
		t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		t.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		fill.call(t, i)
		var c := Kit.card(t, "Pic", func() -> void: press.call(i), i == chosen)
		c.get_meta("button").tooltip_text = list[i]
		c.get_meta("button").set_meta("k", "pic%d" % i)
		if not prices.is_empty():
			var badge := Kit.box("Price")
			badge.size_flags_horizontal = Control.SIZE_SHRINK_END
			badge.size_flags_vertical = Control.SIZE_SHRINK_END
			badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
			badge.add_child(_price(prices[i], "Head"))
			c.add_child(badge)
		g.add_child(c)
	return g
func _price(n: int, type: String, tone := "on") -> HBoxContainer:
	var r := Kit.row(3)
	r.add_child(Kit.text(str(n), type))
	r.add_child(Kit.icon("crane", 17, tone))
	return r
func _dyes(now: String, own: bool, pick: Callable) -> HFlowContainer:
	var f := Kit.flow(4)
	if own: f.add_child(Kit.Dye.new(null, now == "", func() -> void: pick.call(""), "Original"))
	for n: String in Bank.data.dyes: f.add_child(Kit.Dye.new(People.dye(n), n == now, func() -> void: pick.call(n), n.capitalize()))
	return f
func _picks(list: Dictionary, now: String, pick: Callable) -> HFlowContainer:
	var f := Kit.flow(4)
	for k: String in list: f.add_child(Kit.choice(list[k], k == now, func() -> void: pick.call(k)))
	return f
## The big button that spends origami.
func _buy(words: String, n: int, can: bool, press: Callable) -> PanelContainer:
	var r := Kit.row(7)
	r.alignment = BoxContainer.ALIGNMENT_CENTER
	var l := Kit.text("%s %d" % [words, n])
	l.add_theme_font_override("font", Kit.strong)
	l.add_theme_color_override("font_color", Kit.c.onink if can else Kit.c.text)
	r.add_child(l)
	r.add_child(Kit.icon("crane", 22, "onink" if can else "text"))
	var c := Kit.card(r, "Pic", press)
	c.custom_minimum_size.y = 50
	c.add_theme_stylebox_override("panel", Kit.flat(Kit.c.on, 25) if can else Kit.flat(Color.TRANSPARENT, 25, Vector2(), 1.5, Kit.c.edge))
	c.get_meta("button").disabled = not can
	if not can: r.modulate.a = .5
	return c

func _decorate(v: Control) -> void:
	var save: Dictionary = game.save
	var t: World.Thing = game.world.sel
	var undo := Kit.button("Undo", "Line", func() -> void:
		game.undo()
		paint())
	undo.disabled = game.past.is_empty()
	if t:
		_top(v, t.info.name, [undo])
		var b := _body(v)
		var r := Kit.row()
		r.add_child(Kit.button("Turn", "Line", func() -> void:
			game.turn()
			paint(), true))
		if t.info.use == "light":
			var l := Kit.choice("Light", not t.off, func() -> void:
				game.change({"off": not t.off})
				paint())
			l.custom_minimum_size.y = 44
			l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			r.add_child(l)
		r.add_child(Kit.button("Put away", "Line", func() -> void:
			game.put_away()
			paint(), true))
		b.add_child(r)
		b.add_child(_dyes(t.dye, true, func(n: String) -> void:
			game.change({"dye": n})
			paint()))
		var names: Array = Bank.data.prints.map(func(n: String) -> String: return "Print: " + n.to_lower())
		b.add_child(_pics(names, t.pat, func(pic: TextureRect, i: int) -> void: pictures.thing(pic, t.kind, t.dye, i, .72), func(i: int) -> void:
			game.change({"pat": i})
			paint()))
		return
	if want != "":
		var k := want
		var d: Dictionary = Bank.game.things[k]
		var poor: bool = save.purse.n < d.price
		var r := Kit.row(4)
		r.add_child(Kit.button("Back", "Line", func() -> void:
			want = ""
			paint()))
		var name_ := Kit.text(d.name, "Title")
		name_.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name_.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		r.add_child(name_)
		r.add_child(Kit.button("Done", "Line", func() -> void: show_panel("")))
		v.add_child(r)
		var b := _body(v)
		var stage := Kit.box("Pic")
		var pic := TextureRect.new()
		pic.custom_minimum_size = Vector2(0, 216)
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		stage.add_child(pic)
		pictures.thing(pic, k, "", 0, 1., 480)
		b.add_child(stage)
		b.add_child(Kit.text(BLURB.get(d.use, ""), "Small", true))
		b.add_child(_buy("Get it for", int(d.price), not poor, func() -> void:
			if game.buy(k): want = ""
			paint()))
		if poor: b.add_child(Kit.text("You have %d. Click your origami at the top to see how to find more today." % save.purse.n, "Small", true))
		return
	_top(v, "Decorate", [undo])
	_tabs(v, [["shop", "Shop"], ["chest", "Chest" + (" %d" % save.chest.size() if save.chest.size() else "")], ["room", "Room"]], tab, func(q: String) -> void:
		tab = q
		paint())
	var b := _body(v)
	if tab == "shop":
		var list: Array = Bank.game.things.keys().filter(func(k: String) -> bool: return Bank.game.things[k].get("shelf", "") == shelf)
		var shelves := {}
		for s: String in Bank.game.shelves: shelves[s] = s
		b.add_child(_picks(shelves, shelf, func(s: String) -> void:
			shelf = s
			paint()))
		b.add_child(_pics(list.map(func(k: String) -> String: return Bank.game.things[k].name), -1, func(pic: TextureRect, i: int) -> void: pictures.thing(pic, list[i]), func(i: int) -> void:
			want = list[i]
			paint(), list.map(func(k: String) -> int: return int(Bank.game.things[k].price))))
		b.add_child(Kit.text("Drag things in the room to move them. Click one to turn it, recolour it or put it away.", "Small", true))
	elif tab == "chest":
		if not save.chest.is_empty(): b.add_child(_pics(save.chest.map(func(c: Array) -> String: return Bank.game.things[c[0]].name), -1, func(pic: TextureRect, i: int) -> void: pictures.thing(pic, save.chest[i][0], save.chest[i][1], int(save.chest[i][2])), func(i: int) -> void:
			game.take_out(i)
			paint()))
		b.add_child(Kit.text("Your chest is empty. Things you put away wait here, and they never cost anything to take out again." if save.chest.is_empty() else "Click a piece to put it back in the room.", "Small", true))
	else:
		var h: Dictionary = save.home
		b.add_child(_field("Room name", h.name, 32, func(s: String) -> void: game.set_home({"name": s})))
		b.add_child(Kit.text("Walls and floor", "Head"))
		var g := Kit.grid(4)
		for k: String in Bank.game.papers:
			var p: Dictionary = Bank.game.papers[k]
			var c := Kit.column(4)
			c.add_child(Kit.Swatch.new(Color(p.wall as String), Color(p.floor as String)))
			if k in save.papers:
				var l := Kit.text(p.name, "Head")
				l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				c.add_child(l)
			else:
				var r := _price(int(p.price), "Head")
				r.alignment = BoxContainer.ALIGNMENT_CENTER
				c.add_child(r)
			var q := Kit.card(c, "Pic", func() -> void:
				game.paper(k)
				paint(), k == h.paper)
			q.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			q.custom_minimum_size.y = 88
			q.get_meta("button").tooltip_text = p.name
			g.add_child(q)
		b.add_child(g)
		b.add_child(Kit.text("Time of day", "Head"))
		b.add_child(_picks(VISIT, h.light, func(k: String) -> void:
			game.set_home({"light": k})
			paint()))
		b.add_child(Kit.text("Visitors", "Head"))
		b.add_child(_picks({"0": "Everyone", "1": "Nobody"}, "1" if h.shut else "0", func(k: String) -> void:
			game.set_home({"shut": k == "1"})
			paint()))
		var big: int = Bank.game.origami.biggerRoom
		if h.size < 9: b.add_child(_buy("Bigger room,", big, save.purse.n >= big, func() -> void: game.bigger()))

func _field(label: String, now: String, most: int, done: Callable) -> VBoxContainer:
	var v := Kit.column(6)
	if label != "": v.add_child(Kit.text(label, "Head"))
	var e := LineEdit.new()
	e.text = now
	e.max_length = most
	e.custom_minimum_size.y = 44
	e.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	e.text_submitted.connect(func(_s: String) -> void: e.release_focus())
	e.focus_exited.connect(func() -> void: if e.text != now and not e.is_queued_for_deletion(): done.call(e.text))
	v.add_child(e)
	return v

func _keys(k: String) -> Array: return Bank.data.colours.keys() if k == "colour" else Bank.data.sizes.keys() if k == "size" else [k]
func _kept(k: String) -> bool: return _keys(k).all(func(x: String) -> bool: return x in locks)
func _look(v: Control) -> void:
	var d: Dictionary = game.save.look
	var r := Kit.row(4)
	var name_ := _field("", game.save.name, 20, func(s: String) -> void: game.rename(s))
	name_.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.add_child(name_)
	r.add_child(Kit.button("Shuffle", "Line", func() -> void:
		past.append(d.duplicate())
		game.shuffle(locks)
		paint()))
	r.add_child(Kit.button("Done", "Fill", func() -> void: show_panel("")))
	v.add_child(r)
	var tabs := []
	for k: String in Bank.data.parts: tabs.append([k, Bank.data.parts[k][0]])
	tabs.append_array([["colour", "Colours"], ["size", "Size"]])
	for q: Array in tabs: if _kept(q[0]): q[1] += " •"
	_tabs(v, tabs, part, func(k: String) -> void:
		part = k
		paint())
	var b := _body(v)
	if part == "colour":
		var g := Kit.grid(5, 4)
		for k: String in Bank.data.colours:
			var c := Kit.column(4)
			var dot := Kit.Lantern.new(People.dye(d[k]), 30)
			dot.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
			c.add_child(dot)
			var l := Kit.text((Bank.data.colours[k] as String).split(" ")[0], "Small")
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			c.add_child(l)
			c.alignment = BoxContainer.ALIGNMENT_CENTER
			var q := Kit.card(c, "Pic", func() -> void:
				dye = k
				paint(), k == dye)
			q.custom_minimum_size = Vector2(66, 76)
			g.add_child(q)
		b.add_child(g)
		b.add_child(_dyes(d[dye], false, func(n: String) -> void: _wear({dye: n})))
	elif part == "size":
		for k: String in Bank.data.sizes:
			var q: Array = Bank.data.sizes[k]
			b.add_child(Kit.text(q[0], "Head"))
			var s := HSlider.new()
			s.min_value = q[1]
			s.max_value = q[2]
			s.step = .005
			s.set_value_no_signal(d[k])
			s.custom_minimum_size.y = 34
			s.value_changed.connect(func(x: float) -> void:
				if not _sizing: past.append(game.save.look.duplicate())
				_sizing = true
				var to: Dictionary = game.save.look.duplicate()
				to[k] = x
				game.wear(to, false))
			s.drag_ended.connect(func(_c: bool) -> void: _sizing = false)
			b.add_child(s)
	else: b.add_child(_pics(Bank.data.parts[part][1], int(d[part]), func(pic: TextureRect, i: int) -> void: pictures.piece(pic, part, i, d), func(i: int) -> void: _wear({part: i})))
	var under := Kit.row()
	var keep := Kit.choice("Keep when shuffling", _kept(part), func() -> void:
		var on := _kept(part)
		for k: String in _keys(part):
			locks.erase(k)
			if not on: locks.append(k)
		paint())
	keep.custom_minimum_size.y = 44
	keep.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	under.add_child(keep)
	var undo := Kit.button("Undo", "Line", func() -> void:
		if not past.is_empty(): game.wear(past.pop_back())
		paint(), true)
	undo.disabled = past.is_empty()
	under.add_child(undo)
	b.add_child(under)
func _wear(what: Dictionary) -> void:
	past.append(game.save.look.duplicate())
	if past.size() > 60: past.pop_front()
	var to: Dictionary = game.save.look.duplicate()
	to.merge(what, true)
	game.wear(to)
	paint()

func _rooms(v: Control) -> void:
	_top(v, "Rooms")
	var b := _body(v)
	var l: Dictionary = game.places()
	var list := Kit.column(4)
	for r: Dictionary in l.open: list.add_child(_place(r))
	b.add_child(list)
	b.add_child(Kit.text("Friends" if l.people.is_empty() else "People online", "Head"))
	var who := Kit.column(4)
	for r: Dictionary in l.people + l.known: who.add_child(_place(r))
	if who.get_child_count(): b.add_child(who)
	if l.people.is_empty(): b.add_child(Kit.text(game.net_line(), "Small", true))
	b.add_child(_field("Village", game.village, 200, func(s: String) -> void: game.set_village(s)))
	b.add_child(Kit.text("The address where you and your friends meet. Everyone types the same one.", "Faint", true))
func _place(r: Dictionary) -> PanelContainer:
	var h := Kit.row(12)
	h.add_child(Kit.Lantern.new(Color(r.color as String)))
	h.add_child(two(r.name, r.note))
	var end: String = "You are here" if r.here else "Closed" if r.get("shut") else "%d here" % r.n if r.n else ""
	if end != "": h.add_child(_end(end))
	var c := Kit.card(h, "Soft", func() -> void: game.goto(r.id))
	c.custom_minimum_size.y = 56
	c.find_children("*", "Button", true, false)[0].disabled = r.here or r.get("shut", false)
	return c
func two(a: String, b: String) -> VBoxContainer:
	var v := Kit.column(0)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	var t := Kit.text(a, "", true)
	v.add_child(t)
	if b != "": v.add_child(Kit.text(b, "Small", true))
	return v
func _end(s: String) -> Label:
	var l := Kit.text(s, "Faint")
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	return l

func _today(v: Control) -> void:
	_top(v, "Today")
	var b := _body(v)
	b.add_child(Kit.text("Each of these is worth 1 origami. They come back tomorrow.", "Small", true))
	var wish: Dictionary = game.wish()
	var p: Rules.Purse = game.save.purse
	var add := func(into: Control, k: String, name_: String, note: String) -> void:
		var all := int(Bank.game.origami.daily[k])
		var got := int(p.got.get(k, 0))
		var h := Kit.row(12)
		var tick := Kit.box("Pic")
		tick.custom_minimum_size = Vector2(26, 26)
		tick.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		tick.add_theme_stylebox_override("panel", Kit.flat(Kit.c.on, 13, Vector2(5, 5)) if got >= all else Kit.flat(Color.TRANSPARENT, 13, Vector2(), 2, Kit.c.edge))
		if got >= all: tick.add_child(Kit.icon("tick", 16, "onink"))
		h.add_child(tick)
		h.add_child(two(name_, note))
		if all > 1: h.add_child(_end("%d of %d" % [got, all]))
		var c := Kit.box("Soft")
		c.custom_minimum_size.y = 56
		c.add_child(h)
		into.add_child(c)
	var l := Kit.column(4)
	add.call(l, "letter", "Open your letter", "By the door of your room")
	add.call(l, "fold", "Fold a sheet of paper", "At any folding desk")
	add.call(l, "wish", wish.text, "Today’s wish. Try " + wish.where)
	add.call(l, "crane", "Catch paper cranes", "They land on the Landing")
	add.call(l, "receive", "Be given one", "By other people")
	b.add_child(l)
	var m := Kit.column(4)
	b.add_child(Kit.text("Out visiting", "Head"))
	add.call(m, "pick", "Pick the flower by somebody’s door", "Each room grows a different one every day")
	add.call(m, "host", "Have somebody pick yours", "Leave your door open")
	add.call(m, "garden", "See all eight beds in flower", "At the Paper Garden. Bring people")
	add.call(m, "give", "Give an origami to somebody", "It costs you nothing. Click a person")
	b.add_child(m)
	b.add_child(Kit.text("Flowers you have found, %d of 8" % Rules.count(game.save.posy.mask), "Head"))
	b.add_child(Kit.text("A kind you have never had before is worth 1 origami.", "Small", true))
	b.add_child(Play.blooms(self, game.save.posy.mask))

# ---------- cards and boxes
func _say() -> void:
	if text.text.strip_edges() != "": game.say(text.text)
	text.clear()
	text.release_focus()
func wheel(on: bool) -> void:
	wheel_box.visible = on
	_fit(wheel_box)
	log_box.visible = not on
func hide_card() -> void:
	card.hide()
	koto = []
	if push.is_valid():
		push = Callable()
		game.world.focus = null
func show_card(inside: Control) -> void:
	_clear(card)
	card.add_child(inside)
	card.show()
	_fit(card)
func card_top(name_: String, close: String) -> HBoxContainer:
	var r := Kit.row(8)
	var t := Kit.text(name_, "Title")
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.add_child(t)
	r.add_child(Kit.button(close, "Line", hide_card))
	return r
func person(pid: String, name_: String, shut: bool) -> void:
	var v := Kit.column(8)
	v.custom_minimum_size.x = 376
	v.add_child(card_top(name_, "Close"))
	var r := Kit.row()
	var act := func(k: String) -> void:
		hide_card()
		game.act(k, pid)
	r.add_child(Kit.button("Wave", "Line", act.bind("wave"), true))
	var visit := Kit.button("Their room", "Line", act.bind("visit"), true)
	visit.disabled = shut
	r.add_child(visit)
	var left: int = game.save.purse.left("give")
	var gift := Kit.button("Give origami" if left else "Given today", "Fill" if left else "Line", act.bind("gift"), true)
	gift.disabled = left == 0
	r.add_child(gift)
	v.add_child(r)
	show_card(v)

class Strings extends Control:
	signal hit(i: int)
	var _last := -1
	var ring := PackedFloat32Array()
	func _init() -> void:
		custom_minimum_size = Vector2(396, 132)
		ring.resize(9)
	func _at(p: Vector2) -> int: return clampi(int(p.x / size.x * 9), 0, 8) if Rect2(Vector2(), size).has_point(p) else -1
	func pluck(i: int) -> void:
		ring[i] = 1.
		hit.emit(i)
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT: _last = -1
		if (e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT) or (e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT):
			var i := _at(e.position)
			if i >= 0 and i != _last: pluck(i)
			_last = i
	func _process(dt: float) -> void:
		for i in 9: ring[i] = maxf(0, ring[i] - dt * 2.2)
		queue_redraw()
	func _draw() -> void:
		var w := size.x / 9.
		for i in 9:
			draw_style_box(Kit.flat(Kit.c.soft, 12), Rect2(i * w + 1.5, 0, w - 3, size.y))
			var bend := sin(ring[i] * 40.) * ring[i] * 5.
			draw_polyline(PackedVector2Array([Vector2((i + .5) * w, 10), Vector2((i + .5) * w + bend, size.y * .42), Vector2((i + .5) * w, size.y - 32)]), Kit.c.on, 3, true)
			draw_string(Kit.strong, Vector2(i * w, size.y - 10), str(i + 1), HORIZONTAL_ALIGNMENT_CENTER, w, 14, Kit.c.text)

func play_koto(hit: Callable) -> void:
	var v := Kit.column(8)
	v.add_child(card_top("Koto", "Done"))
	var s := Strings.new()
	s.hit.connect(hit)
	v.add_child(s)
	show_card(v)
	koto = [s]

func box(inside: Control, after := Callable()) -> void:
	close_box()
	_clear(dialog)
	inside.custom_minimum_size.x = maxf(376, inside.get_combined_minimum_size().x)
	var m := MarginContainer.new()
	for s in ["left", "right", "top", "bottom"]: m.add_theme_constant_override("margin_" + s, 10)
	m.add_child(inside)
	dialog.add_child(m)
	dim.show()
	dialog.show()
	_after = after
	_fit(dialog)
func boxed() -> bool: return dialog.visible
func close_box() -> void:
	if not dialog.visible: return
	dialog.hide()
	dim.hide()
	sheet = null
	var f := _after
	_after = Callable()
	if f.is_valid(): f.call()
func tale(name_: String, words: String, prize: String, after := Callable()) -> void:
	var v := Kit.column(16)
	v.add_child(Kit.text(name_, "Big", true))
	v.add_child(Kit.text(words, "Tale", true))
	if prize != "": v.add_child(_prize(prize))
	var b := Kit.button("Close", "Fill", close_box, true)
	v.add_child(b)
	box(v, after)
	b.grab_focus.call_deferred()
## The torii on the Landing. In the browser it leads to the other worlds of Omnia.
func gate() -> void:
	var v := Kit.column(16)
	v.add_child(Kit.text("The gate", "Big"))
	v.add_child(Kit.text("Behind it are the other worlds of Omnia. They open in your browser.", "Tale", true))
	var r := Kit.row()
	r.add_child(Kit.button("Stay here", "Line", close_box, true))
	r.add_child(Kit.button("Open Omnia", "Fill", func() -> void:
		OS.shell_open("https://callumhyoung.github.io/omnia/")
		close_box(), true))
	v.add_child(r)
	box(v)
func _prize(s: String) -> HBoxContainer:
	var r := Kit.row(10)
	r.add_child(Kit.icon("crane", 42, "on"))
	var l := Kit.text(s, "Count")
	r.add_child(l)
	return r
func wishes(notes: Array) -> void:
	var v := Kit.column(12)
	v.add_child(Kit.text("Wishes", "Big"))
	var s := ScrollContainer.new()
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	s.custom_minimum_size.y = minf(320, 20 + notes.size() * 66)
	var l := Kit.column(5)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if notes.is_empty(): l.add_child(Kit.text("No wishes here yet.", "Small"))
	for i in range(notes.size() - 1, -1, -1):
		var c := Kit.box("Soft")
		var q := Kit.column(1)
		q.add_child(Kit.text(notes[i][0], "Head"))
		q.add_child(Kit.text(notes[i][1], "", true))
		c.add_child(q)
		l.add_child(c)
	s.add_child(l)
	v.add_child(s)
	v.add_child(Kit.text("Tie your own", "Head"))
	var e := LineEdit.new()
	e.placeholder_text = "I wish"
	e.max_length = 80
	e.custom_minimum_size.y = 44
	v.add_child(e)
	var tie := func() -> void:
		if game.tie(e.text): close_box()
		else: e.grab_focus()
	e.text_submitted.connect(func(_t: String) -> void: tie.call())
	var r := Kit.row()
	r.add_child(Kit.button("Close", "Line", close_box, true))
	r.add_child(Kit.button("Tie it on", "Fill", tie, true))
	v.add_child(r)
	box(v)
	e.grab_focus()
func fold(model: Dictionary, prize: bool, colour: Color, after: Callable) -> void:
	var v := Kit.column(12)
	var h := Kit.text("Today’s sheet" if prize else "Folding for fun", "Big", true)
	v.add_child(h)
	sheet = FoldSheet.new(model, colour)
	sheet.calm = game.calm
	v.add_child(sheet)
	var note := Kit.text("Drag the corner to the ring.", "Small", true)
	v.add_child(note)
	var b := Kit.button("Put it down", "Line", close_box, true)
	v.add_child(b)
	sheet.folded.connect(func() -> void: game.sound.play("paper"))
	sheet.finished.connect(func() -> void:
		h.text = "A %s!" % (model.name as String).to_lower()
		if game.paid_fold():
			note.queue_free()
			var p := _prize("1 origami")
			v.add_child(p)
			v.move_child(p, 2)
		else: note.text = "Lovely. Your next paid sheet comes tomorrow."
		b.text = "Done"
		b.theme_type_variation = "Fill")
	box(v, after)
	sheet.grab_focus.call_deferred()

# ---------- words and bits over people's heads
func toast(s: String, secs := 3.6) -> void:
	_clear(toast_box)
	var l := Kit.text(s)
	var w := Kit.plain.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	if w > 400:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = minf(400, w * .62 + 20)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_box.add_child(l)
	_fit(toast_box)
	_toast_left = secs
func log_line(who: String, s: String) -> void:
	var p := Kit.box("LogLine")
	p.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var r := Kit.row(5)
	var n := Kit.text(who, "LogText")
	n.add_theme_font_override("font", Kit.strong)
	n.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	r.add_child(n)
	var l := Kit.text(s, "LogText")
	if Kit.plain.get_string_size(who + s, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x > 340:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = maxf(120, 340 - Kit.strong.get_string_size(who, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x)
	r.add_child(l)
	p.add_child(r)
	log_box.add_child(p)
	while log_box.get_child_count() > 5:
		var old := log_box.get_child(0)
		log_box.remove_child(old)
		old.queue_free()
	var t := p.create_tween()
	t.tween_interval(14)
	t.tween_property(p, "modulate:a", 0., .8)
	t.tween_callback(p.queue_free)
func bubble(a: World.Actor, s: String) -> void:
	if is_instance_valid(a.bubble): a.bubble.queue_free()
	var p := Say.new()
	p.theme_type_variation = "Say"
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := Kit.text(s, "SayText")
	if Kit.plain.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x > 204:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 204
	p.add_child(l)
	over.add_child(p)
	p.scale = Vector2.ONE * .7
	p.create_tween().tween_property(p, "scale", Vector2.ONE, .22).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	a.bubble = p
	a.bubble_left = 3. + s.length() * .06
func bit(at: Vector3, s: String, colour: Variant = null, life := 1.7, sway := .12, rise := .55, n := 1) -> void:
	if _bits.size() > 40: return
	var c: Control
	if s == "":
		c = Kit.box("Toast")
		var r := Kit.row(4)
		r.add_child(Kit.text("+%d" % n, "Bit"))
		r.add_child(Kit.icon("crane", 28, "on"))
		c.add_child(r)
	else:
		c = Kit.text(s, "Bit")
		c.add_theme_font_override("font", Kit.plain)
		if colour != null: c.add_theme_color_override("font_color", colour)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.add_child(c)
	_bits.append({"c": c, "p": at, "t": 0., "life": life, "sway": sway, "rise": rise, "k": randf() * 6.})

## Petals coming down, or a paper firework going up.
func petals(at: Vector3, colour: Color, n := 16, wide := .8) -> void:
	for i in n:
		var d := Vector2.from_angle(i * 2.4)
		var r := wide * sqrt((i + .5) / n)
		_paper(at + Vector3(d.x * r, (i % 5) * .12, d.y * r), Vector3(d.x * .12, 0, d.y * .12), colour if i % 3 else Color("fff3dc"), {"life": 2.6 + (i % 4) * .3, "fall": .85, "t": -(i % 7) * .07, "sway": .22})
func burst(at: Vector3, colours: Array, n := 34) -> void:
	for i in n:
		var h := 1. - (i + .5) / n * 2.
		var d := Vector2.from_angle(i * 2.4) * sqrt(1. - h * h)
		var v := 1.9 + (i % 3) * .45
		_paper(at, Vector3(d.x * v, h * v + .5, d.y * v), colours[i % colours.size()], {"life": 1.5 + (i % 5) * .12, "fall": 1.1, "drag": 2.1, "sway": .1, "big": 1.25, "t": 0.})
func _paper(at: Vector3, v: Vector3, colour: Color, o: Dictionary) -> void:
	if _bits.size() > 150: return
	var c := ColorRect.new()
	c.color = colour
	c.size = Vector2(9, 9)
	c.pivot_offset = c.size / 2.
	c.modulate.a = 0
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	over.add_child(c)
	_bits.append({"c": c, "p": at, "v": v, "k": randf() * 6., "spin": (randf() - .5) * 9.}.merged(o))
## Words that hang over a thing, not a person.
func caption(t: World.Thing, s: String) -> void:
	if _caps.has(t.id): _caps[t.id].c.queue_free()
	var p := Say.new()
	p.theme_type_variation = "Say"
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var l := Kit.text(s, "SayText", true)
	l.add_theme_font_override("font", Kit.serif)
	l.add_theme_font_size_override("font_size", 17)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.custom_minimum_size.x = minf(250, Kit.serif.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 17).x + 4)
	p.add_child(l)
	over.add_child(p)
	_caps[t.id] = {"c": p, "left": 3.5 + s.length() * .06}
func flash() -> void:
	white.modulate.a = .95
	create_tween().tween_property(white, "modulate:a", 0., .7).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)

## Scraps of paper jump out from under a thing as it lands.
func puff(t: World.Thing) -> void:
	if game.calm: return
	var size: Vector2 = game.world.foot(t)
	for i in 12:
		var d := Vector2.from_angle(i / 12. * TAU + randf() * .4)
		var c := ColorRect.new()
		c.color = [People.dye(t.dye) if t.dye != "" else Color("fff3dc"), Color("fff3dc"), Color("f9665a"), Color("ffd36b")][i % 4]
		c.size = Vector2(9, 9)
		c.pivot_offset = c.size / 2.
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		over.add_child(c)
		_bits.append({"c": c, "p": Vector3(t.tx + d.x * size.x, .06, t.tz + d.y * size.y), "d": d, "up": .9 + randf() * .8, "t": 0., "life": .75, "k": randf() * 6., "spin": (randf() - .5) * 14.})

func _tag(key: String, type: String, a: String, b := "") -> Control:
	var t: Dictionary = _tags.get(key, {})
	if t.is_empty() or t.a != a or t.b != b:
		if not t.is_empty(): t.c.queue_free()
		var p := Kit.box(type)
		p.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var v := Kit.column(-2)
		var l := Kit.text(a, "SignText" if type == "Sign" else "Name")
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		if type == "Sign" and Kit.strong.get_string_size(a, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x > 90:
			l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			l.custom_minimum_size.x = 90
		l.add_theme_constant_override("line_spacing", -3)
		v.add_child(l)
		if b != "":
			var n := Kit.text(b, "SignNote")
			n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			v.add_child(n)
		p.add_child(v)
		over.add_child(p)
		over.move_child(p, 0)
		t = {"c": p, "a": a, "b": b}
		_tags[key] = t
	t.live = true
	return t.c

func frame(dt: float) -> void:
	_toast_left -= dt
	toast_box.modulate.a = move_toward(toast_box.modulate.a, 1. if _toast_left > 0 else 0., dt * 5)
	toast_box.offset_left = (panel.position.x - root.size.x) / 2. if open != "" else 0.
	toast_box.offset_right = toast_box.offset_left
	toast_box.offset_bottom = -96. - (card.size.y + 8. if card.visible else 0.) # above whatever card is open
	toast_box.offset_top = toast_box.offset_bottom
	var w: World = game.world
	var head := title.get_parent() as Control # the close view of a sumo match needs that corner
	head.modulate.a = move_toward(head.modulate.a, 0. if push.is_valid() else 1., dt * 4.)
	head.visible = head.modulate.a > 0
	for t: Dictionary in _tags.values(): t.live = false
	for a in w.people:
		var h := a.head()
		var q := w.to_screen(h + Vector3(0, (0. if a.f.lie > .5 else a.f.hat) + .06, 0))
		var named: bool = a != w.me and a.name != ""
		if named:
			var t := _tag("n%d" % a.f.id, "Halo", a.name)
			t.position = q - Vector2(t.size.x / 2., t.size.y + 2)
		if is_instance_valid(a.bubble):
			a.bubble_left -= dt
			if a.bubble_left < 0:
				a.bubble.queue_free()
				a.bubble = null
			else:
				var s := a.bubble.size
				a.bubble.pivot_offset = Vector2(s.x / 2., s.y)
				a.bubble.position = Vector2(clampf(q.x - s.x / 2., 6, maxf(6, root.size.x - s.x - 6)), maxf(6, q.y - (30 if named else 10) - s.y))
	for i in w.houses.size():
		var h := w.houses[i]
		if not h: continue
		var at := w.house_at(i)
		var t := _tag("h%d" % i, "Sign", h.info.name, h.info.get("note", ""))
		var p: Vector2 = at[0] + at[1] * .1
		t.pivot_offset = t.size / 2.
		t.scale = Vector2.ONE * clampf(w.ppu / 62., .66, 1.)
		t.position = w.to_screen(Vector3(p.x, 2.62, p.y)) - t.size / 2.
		t.modulate.a = .72 if h.info.get("empty") else 1.
	for t in w.things:
		if t.info.use != "way": continue
		var many: int = game.crowd("garden")
		var g := _tag("way", "Sign", Bank.game.rooms.garden.name, "%d here" % many if many else "")
		g.pivot_offset = g.size / 2.
		g.scale = Vector2.ONE * clampf(w.ppu / 62., .66, 1.)
		g.position = w.to_screen(Vector3(t.x, 2.62, t.z)) - g.size / 2.
	for id: int in _caps.keys():
		var cap: Dictionary = _caps[id]
		var i := w.things.find_custom(func(t: World.Thing) -> bool: return t.id == id)
		cap.left -= dt
		if cap.left < 0 or i < 0:
			cap.c.queue_free()
			_caps.erase(id)
			continue
		var q := w.to_screen(Vector3(w.things[i].x, w.things[i].d.tall + .12, w.things[i].z))
		cap.c.position = Vector2(clampf(q.x - cap.c.size.x / 2., 6, maxf(6, root.size.x - cap.c.size.x - 6)), maxf(6, q.y - cap.c.size.y - 6))
	for k: String in _tags.keys():
		if _tags[k].live: continue
		_tags[k].c.queue_free()
		_tags.erase(k)
	for i in range(_bits.size() - 1, -1, -1):
		var b: Dictionary = _bits[i]
		b.t += dt
		if b.t > b.life:
			b.c.queue_free()
			_bits.remove_at(i)
			continue
		if b.has("v"):
			if b.t < 0: continue
			var drag: float = b.get("drag", 0.)
			var g: float = (1. - exp(-drag * b.t)) / drag if drag else b.t
			var y: float = b.p.y + b.v.y * g - b.fall * (b.t * b.t * .55 if drag else b.t)
			var z: float = w.ppu / 62. * b.get("big", 1.)
			var s: float = b.sway * minf(1., b.t)
			b.c.position = w.to_screen(Vector3(b.p.x + b.v.x * g + sin(b.t * 2.6 + b.k) * s, maxf(.03, y), b.p.z + b.v.z * g + cos(b.t * 2.1 + b.k) * s)) - b.c.size / 2.
			b.c.rotation = b.k + b.spin * b.t * .4
			b.c.scale = Vector2(1, absf(sin(b.k + b.t * 5.)) * .75 + .25) * z
			b.c.modulate.a = minf(1., (b.life - b.t) * 3.)
			continue
		if b.has("d"):
			var f: float = b.t * (1.3 - b.t * .7)
			b.c.position = w.to_screen(Vector3(b.p.x + b.d.x * f, maxf(.02, b.p.y + b.up * b.t * 1.4 - 2.6 * b.t * b.t), b.p.z + b.d.y * f)) - b.c.size / 2.
			b.c.rotation = b.k + b.spin * b.t
			b.c.scale = Vector2(1, absf(sin(b.k + b.t * 9.)) * .7 + .3) * w.ppu / 62.
			b.c.modulate.a = minf(1, (b.life - b.t) * 4.)
			continue
		var q := w.to_screen(b.p + Vector3(0, b.rise * b.t, 0))
		b.c.pivot_offset = b.c.size / 2.
		b.c.position = q - b.c.size / 2. + Vector2(sin(b.t * 3. + b.k) * b.sway * w.ppu * .8, 0)
		b.c.scale = Vector2.ONE * minf(1., b.t * 7.)
		b.c.modulate.a = minf(1., (b.life - b.t) * 2.2)

func point(at: Vector2, s: String) -> void:
	tip.visible = s != ""
	if s == "": return
	(tip.get_child(0) as Label).text = s
	tip.reset_size()
	tip.position = at - Vector2(tip.size.x / 2., tip.size.y + 16)
