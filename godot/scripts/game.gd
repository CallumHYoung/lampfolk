extends Node
## The game itself: your save, your origami, going places, using things, and telling everyone else about it.
## The twin of web/js/main.js. Both read the same data/game.json and speak the same messages.

const LETTERS := "abcdefghijkmnpqrstuvwxyz23456789"
const VILLAGE := "ws://127.0.0.1:5192/village"
const HEART := Color("#f9665a")
const BLOSSOM := Color("#ff8aa2")
const WATER := Color("#7cc3e6")
const NOTES := [Color("#c8431f"), Color("#f3a338"), Color("#2e968f"), Color("#a34f74")]
const WALK := [[KEY_W, 0, -1], [KEY_S, 0, 1], [KEY_A, -1, 0], [KEY_D, 1, 0], [KEY_UP, 0, -1], [KEY_DOWN, 0, 1], [KEY_LEFT, -1, 0], [KEY_RIGHT, 1, 0]]

var args := {}
var world := World.new()
var view := View.new()
var net := Net.new()
var sound := Sound.new()
var ui: UI
var save := {}
var path := ""
var HOME := ""
var village := ""
var calm := false
var today := ""
var room_id := ""
var busy := false
var tm := 1.
var past := []

var _cache := {}
var _actors := {}
var _waiting := {}
var _once := 0
var _notes := 0
var _folding := 0
var _asked := 0
var _write_in := -1.
var _share_in := -1.
var _sent := ""
var _second := 0.
var _down := {}
var _hover_in := 0.
var _slow := 1. / 60.
var _count := 0

func _ready() -> void:
	for s in OS.get_cmdline_user_args():
		var q := s.trim_prefix("--").split("=", true, 1)
		args[q[0]] = q[1] if q.size() > 1 else "1"
	Bank.open()
	Kit.fonts()
	calm = DisplayServer.accessibility_should_reduce_animation() == 1
	_load()
	net.pid = save.pid
	net.state = {"p": save.pid}
	net.name_ = save.name
	net.color = _color()
	world.calm = calm
	ui = UI.new(self)
	for c: Node in [world, view, sound, net, ui]: add_child(c)
	sound.turn(save.sound)
	ui.mute.icon = load("res://art/%s.svg" % ("sound" if save.sound else "quiet"))
	get_window().min_size = Vector2i(900, 620)
	get_viewport().scaling_3d_scale = 1.5
	get_tree().auto_accept_quit = false
	world.sat.connect(_sat)
	world.act_ended.connect(_tell)
	world.stepped.connect(func(a: World.Actor) -> void: if a == world.me or randf() < .5: sound.play("step", .5 if a == world.me else .2, .9 + randf() * .25))
	world.door.connect(_door)
	net.joined.connect(_joined)
	net.changed.connect(_changed)
	net.left.connect(func(p: Net.Peer) -> void:
		_part(p.pid)
		_refresh())
	net.heard.connect(_heard)
	net.status.connect(func() -> void:
		_tell()
		_refresh())
	today = Rules.today()
	save.purse.roll(today)
	world.me = world.add(save.look, Vector2(1, 1))
	_purse()
	_place(HOME, _place_data(HOME), "gate")
	tm = _time_now()
	ui.set_night(tm > 1.55)
	_tell()
	_keep()
	if save.auto:
		ui.show_panel("look")
		ui.toast("This is you. Change anything you like, then press Done.", 6)
	if not args.has("solo"): net.join(village)
	if args.has("drive") and OS.is_debug_build():
		var d: Node = (load(args.drive) as GDScript).new()
		d.set("game", self)
		add_child(d)

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST:
		if not save.is_empty(): _write()
		net.leave()
		get_tree().quit()

# ---------- your save, kept on this computer
func _load() -> void:
	path = "user://save%s.json" % args.get("save", "")
	var got: Variant = JSON.parse_string(FileAccess.get_file_as_string(path)) if FileAccess.file_exists(path) else null
	var raw: Dictionary = got if got is Dictionary else {}
	if got == null and FileAccess.file_exists(path): DirAccess.copy_absolute(path, path + ".broken") # never write over a save we could not read
	var pid := ""
	for i in 14: pid += LETTERS[randi() % 32]
	var known := func(k: String, type: int, other: Variant) -> Variant: return raw[k] if typeof(raw.get(k)) == type else other
	var look := Rules.unpack_look(raw.get("look"))
	var fresh := look.is_empty()
	if fresh: look = People.random_look(int(args.seed) if args.has("seed") else randi() % 1000000000)
	save = {"pid": raw.pid if Rules.matches(raw.get("pid"), "^[a-z0-9]{8,24}$") else pid, "look": look, "chest": [], "papers": known.call("papers", TYPE_ARRAY, ["rice"]), "friends": known.call("friends", TYPE_DICTIONARY, {}), "sound": known.call("sound", TYPE_BOOL, true), "tips": int(known.call("tips", TYPE_FLOAT, 0)), "auto": fresh}
	for c: Variant in known.call("chest", TYPE_ARRAY, []):
		if c is Array and c.size() > 4 and Bank.game.things.has(c[0]): save.chest.append([c[0], c[1], int(c[2]), int(c[3]), c[4]])
	save.name = Rules.words(raw.get("name"), 20)
	if save.name == "": save.name = look.get("name", "Lantern")
	save.purse = Rules.Purse.new(Bank.game.origami, known.call("purse", TYPE_DICTIONARY, {}))
	HOME = "home:" + save.pid
	var home: Dictionary = known.call("home", TYPE_DICTIONARY, {})
	save.home = Rules.clean_room(home.merged({"id": HOME}, true))
	if home.is_empty():
		save.home.name = "%s’s room" % save.name
		save.home.things = Bank.game.starter.things.map(func(t: Array) -> Array: return t.slice(0, 4) + ["", 0, 0, 0, ""])
	for f: String in save.friends.keys():
		var r := Rules.clean_room(save.friends[f].get("room")) if save.friends[f] is Dictionary else {}
		if r.is_empty(): save.friends.erase(f)
		else: _cache["home:" + f] = r
	village = known.call("village", TYPE_STRING, "")
	if args.has("village"): village = args.village
	elif village == "": village = Bank.game.get("village", VILLAGE)
