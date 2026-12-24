class_name Rules
## The twin of web/js/rules.js. tests/check.gd compares the two, so change both and run `npm run bake` and the tests.

static func imul(a: int, b: int) -> int: return (a * b) & 0xffffffff

static func hash_of(s: String) -> int:
	var h := 2166136261
	for i in s.length(): h = imul(h ^ (s.unicode_at(i) & 255), 16777619)
	h ^= h >> 15
	h = imul(h, 2246822519)
	return h ^ (h >> 13)

static func today() -> String: return Time.get_date_string_from_system()
static func pick(what: String, day: String, n: int) -> int: return hash_of(what + day) % n

static func crane_at(ms: float, minutes: float, places: int) -> Dictionary:
	var slot := int(ms / (minutes * 60000.))
	return {"slot": slot, "place": hash_of("crane%d" % slot) % places}

const LIGHTS := {"morning": 0., "day": 1., "sunset": 2., "night": 3.}
static func light_at(h: float) -> float:
	var p := [[0., 3.], [5., 3.], [7., 0.], [9., .35], [11., 1.], [15.5, 1.], [18., 2.], [19., 2.1], [21., 3.], [24., 3.]]
	for i in p.size() - 1:
		if h <= p[i + 1][0]:
			if p[i][1] == 3. and p[i + 1][1] == 0.: return 3. if h < 6. else 0.
			return p[i][1] + (p[i + 1][1] - p[i][1]) * (h - p[i][0]) / (p[i + 1][0] - p[i][0])
	return 3.

## Your origami, and what you have already been given today.
class Purse:
	var rules: Dictionary
	var n: int
	var day := ""
	var got := {}
	var slots := []
	func _init(r: Dictionary, saved: Dictionary) -> void:
		rules = r
		n = maxi(0, int(saved.get("n", r.start)))
		day = str(saved.get("day", ""))
		got = (saved.get("got", {}) as Dictionary).duplicate()
		slots = (saved.get("slots", []) as Array).map(func(v: Variant) -> int: return int(v))
	func save() -> Dictionary: return {"n": n, "day": day, "got": got, "slots": slots}
	func roll(d: String) -> bool:
		if d == day: return false
		day = d
		got = {}
		slots = []
		return true
	func left(what: String) -> int: return maxi(0, int(rules.daily.get(what, 0)) - int(got.get(what, 0)))
	func earn(what: String) -> bool:
		if left(what) == 0: return false
		got[what] = int(got.get(what, 0)) + 1
		if what != "give": n += 1
		return true
	func ungive() -> void: got["give"] = maxi(0, int(got.get("give", 0)) - 1)
	func catch_crane(slot: int) -> bool:
		if slot in slots or not earn("crane"): return false
		slots.append(slot)
		return true
	func spend(price: int) -> bool:
		if price > n: return false
		n -= price
		return true

# ---------- flowers. Eight kinds. Every home grows one a day by its door, and visitors may pick it
const KINDS := 8
const ALL := 255
static func flower_at(pid: String, day: String) -> int: return pick("flower" + pid, day, KINDS)
## The two kinds the gardeners grow themselves today.
static func grown(day: String) -> Array:
	var a := pick("bed", day, KINDS)
	return [a, (a + 1 + pick("bed2", day, KINDS - 1)) % KINDS]
## Which beds are open: what the gardeners grew, and whatever anybody here has ever found. One bit for each kind.
static func bloom(day: String, masks: Array) -> int:
	var out := 0
	for k: int in grown(day): out |= 1 << k
	for m: Variant in masks: out |= mask_of(m)
	return out
static func mask_of(v: Variant) -> int: return int(v) & ALL if (v is int or v is float) and is_finite(v) and v == floorf(v) else 0
static func count(mask: int) -> int:
	var c := 0
	for i in KINDS: c += mask >> i & 1
	return c

## The flowers you have found, and whose doors you have been to today.
class Posy:
	var mask := 0
	var day := ""
	var from := []
	func _init(saved: Dictionary) -> void:
		mask = Rules.mask_of(saved.get("mask"))
		day = str(saved.get("day", ""))
		from = (saved.get("from", []) as Array).duplicate() if saved.get("from") is Array else []
	func save() -> Dictionary: return {"mask": mask, "day": day, "from": from}
	func roll(d: String) -> bool:
		if d == day: return false
		day = d
		from = []
		return true
	func picked(pid: String) -> bool: return pid in from
	func has(kind: int) -> bool: return (mask >> kind & 1) == 1
	## 0 when you have been here today, 1 for a flower you know, 2 for one you have never had.
	func take(pid: String, kind: int) -> int:
		if picked(pid): return 0
		from.append(pid)
		var fresh := not has(kind)
		mask |= 1 << kind
		return 2 if fresh else 1

