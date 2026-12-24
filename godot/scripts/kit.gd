class_name Kit
## Colours, fonts and small building blocks for everything drawn on top of the room.

const DAY := {"ink": Color("#0c3033"), "panel": Color("#fff6e4"), "text": Color("#16383a"), "on": Color("#c8431f"), "onink": Color("#fff8ea"), "soft": Color("#16383a14"), "edge": Color("#16383a2e"), "shade": Color("#0c303333"), "halo": Color("#fff6e4cc"), "wood": Color("#7a5238"), "bar": Color("#8a5a3c"), "sheet": Color("#fbf0d8")}
const NIGHT := {"ink": Color("#ffeccb"), "panel": Color("#113a40"), "text": Color("#ffeccb"), "on": Color("#ffd07a"), "onink": Color("#2c1a0c"), "soft": Color("#ffeccb14"), "edge": Color("#ffeccb30"), "shade": Color("#00000088"), "halo": Color("#0c2f35cc"), "wood": Color("#4a352b"), "bar": Color("#5a3a2b"), "sheet": Color("#ffdf9e")}
static var c := DAY
static var theme_day: Theme
static var theme_night: Theme
static var serif: Font
static var plain: Font
static var strong: Font

static func fonts() -> void:
	var face := func(names: Array, weight: int) -> SystemFont:
		var f := SystemFont.new()
		f.font_names = PackedStringArray(names)
		f.font_weight = weight
		f.antialiasing = TextServer.FONT_ANTIALIASING_GRAY
		f.subpixel_positioning = TextServer.SUBPIXEL_POSITIONING_ONE_QUARTER
		f.allow_system_fallback = true
		return f
	serif = _own("res://art/ZenAntiqueSoft.ttf", face.call(["Zen Antique Soft", "Shippori Mincho", "Constantia", "Georgia", "serif"], 400))
	plain = _own("res://art/Figtree.ttf", face.call(["Figtree", "Segoe UI", "SF Pro Text", "Noto Sans", "sans-serif"], 500), 500)
	strong = _own("res://art/Figtree.ttf", face.call(["Figtree", "Segoe UI", "SF Pro Text", "Noto Sans", "sans-serif"], 600), 600)
	theme_day = _theme(DAY)
	theme_night = _theme(NIGHT)

## A font file in art/ wins over whatever the computer has.
static func _own(path: String, other: Font, weight := 0) -> Font:
	if not ResourceLoader.exists(path): return other
	var f := FontVariation.new()
	f.base_font = load(path)
	if weight: f.variation_opentype = {"wght": weight}
	f.fallbacks = [other]
	return f

static func flat(fill: Color, radius := 22, pad := Vector2(15, 0), border := 0., edge := Color.TRANSPARENT) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = fill
	s.set_corner_radius_all(radius)
	s.corner_detail = 12
	s.content_margin_left = pad.x
	s.content_margin_right = pad.x
	s.content_margin_top = pad.y
	s.content_margin_bottom = pad.y
	if border > 0:
		s.set_border_width_all(ceili(border))
		s.border_color = edge
		s.draw_center = fill.a > 0
	return s