func _keep() -> void: if _write_in < 0: _write_in = .3
func _write() -> void:
	_write_in = -1.
	var out := save.duplicate()
	out.purse = save.purse.save()
	out.look = Rules.pack_look(save.look)
	out.erase("auto")
	if village != Bank.game.get("village", VILLAGE): out.village = village
	var f := FileAccess.open(path + ".new", FileAccess.WRITE) # all of it, or none of it
	if not f: return
	f.store_string(JSON.stringify(out))
	f.close()
	DirAccess.rename_absolute(path + ".new", path)

func later(secs: float, f: Callable) -> void: get_tree().create_timer(secs).timeout.connect(f)
func mine() -> bool: return room_id == HOME
func _color() -> String: return Bank.data.dyes[save.look.cHead]
func wish() -> Dictionary: return Bank.game.wishes[Rules.pick("wish", today, Bank.game.wishes.size())]

# ---------- telling everyone how you are
func _tell() -> void:
	var a := world.me
	if not a or busy: return
	net.set_state({"r": room_id, "x": snappedf(a.x, .01), "z": snappedf(a.z, .01), "y": snappedf(a.yaw, .01), "s": "%d:%d" % [world.things.find(a.on.t), a.on.i] if not a.on.is_empty() else "", "a": a.act, "k": _once, "m": a.last, "l": Rules.pack_look(save.look), "o": {"n": save.home.name, "c": _color(), "s": save.home.shut}})
func _shout(t: String, data := {}) -> void: net.send({"t": t, "r": room_id}.merged(data))
func _share() -> void: _share_in = .35
func _home_now() -> Dictionary: return save.home.merged({"id": HOME, "who": save.name, "color": _color()}, true)
func _store_home() -> void:
	save.home.things = world.save()
	_keep()
	_share()
func _hello() -> void:
	net.set_name_of(save.name, _color())
	_tell()

# ---------- earning
func _did(id: String) -> void: if wish().id == id and save.purse.earn("wish"): _earned("Wish done.")
func _earned(why := "") -> void:
	ui.bit(world.me.head() + Vector3(0, .3, 0), "", null, 2.2)
	sound.play("coin")
	if why != "": ui.toast(why + " You got 1 origami.")
	_keep()
	_purse()
func _purse() -> void:
	ui.count.text = str(save.purse.n)
	if ui.open == "today": ui.paint()
func _morning() -> void:
	today = Rules.today()
	if not save.purse.roll(today): return
	_keep()
	_purse()
	_letterbox()
func _letterbox() -> void: world.letter = {"p": Vector2(world.n / 2. + .98, .52)} if mine() and save.purse.left("letter") else {}

# ---------- places
func _place_data(id: String) -> Dictionary:
	if id == HOME: return _home_now().merged({"mine": true, "guest": Rules.hash_of(save.pid + today + "guest")})
	if Bank.game.rooms.has(id): return (Bank.game.rooms[id] as Dictionary).merged({"id": id})
	return _cache.get(id, {})
func _peers_in(id: String) -> Array: return net.people.values().filter(func(p: Net.Peer) -> bool: return p.state.r == id)
func _here(id: String) -> int: return _peers_in(id).size()
## Friends you have visited who are not online now, the newest first.
func _away() -> Array:
	var all: Array = save.friends.keys().filter(func(k: String) -> bool: return not net.people.has(k))
	all.sort_custom(func(a: String, b: String) -> bool: return save.friends[a].seen > save.friends[b].seen)
	return all
func _doors() -> Array:
	var h := [{"id": HOME, "name": save.home.name, "note": "Yours", "color": _color(), "on": true}]
	for k: String in ["tea", "hall", "moon"]:
		var c := _here(k)
		h.append({"id": k, "name": Bank.game.rooms[k].name, "note": "%d here" % c if c else "", "color": Bank.game.rooms[k].color, "on": true})
	for p: Net.Peer in net.people.values(): if p.state.o.known and not p.state.o.s: h.append({"id": "home:" + p.pid, "name": p.state.o.n if p.state.o.n != "" else p.name, "note": "Home", "color": p.state.o.c, "on": true})
	for k: String in _away(): h.append({"id": "home:" + k, "name": save.friends[k].room.name, "note": "Away", "color": Rules.hex(save.friends[k].color), "on": false})
	while h.size() < 8: h.append({"empty": true, "name": "Waiting for a friend", "note": "", "color": "#b9ad93", "on": false})
	return [0, 4, 1, 5, 2, 6, 3, 7].map(func(i: int) -> Dictionary: return h[i])

func enter(id: String, from := room_id) -> void:
	if busy: return
	var r := _place_data(id)
	var p: Net.Peer = net.people.get(id.trim_prefix("home:"))
	if p and p.state.o.s: return ui.toast("%s is not having visitors today." % p.name)
	busy = true
	ui.show_panel("")
	ui.hide_card()
	ui.wheel(false)
	world.stop()
	sound.play("door")
	var began := Time.get_ticks_msec()
	ui.doors.to(1, .01 if calm else .34)
	if p: # ask for the room as it is right now
		_waiting[id] = true
		net.send({"t": "ask"}, p.pid)
		while _waiting.has(id) and Time.get_ticks_msec() - began < 2500: await get_tree().process_frame
		_waiting.erase(id)
		r = _cache.get(id, r)
	while Time.get_ticks_msec() - began < 380: await get_tree().process_frame
	if r.is_empty():
		busy = false
		world.me.path = [Vector2(world.me.x, world.me.z).clamp(Vector2.ONE * .5, Vector2.ONE * (world.n - .5))]
		ui.doors.to(0, .34)
		return ui.toast("Nobody answered the door. Try again in a moment.")
	if id.begins_with("home:") and id != HOME: _remember(id, r)
	_place(id, r, from)
	busy = false
	for i in 3: await get_tree().process_frame # let the new place be drawn once behind the doors
	ui.doors.to(0, .01 if calm else .34)
	_tell()