## The guest book: [name, colour, how many visits, the last day], newest first. Empty when they have signed today.
static func sign_book(book: Array, name: String, color: String, day: String) -> Array:
	var i := book.find_custom(func(q: Array) -> bool: return q[0] == name)
	if i >= 0 and book[i][3] == day: return []
	var rest := book.duplicate()
	if i >= 0: rest.remove_at(i)
	return ([[name, color, (int(book[i][2]) if i >= 0 else 0) + 1, day]] + rest).slice(0, 24)

## How far through its month the moon is, 0 to 1.
static func moon_at(ms: float) -> float: return fposmod((ms - 947182440000.) / 2551442877., 1.)
static func moon_name(p: float) -> String: return ["New moon", "Thin new moon", "Half moon, growing", "Nearly full moon", "Full moon", "Moon just past full", "Half moon, shrinking", "Thin old moon"][floori(p * 8. + .5) % 8]

## The time, the way somebody would say it.
static func time_words(h: int, m: int) -> String:
	const N := ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven"]
	const M := ["", "five", "ten", "a quarter", "twenty", "twenty-five", "half"]
	var q := floori((m + 2.5) / 5.)
	if q == 12:
		q = 0
		h = (h + 1) % 24
	var name := func(i: int) -> String: return "midnight" if i == 0 else "noon" if i == 12 else N[i % 12]
	if q == 0: return "%s o’clock" % N[h % 12] if h % 12 else name.call(h)
	return "%s to %s" % [M[12 - q], name.call((h + 1) % 24)] if q > 6 else "%s past %s" % [M[q], N[h % 12]]

## Paper sumo. A ring closes on a line once a beat, and the closer your tap the harder the push. `off` is seconds from the beat.
const SUMO := {"beat": .95, "edge": 12, "wait": 1.6, "long": 45.}
static func sumo_push(off: float) -> int:
	var e := absf(off)
	return 5 if e < .045 else 4 if e < .09 else 3 if e < .15 else 2 if e < .24 else 1

# ---------- anything that arrives from someone else's game goes through here first
static func num(v: Variant, a: float, b: float, d: float) -> float:
	return clampf(v, a, b) if (v is float or v is int) and is_finite(v) else d

static var _junk: RegEx
static var _gaps: RegEx
static func words(v: Variant, n: int) -> String:
	if not v is String: return ""
	if _junk == null:
		_junk = RegEx.create_from_string("[\\p{C}\\p{Zl}\\p{Zp}\\x{FFFD}]")
		_gaps = RegEx.create_from_string("\\s+")
	return _gaps.sub(_junk.sub(v, " ", true), " ", true).strip_edges().left(n)

static func matches(v: Variant, rule: String) -> bool: return v is String and RegEx.create_from_string(rule).search(v) != null
static func hex(v: Variant, other := "#ffd05c") -> String: return v if matches(v, "^#[0-9a-fA-F]{6}$") else other

static func clean_thing(t: Variant, n: float) -> Variant:
	if not (t is Array and t.size() > 0 and t[0] is String and Bank.game.things.has(t[0])): return null
	var g := func(i: int) -> Variant: return t[i] if t.size() > i else null
	var off: Variant = g.call(6)
	return [t[0], num(g.call(1), 0, n, n / 2), num(g.call(2), 0, n, n / 2), num(g.call(3), -64, 64, 0), g.call(4) if g.call(4) is String and Bank.data.dyes.has(g.call(4)) else "", roundi(num(g.call(5), 0, 8, 0)), 1 if off else 0, roundi(num(g.call(7), 0, 5, 0)), g.call(8) if matches(g.call(8), "^\\d{4}-\\d\\d-\\d\\d$") else ""]

