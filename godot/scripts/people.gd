class_name People
## Who a lampfolk can be: random looks and the colours that go with them. The twin of the end of web/js/people.js.

## The same dice as the web game, so a seed gives the same person in both.
class Dice:
	var s: int
	func _init(from: int) -> void: s = from & 0xffffffff
	func roll() -> float:
		s = (Rules.imul(s ^ (s >> 15), 2246822519) + 0x9e3779b9) & 0xffffffff
		return s / 4294967296.
	func of(n: int) -> int: return int(roll() * n) % n
	func weighted(w: Array) -> int:
		var total := 0.
		for v: float in w: total += v
		total *= roll()
		for i in w.size():
			total -= w[i]
			if total < 0.: return i
		return 0

const NAME_A := ["Mo", "Ki", "Su", "Ta", "Pip", "Han", "Yu", "Bo", "Lu", "Nem", "Kob", "Mi", "Tof", "Os", "Fen", "Wi", "Tam", "Ru", "Ib", "Pom"]
const NAME_B := ["chi", "ko", "mi", "ri", "na", "bo", "lo", "ra", "shu", "do", "ka", "ben", "zu", "mo", "li", "by", "sen", "to"]

static func count(part: String) -> int: return (Bank.data.parts[part][1] as Array).size()
static func option(part: String, i: int) -> String: return Bank.data.parts[part][1][i]
static func _fill(n: int, first: float) -> Array:
	var a := []
	for i in n: a.append(first if i == 0 else 1.)
	return a

static func random_look(from: int, keep := {}, locks := []) -> Dictionary:
	var r := Dice.new(from * 7919 + 13)
	for i in 6: r.roll()
	var sets: Array = Bank.data.sets
	var dyes: Array = Bank.data.dyes.keys()
	var s: Array = (sets[r.of(sets.size())] as Array).duplicate()
	if r.roll() < .35:
		var i := r.of(5)
		s[i] = dyes[r.of(dyes.size())]
	var d := {"seed": from}
	var first: String = NAME_A[r.of(NAME_A.size())]
	d.name = first + NAME_B[r.of(NAME_B.size())]
	d.head = r.of(count("head"))
	d.hair = r.weighted(_fill(count("hair"), 3.2))
	d.top = r.weighted(_fill(count("top"), 1.6))
	d.eyes = r.of(count("eyes"))
	d.mouth = r.of(count("mouth"))
	d.cheeks = r.weighted([1.1, 2.4, 1., .7, .7, .8])
	d.outfit = r.of(count("outfit"))
	d.sleeves = r.of(count("sleeves"))
	d.shoes = r.of(count("shoes"))
	d.neck = r.weighted([2.4, 1.3, .8, .8, .8, .9])
	d.back = r.weighted([4., 1., 1., 1., 1., 1., .7, .8])
	d.held = r.weighted([3.4, 1.3, 1., .9, .8, .8, .9, .8, .7, .7])
	d.pat = r.weighted([2., 1., 1., 1., 1., 1., 1., 1., 1.])
	d.pat2 = r.weighted([12., .8, .5, .8, .4, .7, .4, .8, .8])
	d.glow = r.weighted([5., 1.2, 1.1, .9, .9, .8])
	for i in 5: d[Rules.LOOK_DYES[i]] = s[i]
	d.tall = lerpf(.16, .33, r.roll())
	d.wide = lerpf(.88, 1.18, r.roll())
	d.big = lerpf(.90, 1.14, r.roll())
	if option("head", d.head) == "Star": d.hair = 0
	for k: String in locks: d[k] = keep[k]
	return d

static func dye(name: String) -> Color: return Color(Bank.data.dyes[name] as String)

static func colours(d: Dictionary) -> PackedColorArray:
	var h := dye(d.cHead)
	var a := dye(d.cHair)
	var o := dye(d.cOutfit)
	var t := dye(d.cTrim)
	var m := {"skin": h, "skin2": Paint.shade(h, -.05), "hair": a, "hair2": Paint.shade(a, -.12), "outfit": o, "ribbed": o, "print": dye(d.cPrint), "trim": t, "ink": Color("#fff1d6") if h.r * .3 + h.g * .55 + h.b * .15 < .42 else Color("#2a1a22"), "wood": Color("#7a4c33"), "metal": Color("#5a5660"), "cheek": Color("#c8344c") if d.cHead in ["coral", "rose", "persimmon"] else Color("#f77f78"), "white": Color("#fff6e6"), "leaf": Color("#74b95c"), "prop": dye("sky") if d.cTrim == "coral" else dye("coral"), "prop2": dye("oat"), "shoe": Paint.shade(t, -.42), "gold": Color("#e2a83e"), "flame": Color("#ffd27a"), "inside": Color("#4a332c")}
	var out := PackedColorArray()
	for s: String in Bank.data.folkSlots: out.append(m[s])
	while out.size() < 32: out.append(Color.BLACK)
	return out