func _place(id: String, r: Dictionary, from: String) -> void:
	_actors.clear()
	sound.hush()
	room_id = id
	past.clear()
	r = r.duplicate()
	if r.get("doors"): r.houses = _doors()
	elif r.get("exit"): r.houses = [{"id": "lobby", "name": "The Landing", "color": Bank.game.rooms.lobby.color, "on": true}]
	world.enter(r, from)
	if is_instance_valid(world.me.bubble): world.me.bubble.queue_free()
	_letterbox()
	world.zoom = 1.
	world.settled = false
	world.frame(ui.free_area())
	ui.title.text = r.name
	for n: Dictionary in r.get("folk", []):
		var look := People.random_look(int(n.seed))
		look.held = 0
		var on := {}
		if n.has("seat"): for t in world.things: if t.kind == n.seat[0]: on = {"t": t, "i": int(n.seat[1])}
		var at: Array = n.get("at", [1, 1, 0])
		var a := world.add(look, Vector2(at[0], at[1]), at[2], on, .3)
		a.npc = {"name": n.name, "lines": n.lines}
		a.name = n.name
	if r.has("guest"):
		var seats := []
		for t in world.things: if not t.info.use in ["nap", "bathe"]: for i in t.info.get("seats", []).size(): seats.append({"t": t, "i": i})
		if not seats.is_empty():
			var look := People.random_look(r.guest % 1000000000)
			var a := world.add(look, Vector2(), 0, seats[r.guest % seats.size()], .5)
			a.npc = {"name": look.name, "lines": Bank.game.guest}
			a.name = look.name
	for p: Net.Peer in _peers_in(id): _meet(p, true)
	world.make_way()
	_asked = Time.get_ticks_msec()
	tm = _time_now()
	_refresh()
	if id != HOME and save.tips < 2:
		save.tips = 2
		_keep()
func _remember(id: String, r: Dictionary) -> void:
	save.friends[id.trim_prefix("home:")] = {"name": r.who, "color": r.color, "room": r, "seen": Time.get_unix_time_from_system()}
	var all: Array = save.friends.keys()
	all.sort_custom(func(a: String, b: String) -> bool: return save.friends[a].seen > save.friends[b].seen)
	for k: String in all.slice(12): save.friends.erase(k)
	_keep()
func _time_now() -> float:
	if args.has("t"): return float(args.t)
	var l: String = world.room.get("light", "real")
	if l != "real": return Rules.LIGHTS[l]
	var d := Time.get_time_dict_from_system()
	return Rules.light_at(d.hour + d.minute / 60.)
func _refresh() -> void:
	var n := _actors.size()
	var all := net.people.size()
	ui.line.text = "%d of you here" % (n + 1) if n else "Just you. %d online" % all if all else "Just you here"
	if world.room.get("doors"): world.set_houses(_doors())
	if ui.open == "rooms" and not ui.typing(): ui.paint()
func _door(i: int) -> void:
	if not world.room.get("doors"): return goto("lobby")
	var h := world.houses[i]
	if h and not h.info.get("empty"): goto(h.info.id)
	else: world.go(Vector2.ONE * world.n / 2.)

# ---------- other people
func _look_of(p: Net.Peer) -> Dictionary:
	var l := Rules.unpack_look(p.state.l)
	return l if not l.is_empty() else People.random_look(Rules.hash_of(p.pid) % 1000000)
func _spot(p: Net.Peer) -> Vector2: return Vector2(p.state.x, p.state.z).clamp(Vector2.ONE * -1., Vector2.ONE * (world.n + 1.))
func _meet(p: Net.Peer, already := false) -> void:
	var a := world.add(_look_of(p), _spot(p), p.state.y)
	a.pid = p.pid
	a.name = p.name
	a.k = p.state.k
	a.l = p.state.l
	_actors[p.pid] = a
	_seen(p, a)
	if already: return
	sound.play("chat", .5)
	var all: Array = [save.pid] + _actors.keys().filter(func(q: String) -> bool: return q != p.pid)
	all.sort()
	if all[0] != save.pid: return # one of us tells the newcomer which lamps are out and what is playing
	var s: Variant = null
	if not world.song.is_empty(): s = [world.things.find(world.song.t), world.song.n, Time.get_ticks_msec() - int(world.song.at)]
	net.send({"t": "live", "r": room_id, "off": world.things.map(func(t: World.Thing) -> int: return int(t.off)), "song": s}, p.pid)
func _seen(p: Net.Peer, a: World.Actor) -> void:
	var s := p.state
	a.name = p.name
	a.goto = _spot(p)
	a.turn = s.y
	if s.l != a.l:
		a.l = s.l
		a.wear(_look_of(p))
		a.f.vo = 0. if calm else -3.
	var q := (s.s as String).split(":")
	var t: World.Thing = world.things[int(q[0])] if q.size() == 2 and int(q[0]) >= 0 and int(q[0]) < world.things.size() and s.s != "" else null
	var i := int(q[1]) if t else 0
	if t and i >= 0 and i < t.info.get("seats", []).size():
		if a.on.get("t") != t or a.on.i != i: world.hop(a, {"t": t, "i": i})
	elif not a.on.is_empty(): world.hop_off(a, a.goto)
	var act: String = s.a if s.a in ["tea", "read", "dance", "koto", "sit", "drum"] else ""
	if act != a.act: a.do(act)
	if s.k != a.k:
		a.k = s.k
		if s.m in ["wave", "bow", "jump", "heart", "reach"]: _quick(a, s.m)
func _part(pid: String) -> void:
	if not _actors.has(pid): return
	world.drop(_actors[pid])
	_actors.erase(pid)
func _watch(p: Net.Peer) -> void:
	if busy: return
	var a: World.Actor = _actors.get(p.pid)
	if p.state.r == room_id:
		if a: return _seen(p, a)
		_meet(p)
		_refresh()
	elif a:
		_part(p.pid)
		_refresh()
func _joined(p: Net.Peer) -> void:
	_watch(p)
	_refresh()
	if p.state.r != room_id: ui.log_line(p.name, "is online.")
	if save.friends.has(p.pid): net.send({"t": "ask"}, p.pid)
func _changed(p: Net.Peer) -> void:
	_watch(p)
	var k := str(p.state.r, p.state.o)
	if k == p.was: return
	p.was = k
	_refresh()