static func clean_room(r: Variant) -> Dictionary:
	if not (r is Dictionary and matches(r.get("id"), "^home:[a-z0-9]{8,24}$")): return {}
	var size := 9 if num(r.get("size"), 0, 99, 7) == 9. else 7
	var things := []
	if r.get("things") is Array:
		for t: Variant in (r.things as Array).slice(0, int(Bank.game.sizes.limit[str(size)])):
			var c: Variant = clean_thing(t, size)
			if c != null: things.append(c)
	var notes := []
	if r.get("notes") is Array:
		for q: Variant in (r.notes as Array).slice(-12):
			if q is Array and q.size() > 1 and words(q[1], 80) != "": notes.append([words(q[0], 24), words(q[1], 80)])
	var book := []
	if r.get("book") is Array:
		for q: Variant in (r.book as Array).slice(0, 24):
			if q is Array and q.size() > 0 and words(q[0], 24) != "": book.append([words(q[0], 24), hex(q[1] if q.size() > 1 else null), floori(num(q[2] if q.size() > 2 else null, 1, 9999, 1) + .5), q[3] if q.size() > 3 and matches(q[3], "^\\d{4}-\\d\\d-\\d\\d$") else ""])
	var name := words(r.get("name"), 32)
	var who := words(r.get("who"), 24)
	var out := {"id": r.id, "name": name if name != "" else "A room", "who": who if who != "" else "Someone", "size": size, "paper": r.get("paper") if r.get("paper") is String and Bank.game.papers.has(r.get("paper")) else "rice", "light": r.get("light") if r.get("light") is String and LIGHTS.has(r.get("light")) else "real", "shut": r.get("shut") is bool and r.get("shut"), "color": hex(r.get("color")), "things": things, "notes": notes, "flowers": mask_of(r.get("flowers")), "book": book}
	if (r.get("guest") is float or r.get("guest") is int) and is_finite(r.guest): out["guest"] = int(r.guest) & 0xffffffff
	return out

const LOOK := ["head", "hair", "top", "eyes", "mouth", "cheeks", "outfit", "sleeves", "shoes", "neck", "back", "held", "pat", "pat2", "glow"]
const LOOK_DYES := ["cHead", "cHair", "cOutfit", "cPrint", "cTrim"]
const LOOK_SIZES := ["tall", "wide", "big"]
static func pack_look(d: Dictionary) -> String:
	var dyes: Array = Bank.data.dyes.keys()
	var v := PackedStringArray()
	for k: String in LOOK: v.append(str(int(d[k])))
	for k: String in LOOK_DYES: v.append(str(dyes.find(d[k])))
	for k: String in LOOK_SIZES: v.append(str(floori(d[k] * 1000. + .5)))
	return ".".join(v)

static func unpack_look(s: Variant) -> Dictionary:
	if not (s is String and s.length() < 140): return {}
	var v: PackedStringArray = (s as String).split(".")
	if v.size() != 23: return {}
	for q in v: if not q.is_valid_int(): return {}
	var d := {}
	var dyes: Array = Bank.data.dyes.keys()
	for i in LOOK.size(): d[LOOK[i]] = clampi(int(v[i]), 0, (Bank.data.parts[LOOK[i]][1] as Array).size() - 1)
	for i in LOOK_DYES.size(): d[LOOK_DYES[i]] = dyes[clampi(int(v[15 + i]), 0, dyes.size() - 1)]
	for i in LOOK_SIZES.size(): d[LOOK_SIZES[i]] = clampf(int(v[20 + i]) / 1000., Bank.data.sizes[LOOK_SIZES[i]][1], Bank.data.sizes[LOOK_SIZES[i]][2])
	if Bank.data.parts.head[1][d.head] == "Star": d.hair = 0
	return d

# ---------- folding paper: turn over everything on a's side of the line half way between a and b
static func _side(p: Vector2, u: Vector2, c: float) -> float: return p.dot(u) - c
static func _cut(poly: PackedVector2Array, u: Vector2, c: float, s: float) -> PackedVector2Array:
	var o := PackedVector2Array()
	for i in poly.size():
		var p := poly[i]
		var q := poly[(i + 1) % poly.size()]
		var a := _side(p, u, c) * s
		var b := _side(q, u, c) * s
		if a >= -1e-6: o.append(p)
		if (a > 1e-6 and b < -1e-6) or (a < -1e-6 and b > 1e-6): o.append(p.lerp(q, a / (a - b)))
	return o if o.size() > 2 else PackedVector2Array()

static func fold_sheets(sheets: Array, a: Vector2, b: Vector2) -> Dictionary:
	var u := (b - a).normalized()
	var c := (a + b).dot(u) / 2.
	var stay := []
	var move := []
	for s: Dictionary in sheets:
		var p := _cut(s.p, u, c, 1.)
		var q := _cut(s.p, u, c, -1.)
		if not p.is_empty(): stay.append({"p": p, "back": s.back})
		if not q.is_empty():
			for i in q.size(): q[i] -= u * _side(q[i], u, c) * 2.
			move.push_front({"p": q, "back": not s.back})
	return {"stay": stay, "move": move, "u": u, "c": c}