static func _theme(k: Dictionary) -> Theme:
	var t := Theme.new()
	t.default_font = plain
	t.default_font_size = 16
	var none := Color(0, 0, 0, 0)
	var button := func(type: String, normal: StyleBox, hover: StyleBox, pressed: StyleBox, ink: Color, ink_on: Color) -> void:
		if type != "Button": t.set_type_variation(type, "Button")
		for q: Array in [["normal", normal], ["hover", hover], ["pressed", pressed], ["hover_pressed", pressed], ["disabled", normal], ["focus", flat(none, 22, Vector2(15, 0), 3, k.on)]]: t.set_stylebox(q[0], type, q[1])
		t.set_font("font", type, strong)
		t.set_font_size("font_size", type, 15)
		for n in ["font_color", "font_hover_color", "font_focus_color", "icon_normal_color", "icon_hover_color", "icon_focus_color"]: t.set_color(n, type, ink)
		for n in ["font_pressed_color", "font_hover_pressed_color", "icon_pressed_color", "icon_hover_pressed_color"]: t.set_color(n, type, ink_on)
		t.set_color("font_disabled_color", type, Color(ink, .4))
		t.set_color("icon_disabled_color", type, Color(ink, .4))
		t.set_constant("icon_max_width", type, 22)
		t.set_constant("h_separation", type, 7)
	button.call("Button", flat(none), flat(k.soft), flat(k.on), k.text, k.onink)
	button.call("Line", flat(none, 22, Vector2(14, 0), 1.5, k.edge), flat(k.soft, 22, Vector2(14, 0), 1.5, k.edge), flat(k.on), k.text, k.onink)
	button.call("Fill", flat(k.on), flat((k.on as Color).lightened(.08)), flat((k.on as Color).darkened(.08)), k.onink, k.onink)
	button.call("Over", flat(none, 18), flat(k.soft, 18), flat(none, 18, Vector2(), 3, k.on), k.text, k.text)
	button.call("Clear", flat(none, 22, Vector2(12, 0)), flat(k.halo, 22, Vector2(12, 0)), flat(k.halo, 22, Vector2(12, 0)), k.ink, k.ink)
	t.set_font("font", "Clear", plain)
	t.set_font_size("font_size", "Clear", 16)
	t.set_stylebox("focus", "Over", flat(none, 18, Vector2(), 3, Color(k.on, .55)))
	var panel := func(type: String, box: StyleBox) -> void:
		if type != "PanelContainer": t.set_type_variation(type, "PanelContainer")
		t.set_stylebox("panel", type, box)
	panel.call("PanelContainer", flat(k.panel, 26, Vector2(12, 12)))
	panel.call("Bar", flat(k.panel, 26, Vector2(4, 4)))
	panel.call("Soft", flat(k.soft, 18, Vector2(12, 8)))
	panel.call("Pic", flat(k.soft, 18, Vector2()))
	panel.call("Halo", flat(k.halo, 10, Vector2(8, 1)))
	panel.call("LogLine", flat(k.halo, 14, Vector2(12, 4)))
	panel.call("Price", flat(k.panel, 12, Vector2(7, 1)))
	panel.call("Toast", flat(k.panel, 20, Vector2(20, 11)))
	panel.call("Tip", flat(k.panel, 12, Vector2(11, 4)))
	panel.call("Sign", flat(Color("#fff3d9"), 8, Vector2(9, 3)))
	panel.call("Say", flat(Color("#fffaf0"), 16, Vector2(13, 7)))
	t.set_color("font_color", "Label", k.text)
	var label := func(type: String, font: Font, size: int, ink: Color) -> void:
		t.set_type_variation(type, "Label")
		t.set_font("font", type, font)
		t.set_font_size("font_size", type, size)
		t.set_color("font_color", type, ink)
	label.call("Room", serif, 42, k.ink)
	label.call("Title", serif, 24, k.text)
	label.call("Big", serif, 28, k.text)
	label.call("Tale", serif, 19, k.text)
	label.call("Head", strong, 14, k.text)
	label.call("Small", plain, 14, k.text)
	label.call("Faint", plain, 14, Color(k.text, .68))
	label.call("Name", strong, 13, k.ink)
	label.call("LogText", plain, 15, k.ink)
	label.call("SignText", strong, 13, Color("#3b2a2a"))
	label.call("SignNote", plain, 12, Color("#3b2a2acc"))
	label.call("SayText", plain, 15, Color("#2a1c1c"))
	label.call("Count", strong, 19, k.text)
	label.call("Bit", serif, 25, k.on)
	t.set_stylebox("normal", "LineEdit", flat(k.soft, 22, Vector2(16, 0)))
	t.set_stylebox("focus", "LineEdit", flat(none, 22, Vector2(16, 0), 3, Color(k.on, .7)))
	t.set_stylebox("read_only", "LineEdit", flat(k.soft, 22, Vector2(16, 0)))
	for n in ["font_color", "caret_color", "font_selected_color"]: t.set_color(n, "LineEdit", k.text)
	t.set_color("font_placeholder_color", "LineEdit", Color(k.text, .6))
	t.set_color("selection_color", "LineEdit", Color(k.on, .35))
	var groove := flat(k.edge, 3, Vector2(0, 3))
	t.set_stylebox("slider", "HSlider", groove)
	t.set_stylebox("grabber_area", "HSlider", flat(k.on, 3, Vector2(0, 3)))
	t.set_stylebox("grabber_area_highlight", "HSlider", flat(k.on, 3, Vector2(0, 3)))
	for n in ["grabber", "grabber_highlight", "grabber_disabled"]: t.set_icon(n, "HSlider", _dot(k.on, 22))
	for n in ["scroll", "scroll_focus"]: t.set_stylebox(n, "VScrollBar", flat(none, 3, Vector2(3, 0)))
	for n in ["grabber", "grabber_highlight", "grabber_pressed"]: t.set_stylebox(n, "VScrollBar", flat(k.edge, 3, Vector2(3, 0)))
	t.set_stylebox("panel", "TooltipPanel", flat(k.panel, 12, Vector2(10, 4)))
	t.set_color("font_color", "TooltipLabel", k.text)
	return t

static func _dot(col: Color, d: int) -> ImageTexture:
	var im := Image.create(d, d, false, Image.FORMAT_RGBA8)
	for y in d: for x in d: im.set_pixel(x, y, Color(col, clampf(d / 2. - Vector2(x + .5 - d / 2., y + .5 - d / 2.).length(), 0, 1)))
	return ImageTexture.create_from_image(im)

# ---------- building blocks
static func text(s: String, type := "", wrap := false) -> Label:
	var l := Label.new()
	l.text = s
	l.theme_type_variation = type
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return l
static func button(s: String, type: String, press: Callable, wide := false) -> Button:
	var b := Button.new()
	b.text = s
	b.theme_type_variation = type
	b.custom_minimum_size = Vector2(44, 44)
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	if wide: b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.pressed.connect(press)
	return b