func _heard(p: Net.Peer, d: Dictionary) -> void:
	var a: World.Actor = _actors.get(p.pid)
	var here: bool = d.r == room_id and a != null
	match d.t:
		"say":
			var t := Rules.words(d.get("text"), 120)
			if not here or t == "": return
			ui.bubble(a, t)
			ui.log_line(p.name, t)
			sound.play("chat", .6)
		"ask": if not save.home.shut: net.send({"t": "room", "room": _home_now()}, p.pid)
		"room": _their_room(p, Rules.clean_room(d.get("room")))
		"use":
			var i := int(Rules.num(d.get("i"), 0, 999, 999))
			var v := int(Rules.num(d.get("v"), 0, 99, 0))
			if d.r == HOME and room_id != HOME: _elsewhere(i, v)
			elif here and i < world.things.size(): _effect(world.things[i], v, a, p)
		"note":
			var t := Rules.words(d.get("text"), 80)
			if t == "": return
			if d.r == HOME:
				save.home.notes = (save.home.notes + [[p.name, t]]).slice(-12)
				_keep()
				_share()
				if mine(): world.room.notes = save.home.notes
				else: ui.log_line(p.name, "left a wish in your room.")
			elif here: world.room.notes = (world.room.get("notes", []) + [[p.name, t]]).slice(-12)
		"live":
			if not here or Time.get_ticks_msec() - _asked > 6000: return
			_asked = -99999
			if d.get("off") is Array:
				for i in mini(d.off.size(), world.things.size()): if world.things[i].info.use == "light": world.things[i].off = Rules.num(d.off[i], 0, 1, 0) > 0
			var s: Variant = d.get("song")
			if s is Array and s.size() == 3:
				var i := int(Rules.num(s[0], 0, 999, 999))
				var n := int(Rules.num(s[1], 0, 99, 99))
				if i < world.things.size() and world.things[i].info.use == "music" and n < Bank.game.songs.size(): _song(world.things[i], n, Rules.num(s[2], 0, 1e9, 0) / 1000.)
		"gift":
			var ok: bool = save.purse.earn("receive")
			net.send({"t": "thanks" if ok else "full"}, p.pid)
			if ok:
				_earned("%s gave you a paper crane." % p.name)
				if a: a.do("bow")
		"thanks": ui.toast("%s kept your crane. Kind of you." % p.name)
		"full":
			save.purse.ungive()
			_keep()
			ui.toast("%s has been given all they can hold today. You still have one to give." % p.name)
		"pose":
			if not here or str(d.get("to")) != save.pid or str(d.get("m")) != "wave": return
			world.me.turn = atan2(a.x - world.me.x, a.z - world.me.z)
			ui.toast("%s waved at you." % p.name)
func _their_room(p: Net.Peer, r: Dictionary) -> void:
	if r.is_empty() or r.id != "home:" + p.pid: return
	var old := _cache.has(r.id)
	_cache[r.id] = r
	if save.friends.has(p.pid): _remember(r.id, r)
	_waiting.erase(r.id)
	if room_id == r.id and not busy:
		if r.size != world.n: enter(r.id, "lobby")
		else:
			world.room.merge(r, true)
			world.relist(r.things)
			ui.title.text = r.name
	if not old: _refresh()
## Somebody touched a thing in your room while you were out.
func _elsewhere(i: int, v: int) -> void:
	if i >= save.home.things.size(): return
	var t: Array = save.home.things[i]
	match Bank.game.things[t[0]].use:
		"light": t[6] = mini(v, 1)
		"water":
			if t[8] == today: return
			t[8] = today
			t[7] = mini(5, int(t[7]) + 1)
		_: return
	_keep()
	_share()

# ---------- using things. First the walk, then the effect, then everyone else is told
func _sat(t: World.Thing, _i: int) -> void:
	sound.play("sit")
	if t.info.use == "nap": _did("nap")
	elif t.info.use == "bathe":
		sound.play("splash")
		_did("bathe")
		for k in 6: later(k * .2, func() -> void: ui.bit(Vector3(t.x + randf() - .5, .9, t.z + randf() - .5), "○", Color(1, 1, 1, .6), 2.4))
	_tell()
func _cannot() -> void: ui.toast("You cannot get to that. Something is in the way.")
func use(t: World.Thing, at: Vector2) -> void:
	var u: String = t.info.use
	var me := world.me
	if t.info.has("seats"):
		var i := world.near(t, at)
		if me.on.get("t") == t:
			if i >= 0 and i != me.on.i and t.info.seats.size() > 1:
				if not world.go_sit(t, i): _cannot()
			elif u == "rock": t.vs += 1.4
			elif u == "bathe": sound.play("splash", .5)
			else: world.hop_off(me)
		elif i < 0: ui.toast("Every seat is taken.")
		elif not world.go_sit(t, i): _cannot()
	elif u == "dance":
		if me.act == "dance":
			me.do("")
			_tell()
		elif not world.go(world.on_floor(at), func() -> void:
			me.do("dance")
			_did("dance")
			_tell()): _cannot()
	elif not world.go_use(t, _used.bind(t)): _cannot()
func _used(t: World.Thing) -> void:
	if not t in world.things: return
	var me := world.me
	var u: String = t.info.use
	match u:
		"read":
			var s: Array = Bank.game.stories[randi() % Bank.game.stories.size()]
			me.do("read")
			sound.play("page")
			ui.tale(s[0], s[1], "", func() -> void:
				me.do("")
				_tell())
			_did("read")
		"fold": _fold()
		"dress": ui.show_panel("look")
		"rooms": ui.show_panel("rooms")
		"travel": ui.gate()
		"wish": ui.wishes(world.room.get("notes", []))
		"koto":
			me.do("koto")
			_notes = 0
			ui.play_koto(func(i: int) -> void:
				if not t in world.things: return
				_effect(t, i, me)
				_shout("use", {"i": world.things.find(t), "v": i})
				me.do("koto")
				_notes += 1
				if _notes == 5: _did("koto")
				_tell())
		_:
			var v := 0
			if u == "light": v = 0 if t.off else 1
			elif u == "music": v = world.song.n + 1 if world.song.get("t") == t else 0
			elif u == "water" and world.room.get("mine") and t.wet == today: return ui.toast("In full flower. It has had its water today." if t.grow >= 5 else "It has had its water today. Come back tomorrow.")
			_quick(me, "drum" if u == "drum" else "reach")
			_once += 1
			me.last = "reach"
			_effect(t, v, me)
			_shout("use", {"i": world.things.find(t), "v": v})
	_tell()
