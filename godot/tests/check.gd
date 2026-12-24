extends SceneTree
## Are the Godot rules the same as the browser's? Compares with what `npm run bake` wrote down.
## godot --headless --path godot -s tests/check.gd

var bad := 0
func same(what: String, a: Variant, b: Variant) -> void:
	var ok := _alike(a, b)
	print(("ok    " if ok else "FAIL  ") + what)
	if not ok:
		bad += 1
		print("      here    %s\n      browser %s" % [JSON.stringify(a).left(400), JSON.stringify(b).left(400)])
func _alike(a: Variant, b: Variant) -> bool:
	if (a is float or a is int) and (b is float or b is int): return absf(a - b) < .0005
	if a is Array and b is Array: return a.size() == b.size() and range(a.size()).all(func(i: int) -> bool: return _alike(a[i], b[i]))
	if a is Dictionary and b is Dictionary: return a.size() == b.size() and a.keys().all(func(k: Variant) -> bool: return b.has(k) and _alike(a[k], b[k]))
	return typeof(a) == typeof(b) and a == b

func _init() -> void:
	Bank.open()
	var c: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/checks.json"))
	var dice := People.Dice.new(5)
	same("dice", range(c.rng.size()).map(func(_i: int) -> float: return dice.roll()), c.rng)
	same("hash", c.hash.map(func(q: Array) -> Array: return [q[0], Rules.hash_of(q[0])]), c.hash)
	same("cranes", c.cranes.map(func(q: Array) -> Array: return [q[0], Rules.crane_at(q[0], Bank.game.origami.craneMinutes, Bank.game.rooms.lobby.cranes.size())]), c.cranes)
	same("time of day", c.light.map(func(q: Array) -> Array: return [q[0], Rules.light_at(q[0])]), c.light)
	for l: Dictionary in c.looks:
		var d := People.random_look(int(l.seed))
		same("person %d" % l.seed, [d.name, Rules.pack_look(d)], [l.name, l.pack])
		same("person %d, sent and read back" % l.seed, Rules.pack_look(Rules.unpack_look(l.pack)), l.pack)
	for i in c.folds.size():
		var m: Dictionary = Bank.game.folds[i]
		var sheets := FoldSheet.new(m, Color.WHITE).sheets
		for s: Array in m.steps:
			var r := Rules.fold_sheets(sheets, Vector2(s[0], s[1]), Vector2(s[2], s[3]))
			sheets = r.stay + r.move
		var out := []
		for s: Dictionary in sheets:
			var a := 0.
			for k in s.p.size(): a += (s.p[k] as Vector2).cross(s.p[(k + 1) % s.p.size()])
			out.append([s.p.size(), s.back, absf(a) / 2.])
		same("folding the %s" % m.name.to_lower(), out, c.folds[i])
	same("words", c.words.map(func(q: Array) -> Array: return [q[0], q[1], Rules.words(q[0], int(q[1]))]), c.words)
	same("the flower by each door", c.flowers.map(func(q: Array) -> Array: return [q[0], q[1], Rules.flower_at(q[0], q[1])]), c.flowers)
	same("the garden beds", c.grown.map(func(q: Array) -> Array: return [q[0], Rules.grown(q[0]), Rules.bloom(q[0], [3, "x", 1024 + 16])]), c.grown)
	same("the moon", c.moon.map(func(q: Array) -> Array: return [q[0], Rules.moon_at(q[0]), Rules.moon_name(Rules.moon_at(q[0]))]), c.moon)
	same("telling the time", c.time.map(func(q: Array) -> Array: return [q[0], q[1], Rules.time_words(int(q[0]), int(q[1]))]), c.time)
	same("sumo pushes", c.sumo.map(func(q: Array) -> Array: return [q[0], Rules.sumo_push(q[0])]), c.sumo)
	var book := Rules.sign_book(Rules.sign_book([], "Ada", "#111111", "2026-12-24"), "Bo", "#222222", "2026-12-24")
	var again := Rules.sign_book(book, "Ada", "#333333", "2026-12-24")
	same("the guest book", [book, null if again.is_empty() else again, Rules.sign_book(book, "Ada", "#333333", "2026-12-25")], c.book)
	var posy := Rules.Posy.new({})
	posy.roll("2026-01-01")
	same("one flower a door a day", [posy.take("a", 3), posy.take("a", 3), posy.take("b", 3), posy.take("c", 0), posy.mask], [2, 0, 1, 2, 9])
	for q: Array in c.room: same("somebody else's room", Rules.clean_room(q[0]), q[1])
	var p := Rules.Purse.new(Bank.game.origami, {})
	p.roll("2026-01-01")
	same("you start with 10", p.n, 10)
	same("one letter a day", [p.earn("letter"), p.earn("letter"), p.n], [true, false, 11])
	same("giving costs nothing", [p.earn("give"), p.n], [true, 11])
	same("one crane once", [p.catch_crane(5), p.catch_crane(5), p.catch_crane(6), p.catch_crane(7), p.n], [true, false, true, false, 13])
	same("no spending what you lack", [p.spend(14), p.spend(13), p.n], [false, true, 0])
	print("ALL THE SAME" if bad == 0 else "%d DIFFERENT" % bad)
	quit(mini(bad, 1))
