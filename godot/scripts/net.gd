class_name Net
extends Node
## Meeting other people, through a village: the small relay in tools/serve.mjs. Browsers can join the same one.
## The twin of web/js/net.js. Everything that comes in is checked by rules.gd before the game believes it.

signal joined(p: Peer)
signal changed(p: Peer)
signal left(p: Peer)
signal heard(p: Peer, data: Dictionary)
signal status

class Peer:
	var pid := ""
	var id := 0
	var name := ""
	var color := ""
	var state := {}
	var was := ""

const LIMIT := 1 << 20
var pid := ""
var name_ := "Someone"
var color := "#ffd05c"
var state := {}
var people := {}
var online := false
var url := ""
var _ws: WebSocketPeer
var _wait := 0.
var _pause := 1.
var _due := 0.
var _dirty := false
var _seen := {}

func join(address: String) -> void:
	leave()
	url = address
	_wait = .01
	_pause = 1.
func leave() -> void:
	if _ws: _ws.close()
	_ws = null
	url = ""
	_lost()

func set_state(patch: Dictionary) -> void:
	state.merge(patch, true)
	_dirty = true
func set_name_of(n: String, c: String) -> void:
	name_ = n
	color = c
	_hello()
func send(data: Dictionary, to := "") -> void:
	data = data.duplicate()
	data.n = "%08x" % randi()
	if to == "": _push({"t": "to", "data": data})
	elif people.has(to): _push({"t": "to", "id": people[to].id, "data": data})
func _hello() -> void: _push({"t": "hello", "name": name_, "color": color, "state": state})
func _push(m: Dictionary) -> void: if online: _ws.send_text(JSON.stringify(m))

func _lost() -> void:
	online = false
	for p: Peer in people.values():
		people.erase(p.pid)
		left.emit(p)
	status.emit()

func _process(dt: float) -> void:
	if url == "": return
	if not _ws:
		_wait -= dt
		if _wait > 0: return
		_ws = WebSocketPeer.new()
		_ws.inbound_buffer_size = LIMIT
		_ws.outbound_buffer_size = LIMIT
		_ws.max_queued_packets = 512
		if _ws.connect_to_url(url) != OK:
			_ws = null
			_pause = minf(20., _pause * 1.7)
			_wait = _pause
		return
	_ws.poll()
	match _ws.get_ready_state():
		WebSocketPeer.STATE_OPEN:
			if not online:
				online = true
				_pause = 1.
				_hello()
				status.emit()
			while _ws and _ws.get_available_packet_count(): _hear(_ws.get_packet().get_string_from_utf8())
			_due -= dt
			if _dirty and _due <= 0: # ten times a second at most
				_dirty = false
				_due = .1
				_push({"t": "state", "state": state})
		WebSocketPeer.STATE_CLOSED:
			_ws = null
			_pause = minf(20., _pause * 1.7)
			_wait = _pause
			if online: _lost()

func _hear(raw: String) -> void:
	var m: Variant = JSON.parse_string(raw)
	if not m is Dictionary: return
	var id := int(Rules.num(m.get("id"), 0, 1e9, 0))
	match m.get("t"):
		"peer": _meet(id, m)
		"gone":
			for p: Peer in people.values():
				if p.id == id:
					people.erase(p.pid)
					left.emit(p)
		"from":
			var d: Variant = m.get("data")
			if not (d is Dictionary and d.get("t") is String): return
			for p: Peer in people.values():
				if p.id != id: continue
				if d.get("n") is String:
					if _seen.has(d.n): return
					_seen[d.n] = true
					if _seen.size() > 400: _seen.erase(_seen.keys()[0])
				if not d.get("r") is String: d.r = ""
				heard.emit(p, d)
				return

func _meet(id: int, m: Dictionary) -> void:
	var s: Variant = m.get("state")
	if not (s is Dictionary and Rules.matches(s.get("p"), "^[a-z0-9]{8,24}$")) or s.p == pid: return
	var fresh := not people.has(s.p)
	var p: Peer = Peer.new() if fresh else people[s.p]
	p.pid = s.p
	p.id = id
	var n := Rules.words(m.get("name"), 24)
	p.name = n if n != "" else "Someone"
	p.color = Rules.hex(m.get("color"))
	p.state = _tidy(s)
	people[p.pid] = p
	if fresh: joined.emit(p)
	else: changed.emit(p)

## How somebody is, with every field the right type.
func _tidy(s: Dictionary) -> Dictionary:
	var o: Dictionary = s.o if s.get("o") is Dictionary else {}
	var t := func(k: String, most: int) -> String: return (s[k] as String).left(most) if s.get(k) is String else ""
	return {"p": s.p, "r": t.call("r", 40), "x": Rules.num(s.get("x"), -1, 10, 1), "z": Rules.num(s.get("z"), -1, 10, 1), "y": Rules.num(s.get("y"), -1e4, 1e4, 0), "s": t.call("s", 12), "a": t.call("a", 12), "m": t.call("m", 12), "k": Rules.num(s.get("k"), 0, 1e9, 0), "l": t.call("l", 140), "o": {"known": s.get("o") is Dictionary, "n": Rules.words(o.get("n"), 32), "c": Rules.hex(o.get("c")), "s": o.get("s") is bool and o.s, "f": Rules.mask_of(o.get("f"))}}