## What everybody in the room sees and hears.
func _effect(t: World.Thing, v: int, a: World.Actor, from: Net.Peer = null) -> void:
	var u: String = t.info.use
	var top := Vector3(t.x, t.y + t.d.tall * t.size * .9, t.z)
	var me := a == world.me
	var loud := 1. if me else .7
	var bits := func(s: String, n: int, colour: Variant = null) -> void:
		for i in n: later(i * .16, func() -> void: ui.bit(top + Vector3(randf() - .5, 0, randf() - .5) * .5, s, colour))
	if not calm and u != "light": t.vo += 1.4
	match u:
		"light":
			t.off = v > 0
			t.lit = 1.
			sound.play("lamp", loud, .8 if v else 1.)
			if world.room.get("mine"): _store_home()
		"tea":
			sound.play("water", .6 * loud, 1.25)
			bits.call("~", 3, Color.WHITE)
			if me:
				a.do("tea")
				_did("tea")
		"water":
			sound.play("water", loud)
			bits.call("•", 4, WATER)
			if world.room.id.begins_with("home:") and t.wet != today:
				t.wet = today
				var was := t.grow
				t.grow = mini(5, t.grow + 1)
				if was < 5 and t.grow == 5:
					bits.call("✿", 6, BLOSSOM)
					if me: ui.toast("It flowered.")
				elif me and t.grow < 5: ui.toast("Watered. %d more %s until it flowers." % [5 - t.grow, "day" if t.grow == 4 else "days"])
				if world.room.get("mine"): _store_home()
			if me: _did("water")
		"feed":
			sound.play("bubble", loud)
			bits.call("○", 4, WATER)
			if me: _did("feed")
		"pet":
			sound.play("purr", loud)
			bits.call("♥", 3, HEART)
			if me: _did("pet")
		"ring":
			sound.play("chime", loud, .9 + randf() * .25)
			t.vs += 7.
			bits.call("♪", 3)
			if me: _did("ring")
		"smell":
			bits.call("✿", 4, BLOSSOM)
			sound.play("page", .4 * loud)
			if me: _did("smell")
		"drum":
			sound.play("drum", loud, .95 + randf() * .1)
			t.vo = 0. if calm else -3.
			bits.call("!", 1)
			if me: _did("drum")
		"koto":
			if v > 8: return
			sound.note(v)
			bits.call("♪", 1, NOTES[v % 4])
		"music":
			if v < Bank.game.songs.size():
				_song(t, v, 0)
				if me:
					ui.toast(Bank.game.songs[v].name)
					_did("music")
			else:
				world.song = {}
				sound.hush()
				sound.play("lamp", .6, .7)
				if me: ui.toast("Record off.")
func _song(t: World.Thing, n: int, at: float) -> void:
	world.song = {"t": t, "n": n, "at": Time.get_ticks_msec() - at * 1000., "tick": 0}
	sound.song(Bank.game.songs[n].file, at)
func _quick(a: World.Actor, m: String) -> void:
	if m == "heart": for i in 3: later(i * .18, func() -> void: if a in world.people: ui.bit(a.head() + Vector3(0, .1, 0), "♥", HEART))
	else: a.do(m)
	if m == "jump": sound.play("tap", .5, .8)
func _fold() -> void:
	var folds: Array = Bank.game.folds
	world.me.do("sit")
	ui.fold(folds[(Rules.pick("fold", today, folds.size()) + _folding) % folds.size()], save.purse.left("fold") > 0, _sheet_colour(), func() -> void:
		world.me.do("")
		_tell())
	_folding += 1
## The colour you wear, unless it is as pale as the back of the paper.
func _sheet_colour() -> Color:
	for k: String in ["cOutfit", "cPrint", "cTrim", "cHead"]:
		var c := People.dye(save.look[k])
		if c.get_luminance() < .8: return c
	return Color("f9665a")
func paid_fold() -> bool:
	if not save.purse.earn("fold"): return false
	_earned()
	return true

# ---------- what the panels can ask for
func goto(id: String) -> void:
	if id == room_id: ui.show_panel("")
	else: enter(id)
func net_line() -> String: return "Nobody else is here yet." if net.online else "Not connected right now. You can still play by yourself."
func set_village(s: String) -> void:
	village = s.strip_edges()
	if village == "": village = Bank.game.get("village", VILLAGE)
	elif not village.contains("://"): village = "ws://" + village
	if not village.trim_prefix("wss://").trim_prefix("ws://").contains("/"): village += "/village"
	net.join(village)
	_keep()
	_refresh()
func set_sound(on: bool) -> void:
	save.sound = on
	sound.turn(on)
	ui.mute.icon = load("res://art/%s.svg" % ("sound" if on else "quiet"))
	_keep()
func say(s: String) -> void:
	s = Rules.words(s, 120)
	if s == "": return
	ui.bubble(world.me, s)
	ui.log_line(save.name, s)
	_shout("say", {"text": s})
	sound.play("chat", .5, 1.15)
	for a in world.people: if not a.npc.is_empty() and a.at().distance_to(world.me.at()) < 2.4: later(.9, func() -> void: if a in world.people: _talk(a))
func move(m: String) -> void:
	var a := world.me
	if m == "dance" or m == "sit":
		if a.on.is_empty() and a.path.is_empty(): a.do("" if a.act == m else m)
	else:
		_quick(a, m)
		_once += 1
		a.last = m
	_tell()
func act(k: String, pid: String) -> void:
	if not net.people.has(pid): return
	var a: World.Actor = _actors.get(pid)
	if k == "wave":
		if a: world.me.turn = atan2(a.x - world.me.x, a.z - world.me.z)
		move("wave")
		_shout("pose", {"m": "wave", "to": pid})
	elif k == "visit": enter("home:" + pid)
	elif save.purse.earn("give"):
		net.send({"t": "gift"}, pid)
		move("bow")
		sound.play("whoosh", .5)
		if a: ui.bit(a.head(), "")
		_keep()
		_purse()
func tie(s: String) -> bool:
	s = Rules.words(s, 80)
	if s == "": return false
	world.room.notes = (world.room.get("notes", []) + [[save.name, s]]).slice(-12)
	if mine():
		save.home.notes = world.room.notes
		_keep()
		_share()
	else: _shout("note", {"text": s})
	_did("wish")
	sound.play("paper")
	return true
# you
func wear(look: Dictionary, pop := true) -> void:
	save.look = look
	world.me.wear(look)
	if pop and not calm: world.me.f.vo = -3.
	_keep()
	_tell()
func shuffle(locks: Array) -> void:
	var l := People.random_look(randi() % 1000000000, save.look, locks)
	wear(l)
	if not calm: world.me.f.fold()
	if save.auto: rename(l.name)
	sound.play("paper")