## A button that shows whether it is the chosen one.
static func choice(s: String, on: bool, press: Callable, type := "Line") -> Button:
	var b := button(s, type, press)
	b.toggle_mode = true
	b.set_pressed_no_signal(on)
	b.custom_minimum_size.y = 38
	return b
static func icon(name: String, size := 22, tone := "") -> TextureRect:
	var t := TextureRect.new()
	t.texture = load("res://art/%s.svg" % name)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	t.custom_minimum_size = Vector2.ONE * size
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if tone != "": t.self_modulate = c[tone]
	return t
static func row(gap := 6) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", gap)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return h
static func column(gap := 6) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", gap)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return v
static func flow(gap := 4) -> HFlowContainer:
	var h := HFlowContainer.new()
	h.add_theme_constant_override("h_separation", gap)
	h.add_theme_constant_override("v_separation", gap)
	return h
static func grid(columns: int, gap := 6) -> GridContainer:
	var g := GridContainer.new()
	g.columns = columns
	g.add_theme_constant_override("h_separation", gap)
	g.add_theme_constant_override("v_separation", gap)
	return g
static func box(type := "") -> PanelContainer:
	var p := PanelContainer.new()
	p.theme_type_variation = type
	return p
## Something with a picture or several lines in it that you can press.
static func card(inside: Control, type: String, press: Callable, on := false) -> PanelContainer:
	var p := box(type)
	inside.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(inside)
	var b := Button.new()
	b.theme_type_variation = "Over"
	b.toggle_mode = on
	b.set_pressed_no_signal(on)
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.pressed.connect(press)
	if type == "Soft": # the button covers the padding too
		var m := MarginContainer.new()
		for s in ["left", "right"]: m.add_theme_constant_override("margin_" + s, -12)
		for s in ["top", "bottom"]: m.add_theme_constant_override("margin_" + s, -8)
		m.mouse_filter = Control.MOUSE_FILTER_IGNORE
		m.add_child(b)
		p.add_child(m)
	else: p.add_child(b)
	p.set_meta("button", b)
	return p

## A dye. No colour means "the way it came".
class Dye extends Button:
	var colour: Variant
	func _init(col: Variant, on: bool, press: Callable, name_: String) -> void:
		colour = col
		custom_minimum_size = Vector2(44, 44)
		flat = true
		toggle_mode = true
		set_pressed_no_signal(on)
		tooltip_text = name_
		mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		for s in ["normal", "hover", "pressed", "hover_pressed", "focus"]: add_theme_stylebox_override(s, StyleBoxEmpty.new())
		pressed.connect(press)
	func _draw() -> void:
		var m := size / 2.
		var r := 15. if button_pressed else 18. if is_hovered() else 17.
		if colour == null:
			var six := ["#ff7a3d", "#ffc94f", "#8fdc7a", "#6fd6b8", "#b9a0dc", "#ff7a3d"]
			for i in 6:
				var p := PackedVector2Array([m])
				for k in 9: p.append(m + Vector2.from_angle((i + k / 8.) / 6. * TAU - PI / 2) * r)
				draw_colored_polygon(p, Color(six[i] as String))
		else: draw_circle(m, r, colour, true, -1, true)
		draw_arc(m, r - .5, 0, TAU, 40, Color(0, 0, 0, .14), 1, true)
		if button_pressed or has_focus(): draw_arc(m, 19.5, 0, TAU, 48, Kit.c.on, 3, true)

## A little paper lantern in somebody's colour, for lists.
class Lantern extends Control:
	var colour: Color
	func _init(col: Color, w := 32) -> void:
		colour = col
		custom_minimum_size = Vector2(w, w * 1.15)
		mouse_filter = MOUSE_FILTER_IGNORE
	func _draw() -> void:
		var r := size.x / 2.
		var m := Vector2(r, size.y / 2.)
		draw_set_transform(m, 0, Vector2(1, 1.08))
		draw_circle(Vector2(), r * .94, colour, true, -1, true)
		for y: float in [-.45, 0., .45]: draw_line(Vector2(-sqrt(1. - y * y) * r * .92, y * r), Vector2(sqrt(1. - y * y) * r * .92, y * r), Color(colour.darkened(.25), .55), 1, true)
		draw_set_transform(Vector2())
		for y: float in [0., size.y - 4.]: draw_rect(Rect2(r * .55, y, r * .9, 4), Color("#7a4c33"))

## A wall paper with its floor.
class Swatch extends Control:
	var wall: Color
	var ground: Color
	func _init(a: Color, b: Color) -> void:
		wall = a
		ground = b
		custom_minimum_size = Vector2(0, 58)
		size_flags_horizontal = SIZE_EXPAND_FILL
		mouse_filter = MOUSE_FILTER_IGNORE
	func _draw() -> void:
		draw_style_box(Kit.flat(wall, 14), Rect2(Vector2(5, 5), size - Vector2(10, 5)))
		draw_rect(Rect2(5, size.y - 18, size.x - 10, 18), ground)
		for i in range(1, 4): draw_line(Vector2(5 + (size.x - 10) * i / 4., 6), Vector2(5 + (size.x - 10) * i / 4., size.y - 18), Color("#7a523844"), 1.5)
