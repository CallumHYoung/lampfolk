class_name Driver
extends Node
## Plays the game by itself, for tests and pictures. Extend it, write run(), and start the game with --drive=<file> --out=<folder>.

var game: Node
var fails := 0

func _ready() -> void:
	await wait(.2)
	await call("run")
	print("DONE %s" % ("ok" if fails == 0 else "%d FAILED" % fails))
	game.save.clear() if game.args.has("forget") else game._write()
	game.net.leave()
	await wait(.1)
	get_tree().quit(mini(fails, 1))

func wait(s: float) -> void: await get_tree().create_timer(s).timeout
func until(f: Callable, secs := 8.) -> bool:
	var end := Time.get_ticks_msec() + secs * 1000.
	while Time.get_ticks_msec() < end:
		if f.call(): return true
		await get_tree().process_frame
	return false
func check(what: String, ok: bool) -> void:
	print(("ok    " if ok else "FAIL  ") + what)
	if not ok: fails += 1
func shot(file: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(game.args.out + "/" + file)
func thing(kind: String, nth := 0) -> World.Thing: return game.world.things.filter(func(t: World.Thing) -> bool: return t.kind == kind)[nth]
## Taps the middle of a thing the way a mouse would.
func tap_thing(t: World.Thing) -> void: await click(game.world.to_screen(Vector3(t.x, t.d.tall * .5, t.z)))
func mouse(at: Vector2, down: bool) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = down
	e.button_mask = MOUSE_BUTTON_MASK_LEFT if down else 0
	e.position = at
	e.global_position = at
	Input.parse_input_event(e)
	await get_tree().process_frame
func slide(from: Vector2, to: Vector2, steps := 12) -> void:
	await mouse(from, true)
	for i in range(1, steps + 1):
		var e := InputEventMouseMotion.new()
		e.position = from.lerp(to, float(i) / steps)
		e.global_position = e.position
		e.relative = (to - from) / steps
		e.button_mask = MOUSE_BUTTON_MASK_LEFT
		Input.parse_input_event(e)
		await get_tree().process_frame
	await mouse(to, false)
func click(at: Vector2) -> void:
	var e := InputEventMouseMotion.new()
	e.position = at
	e.global_position = at
	Input.parse_input_event(e)
	await get_tree().process_frame
	await mouse(at, true)
	await mouse(at, false)
	await get_tree().process_frame
## Presses the visible button with these words on it, or this tooltip.
func press(words: String) -> bool:
	for b: Button in game.ui.root.find_children("*", "Button", true, false):
		if not b.is_visible_in_tree() or b.disabled or (b.text != words and b.tooltip_text != words): continue
		var s: Node = b.get_parent()
		while s and not s is ScrollContainer: s = s.get_parent()
		if s: (s as ScrollContainer).ensure_control_visible(b)
		await get_tree().process_frame
		await click(b.get_global_rect().get_center())
		return true
	print("no button '%s'" % words)
	return false
func key(k: Key, down := true) -> void:
	var e := InputEventKey.new()
	e.keycode = k
	e.physical_keycode = k
	e.pressed = down
	Input.parse_input_event(e)
	await get_tree().process_frame
func type(s: String) -> void:
	for c in s:
		var e := InputEventKey.new()
		e.unicode = c.unicode_at(0)
		e.pressed = true
		Input.parse_input_event(e)
	await get_tree().process_frame