func rename(s: String) -> void:
	s = Rules.words(s, 20)
	if s == "": return ui.paint()
	var was: String = save.name
	save.name = s
	if save.home.name == "%s’s room" % was: set_home({"name": "%s’s room" % s})
	_hello()
	_keep()
func done_look() -> void:
	save.auto = false
	_hello()
	_share()
	if save.tips > 0: return
	save.tips = 1
	_keep()
	if mine(): later(.5, func() -> void: ui.toast("Click the floor to walk. There is a letter for you by the door.", 7))
# your room
func set_editing(on: bool) -> void:
	world.editing = on
	world.sel = null
	world.drag = {}
	if on and not world.me.on.is_empty(): world.hop_off(world.me)
func _mark() -> void:
	past.append([world.save(), save.chest.duplicate(true)])
	if past.size() > 40: past.pop_front()
func undo() -> void:
	if past.is_empty(): return
	var s: Array = past.pop_back()
	world.relist(s[0])
	save.chest = s[1]
	_store_home()
	sound.play("place", .5)
func _put(kind: String, c := ["", 0, 0, ""]) -> World.Thing:
	if world.things.size() >= int(Bank.game.sizes.limit[str(world.n)]):
		ui.toast("The room is full. Put something away first.")
		return null
	var p := world.spot(kind)
	if p.is_empty():
		ui.toast("There is no floor left for that. Put something away first.")
		return null
	var t := world.make([kind, p[0].x, p[0].y, p[1], c[0], c[1], 0, c[2], c[3]])
	world.fold(t)
	world.sel = t
	sound.play("paper")
	later(.26, func() -> void:
		sound.play("place")
		if t in world.things: ui.puff(t))
	return t
func buy(k: String) -> bool:
	var d: Dictionary = Bank.game.things[k]
	if save.purse.n < d.price: return false
	if _put(k): ui.toast("%s is yours. Drag it where you want it." % d.name)
	else:
		save.chest.append([k, "", 0, 0, ""])
		ui.toast("%s is waiting in your chest." % d.name)
	save.purse.spend(int(d.price))
	past.clear() # undoing a purchase would give the thing away and keep the money
	_store_home()
	_purse()
	return true
func take_out(i: int) -> void:
	if i >= save.chest.size(): return
	var c: Array = save.chest[i]
	_mark()
	if _put(c[0], c.slice(1)):
		save.chest.remove_at(i)
		_store_home()
	else: past.pop_back()
func put_away() -> void:
	var t := world.sel
	if not t: return
	_mark()
	for a in world.people.duplicate():
		if a.on.get("t") != t: continue
		if a.npc.is_empty(): world.hop_off(a)
		else: world.drop(a)
	if world.song.get("t") == t:
		world.song = {}
		sound.hush()
	save.chest.append([t.kind, t.dye, t.pat, t.grow, t.wet])
	world.remove(t)
	world.sel = null
	_store_home()
	sound.play("paper")
func turn() -> void:
	var t := world.sel
	if not t: return
	var q := fmod(t.q + 1, 4)
	var p := world.keep_in(t.d, Vector2(t.tx, t.tz), q)
	if not world.free_at(t.d, p, q, t):
		t.vo = 2.
		return ui.toast("There is no room to turn it here.")
	_mark()
	if q < 1: t.yaw -= TAU
	t.q = q
	t.tx = p.x
	t.tz = p.y
	t.vy = 0. if calm else 2.3
	_store_home()
	sound.play("place", .7)
func change(v: Dictionary) -> void:
	var t := world.sel
	if not t: return
	_mark()
	for k: String in v: t.set(k, v[k])
	if not v.has("off") and not calm: t.vo = -2.
	_store_home()
	sound.play("lamp" if v.has("off") else "tap", .6)
func set_home(v: Dictionary) -> void:
	if v.has("name"):
		v.name = Rules.words(v.name, 32)
		if v.name == "": v.name = save.home.name
	save.home.merge(v, true)
	if mine():
		world.room.merge(v, true)
		ui.title.text = save.home.name
	_keep()
	_share()
	_tell()
func paper(k: String) -> void:
	var p: Dictionary = Bank.game.papers[k]
	if not k in save.papers:
		if not save.purse.spend(int(p.price)): return ui.toast("%s costs %d origami. You have %d." % [p.name, p.price, save.purse.n])
		save.papers.append(k)
		_purse()
	set_home({"paper": k})
	sound.play("paper")
func bigger() -> void:
	if busy or save.home.size > 7 or not save.purse.spend(int(Bank.game.origami.biggerRoom)): return
	save.home.things = world.save().map(func(t: Array) -> Array:
		t[1] += 1.
		t[2] += 0. if t[2] < 1.4 else 1.
		return t)
	save.home.size = 9
	_keep()
	_purse()
	_share()
	await enter(HOME, "lobby")
	ui.toast("More room.")
func places() -> Dictionary:
	var row := func(id: String, n: String, c: String, note: String) -> Dictionary: return {"id": id, "name": n, "color": c, "note": note, "n": _here(id), "here": room_id == id}
	var out := {"open": [row.call(HOME, save.home.name, _color(), "Your room")], "people": [], "known": []}
	for k: String in ["lobby", "tea", "hall", "moon"]: out.open.append(row.call(k, Bank.game.rooms[k].name, Bank.game.rooms[k].color, ""))
	for p: Net.Peer in net.people.values():
		var at: String = p.state.r
		var where: String = "here with you" if at == room_id else "in " + (Bank.game.rooms[at].name if Bank.game.rooms.has(at) else "their room" if at == "home:" + p.pid else "your room" if at == HOME else "a friend’s room")
		var r: Dictionary = row.call("home:" + p.pid, p.name, p.state.o.c, "%s. They are %s" % [p.state.o.n if p.state.o.n != "" else "Their room", where])
		r.shut = p.state.o.s
		out.people.append(r)
	for k: String in _away(): out.known.append(row.call("home:" + k, save.friends[k].room.name, Rules.hex(save.friends[k].color), "%s is away" % Rules.words(save.friends[k].name, 24)))
	return out

# ---------- talking to the people who live here
func _talk(a: World.Actor) -> void:
	var n := a.npc
	if not n.has("heard"):
		n.heard = 1 + randi() % n.lines.size()
		if n.name == "Postie" and save.purse.left("wish"): return _speak(a, "Today’s wish: %s. Try %s." % [(wish().text as String).to_lower(), wish().where])
	_speak(a, n.lines[n.heard % n.lines.size()])
	n.heard += 1
