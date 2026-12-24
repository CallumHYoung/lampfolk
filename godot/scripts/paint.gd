class_name Paint
## Colours. Every thing in the room has a row of 32, and the shader looks its colour up by slot number.
## Most rows are the room's own colours with a few slots changed, so when dusk falls they all follow.

const ROWS := 256
static var texture: ImageTexture
static var _image: Image
static var _bytes := PackedByteArray()
static var _over := {}
static var _whole := {}
static var _free: Array[int] = []
static var _dirty := true
static var room := PackedColorArray()
static var slot := {}

static func open() -> void:
	_bytes.resize(32 * ROWS * 4)
	_image = Image.create_from_data(32, ROWS, false, Image.FORMAT_RGBA8, _bytes)
	texture = ImageTexture.create_from_image(_image)
	for i in range(ROWS - 1, 0, -1): _free.append(i)
	var names: Array = Bank.data.slots
	for i in names.size(): slot[names[i]] = i
	dress(1.0, {})

static func mix(a: Color, b: Color, k: float) -> Color: return Color(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k)

## The room's colours at some moment between night (0) and day (1), wearing one of the wall papers.
static func at(day: float, paper: Dictionary) -> PackedColorArray:
	var out := PackedColorArray()
	for name: String in Bank.data.slots:
		var n := Color(Bank.data.night[name] as String)
		var d := Color(Bank.data.day[name] as String)
		if name in ["wall", "floor", "floor2", "trim"]: # by night every paper sinks toward blue the way plain rice paper does
			var c := Color((paper.get(name, Bank.data.day[name])) as String)
			n = Color(minf(1., c.r * n.r / d.r), minf(1., c.g * n.g / d.g), minf(1., c.b * n.b / d.b))
			d = c
		out.append(mix(n, d, day))
	return out

static func dress(day: float, paper: Dictionary) -> void:
	var next := at(day, paper)
	if next == room: return
	room = next
	_write(0, room)
	for row: int in _over: _write(row, _mixed(row))

static func _mixed(row: int) -> PackedColorArray:
	var c := room.duplicate()
	for s: int in _over[row]: c[s] = _over[row][s]
	return c

static func _write(row: int, colours: PackedColorArray) -> void:
	for i in colours.size():
		var o := (row * 32 + i) * 4
		_bytes[o] = colours[i].r8
		_bytes[o + 1] = colours[i].g8
		_bytes[o + 2] = colours[i].b8
		_bytes[o + 3] = 255
	_dirty = true

## A row that follows the room except for these slots: {slot number: colour}.
static func like_room(over: Dictionary, row := 0) -> int:
	if row == 0: row = _free.pop_back()
	_over[row] = over
	_write(row, _mixed(row))
	return row

## A row with colours of its own.
static func own(colours: PackedColorArray, row := 0) -> int:
	if row == 0: row = _free.pop_back()
	_whole[row] = colours
	_write(row, colours)
	return row

static func drop(row: int) -> void:
	if row <= 0 or row in _free: return
	_over.erase(row)
	_whole.erase(row)
	_free.append(row)

static func colour(row: int, s: int) -> Color:
	if row == 0: return room[s]
	if _whole.has(row): return _whole[row][s]
	return _over[row].get(s, room[s])

static func flush() -> void:
	if not _dirty: return
	_dirty = false
	_image.set_data(32, ROWS, false, Image.FORMAT_RGBA8, _bytes)
	texture.update(_image)

static func shade(c: Color, k: float) -> Color:
	return Color(c.r + (1. - c.r) * k, c.g + (1. - c.g) * k, c.b + (1. - c.b) * k) if k > 0. else Color(c.r * (1. + k), c.g * (1. + k), c.b * (1. + k))

## The second colour a print is drawn in: darker on pale paper, paler on dark paper.
static func print_on(c: Color) -> Color:
	return mix(c, Color(.62, .30, .22), .42) if c.r * .3 + c.g * .55 + c.b * .15 > .56 else mix(c, Color(1., .95, .82), .55)

## The sky between two of the four paintings: 0 morning, 1 day, 2 sunset, 3 night.
static func sky(t: float) -> Dictionary:
	t = clampf(t, 0., 2.9999)
	var i := floori(t)
	var k := smoothstep(0., 1., t - i)
	var a: Dictionary = Bank.data.sky[i]
	var b: Dictionary = Bank.data.sky[i + 1]
	var o := {}
	for n: String in a:
		if n == "name": continue
		if a[n] is String: o[n] = mix(Color(a[n] as String), Color(b[n] as String), k)
		elif a[n] is Array: o[n] = Vector3(a[n][0], a[n][1], a[n][2]).lerp(Vector3(b[n][0], b[n][1], b[n][2]), k)
		else: o[n] = lerpf(a[n], b[n], k)
	return o