func _speak(a: World.Actor, s: String) -> void:
	ui.bubble(a, s)
	a.hello = 1.4
	if a.on.is_empty(): a.turn = atan2(world.me.x - a.x, world.me.z - a.z)
	sound.play("chat", .5, .85)

# ---------- hands
func tap(at: Vector2) -> void:
	var h := world.hit(at)
	var me := world.me
	ui.wheel(false)
	if world.editing:
		var t: World.Thing = h.get("t")
		world.sel = null if world.sel == t else t
		if t and not calm: t.vo = 2.2
		sound.play("tap", .4)
		return ui.paint()
	if busy or me.through: return
	sound.play("tap", .25)
	if h.has("who"):
		var a: World.Actor = h.who
		if a == me: return move("jump")
		if a.npc.is_empty(): return ui.person(a.pid, a.name, net.people.has(a.pid) and net.people[a.pid].state.o.s)
		if me.on.is_empty(): me.turn = atan2(a.x - me.x, a.z - me.z)
		return _talk(a)
	ui.hide_card()
	if h.has("house"):
		if h.house >= 0 and world.houses[h.house].info.get("empty"): return ui.toast("Nobody lives here yet. When someone comes online, their room opens here.")
		if not world.go_door(h.house): ui.toast("You cannot get to the door. Something is in the way.")
	elif h.has("crane"):
		var c := world.crane
		if c.is_empty() or c.has("fly"): return
		world.go(c.p, func() -> void:
			if world.crane.get("slot") != c.slot or c.has("fly") or not save.purse.catch_crane(c.slot): return
			c.fly = 0.
			sound.play("whoosh")
			me.do("reach")
			_once += 1
			me.last = "reach"
			_tell()
			_earned("Caught it." if save.purse.left("crane") else "Caught it. That was the last one for today."))
	elif h.has("letter"):
		var l := world.letter
		world.go(l.p + Vector2(-.1, .62), func() -> void:
			if world.letter.is_empty() or l.has("go") or not save.purse.earn("letter"): return
			me.turn = PI
			me.do("reach")
			l.go = 0.
			sound.play("page")
			ui.tale("A letter for you", Bank.game.letters[Rules.pick("letter", today, Bank.game.letters.size())], "1 origami", _earned)
			_keep())
	elif h.has("t"): use(h.t, at)
	else:
		var p: Vector2 = (h.floor as Vector2).clamp(Vector2.ONE * .3, Vector2.ONE * (world.n - .3))
		if p.distance_to(h.floor) < 1.4: world.go(p)

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseButton:
		if e.pressed and e.button_index == MOUSE_BUTTON_WHEEL_UP: world.zoom = clampf(world.zoom * 1.12, 1, 3)
		elif e.pressed and e.button_index == MOUSE_BUTTON_WHEEL_DOWN: world.zoom = clampf(world.zoom / 1.12, 1, 3)
		elif e.button_index == MOUSE_BUTTON_LEFT and e.pressed:
			get_viewport().gui_release_focus()
			_down = {"at": e.position, "yaw": world.yaw, "moved": false}
			if world.editing:
				var t: World.Thing = world.hit(e.position).get("t")
				if t: world.drag = {"t": t, "by": Vector2(t.tx, t.tz) - world.on_floor(e.position), "from": Vector2(t.tx, t.tz), "moved": false, "ok": true}
		elif e.button_index == MOUSE_BUTTON_LEFT: _let_go(e.position)
	elif e is InputEventMagnifyGesture: world.zoom = clampf(world.zoom * e.factor, 1, 3)
	elif e is InputEventMouseMotion and not _down.is_empty():
		if _down.at.distance_to(e.position) > 6: _down.moved = true
		if not _down.moved: return
		var g := world.drag
		if not g.is_empty():
			if not g.moved:
				g.moved = true
				_mark()
			var q := world.keep_in(g.t.d, world.on_floor(e.position) + g.by, g.t.q)
			g.ok = world.free_at(g.t.d, q, g.t.q, g.t)
			g.t.tx = q.x
			g.t.tz = q.y
		elif not world.room.get("deck"):
			world.spin = true
			world.yaw = _down.yaw - (e.position.x - _down.at.x) * .0075
	elif e is InputEventKey and e.pressed: _key(e)
func _let_go(at: Vector2) -> void:
	var d := _down
	var g := world.drag
	_down = {}
	world.drag = {}
	if d.is_empty(): return
	if g.get("moved"):
		if not g.ok:
			g.t.tx = g.from.x
			g.t.tz = g.from.y
			past.pop_back()
			ui.toast("That spot is taken.", 1.6)
		elif g.from != Vector2(g.t.tx, g.t.tz):
			_store_home()
			later(.12, func() -> void:
				sound.play("place")
				if g.t in world.things: ui.puff(g.t))
			world.sel = g.t
		else: past.pop_back()
		ui.paint()
	elif world.spin:
		world.quarter = roundi((world.yaw - PI / 4) / (PI / 2))
		world.spin = false
	elif not d.moved: tap(at)
## Arrow keys walk, unless you got to a button with the keyboard.
func _input(e: InputEvent) -> void:
	if not (e is InputEventKey and e.pressed and e.keycode in [KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_SPACE]): return
	var f := get_viewport().gui_get_focus_owner()
	if f and not f is LineEdit and not f is FoldSheet and not ui.boxed() and not f.has_focus(true): f.release_focus()
func _key(e: InputEventKey) -> void:
	if e.ctrl_pressed or e.alt_pressed or e.meta_pressed: return
	if e.keycode == KEY_ESCAPE:
		if ui.boxed(): ui.close_box()
		elif ui.card.visible: ui.hide_card()
		elif world.sel:
			world.sel = null
			ui.paint()
		elif ui.open != "": ui.show_panel("")
	elif ui.boxed() or e.echo: return
	elif e.keycode in [KEY_ENTER, KEY_T]:
		ui.text.grab_focus()
		ui.text.edit()
		get_viewport().set_input_as_handled()
	elif e.physical_keycode in [KEY_Q, KEY_E]:
		if not world.room.get("deck"): world.quarter += -1 if e.physical_keycode == KEY_Q else 1
	elif not ui.koto.is_empty() and e.keycode >= KEY_1 and e.keycode <= KEY_9: ui.koto[0].pluck(e.keycode - KEY_1)
	elif e.keycode == KEY_SPACE and not world.editing and not busy: _nearest_thing()
func _nearest_thing() -> void:
	var a := world.me
	if not a.on.is_empty():
		world.hop_off(a)
		return
	if not world.room.get("deck") and a.at().distance_to(Vector2(world.n / 2., 0)) < 1.1:
		world.go_door()
		return
	var best: World.Thing
	var s := 1.7
	for t in world.things:
		var f := world.foot(t)
		var d := Vector2(maxf(0, absf(a.x - t.tx) - f.x), maxf(0, absf(a.z - t.tz) - f.y)).length() + (.6 if t.d.flat else 0.)
		if d < s:
			s = d
			best = t
	if best: use(best, world.to_screen(Vector3(a.x, .5, a.z)))
func _steer() -> void:
	var a := world.me
	var v := Vector2()
	var f := get_viewport().gui_get_focus_owner()
	if not world.editing and not ui.boxed() and not ui.typing() and not Input.is_key_pressed(KEY_CTRL):
		for i in WALK.size(): if (Input.is_physical_key_pressed(WALK[i][0]) and (i < 4 or f == null)): v += Vector2(WALK[i][1], WALK[i][2])
	if v == Vector2() or busy or not a.arc.is_empty() or a.through:
		a.steer = null
		return
	if not a.on.is_empty():
		world.hop_off(a)
		return
	if a.act != "" and a.act != "tea": a.do("")
	a.path = []
	a.goal = {}
	v = v.normalized()
	var s := sin(world.yaw)
	var c := cos(world.yaw)
	a.steer = Vector2(c * v.x + s * v.y, -s * v.x + c * v.y)
	if not world.room.get("deck") and a.z < .5 and absf(a.x - world.n / 2.) < .5 and a.steer.y < -.5: world.go_door()

## A word by the pointer that says what a click will do.
func _point() -> void:
	var at := get_viewport().get_mouse_position()
	var shape := Input.CURSOR_ARROW
	var s := ""
	var over := get_viewport().gui_get_hovered_control()
	if world.drag.get("moved"): shape = Input.CURSOR_DRAG if world.drag.ok else Input.CURSOR_FORBIDDEN
	elif world.spin: shape = Input.CURSOR_DRAG
	elif over == null and not busy and _down.is_empty() and get_window().has_focus():
		var h := world.hit(at)
		if h.has("t"):
			var t: World.Thing = h.t
			var u: String = t.info.use
			var sits: bool = world.me.on.get("t") == t and t.info.seats.size() < 2 and not u in ["rock", "bathe"]
			s = t.info.name if world.editing else ("Light" if t.off else "Put out") if u == "light" else "Next record" if u == "music" and world.song.get("t") == t else "Get up" if sits else Bank.game.uses[u].verb
		elif world.editing: pass
		elif h.has("who"):
			if h.who != world.me and not h.who.npc.is_empty(): s = "Talk"
			shape = Input.CURSOR_POINTING_HAND
		elif h.has("house"): s = "Go out" if h.house < 0 else "" if world.houses[h.house].info.get("empty") else "Go in"
		elif h.has("crane"): s = "Catch"
		elif h.has("letter"): s = "Open"
		if s != "": shape = Input.CURSOR_POINTING_HAND
	Input.set_default_cursor_shape(shape)
	ui.point(at, s)

# ---------- the loop
func _moment(dt: float) -> void:
	_steer()
	world.step(dt)
	var a := world.me
	var k := "%.1f,%.1f,%.1f,%s,%s" % [a.x, a.z, a.yaw, a.on.get("i"), a.act]
	if k != _sent:
		_sent = k
		_tell()
	_second += dt
	if _second < 1.: return
	_second = 0.
	_morning()
	if room_id == "lobby":
		var spots: Array = Bank.game.rooms.lobby.cranes
		var c := Rules.crane_at(Time.get_unix_time_from_system() * 1000., Bank.game.origami.craneMinutes, spots.size())
		if not world.crane.is_empty() and world.crane.slot != c.slot and not world.crane.has("fly"): world.crane.fly = 0.
		if world.crane.is_empty() and save.purse.left("crane") and not c.slot in save.purse.slots: world.crane = {"p": Vector2(spots[c.place][0], spots[c.place][1]), "slot": c.slot}
	if not world.song.is_empty():
		var t: World.Thing = world.song.t
		ui.bit(Vector3(t.x, t.d.tall * .8, t.z), "♪", NOTES[[0, 2, 3][world.song.tick % 3]], 1.7, .3)
		world.song.tick += 1
	for p in world.people:
		if p.on.is_empty(): continue
		if p.f.lie > .8: ui.bit(Vector3(p.x, 1, p.z), "z", Kit.c.ink, 2.2, .25)
		elif p.on.t.info.use == "bathe": ui.bit(Vector3(p.x + randf() * .6 - .3, .8, p.z), "~", Color.WHITE, 2.)
func _process(dt: float) -> void:
	for q: Array in [["_write_in", _write], ["_share_in", func() -> void: net.send({"t": "room", "room": _home_now()})]]:
		if get(q[0]) < 0: continue
		set(q[0], get(q[0]) - dt)
		if get(q[0]) < 0: q[1].call()
	var d := minf(dt, .1)
	var left := d
	while left > 1e-4:
		_moment(minf(left, .017))
		left -= .017
	world.area = ui.free_area()
	world.follow(d)
	tm = _time_now() if calm else World.ease_to(tm, _time_now(), dt * 1.5)
	var sky := Paint.sky(tm)
	Paint.dress(sky.day, Bank.game.papers.get(world.room.get("paper", "rice"), {}))
	world.draw(sky)
	view.draw(world, sky)
	ui.set_night(tm > 1.55)
	sound.weather(d, clampf((tm - 1.5) / .7, 0, 1), true if world.room.get("deck") else false)
	ui.frame(d)
	Paint.flush()
	_hover_in -= dt
	if _hover_in < 0:
		_hover_in = .08
		_point()
	_slow = lerpf(_slow, dt, .05) # a slow computer draws the room a little softer
	_count += 1
	if _count > 90 and _slow > 1. / 45. and get_viewport().scaling_3d_scale > .8:
		get_viewport().scaling_3d_scale -= .25
		_count = 0
		_slow = 1. / 60.
