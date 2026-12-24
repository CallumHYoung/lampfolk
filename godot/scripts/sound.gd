class_name Sound
extends Node
## Small sounds, made by tools/sounds.mjs, and the three records.

const STRINGS := [0, 2, 4, 7, 9, 12, 14, 16, 19]
var on := true
var _last := {}
var _free: Array[AudioStreamPlayer] = []
var _next := 0
var _tune := AudioStreamPlayer.new()
var _fade: Tween
var _air := {}

func _ready() -> void:
	for i in 14:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_free.append(p)
	add_child(_tune)
	for n in ["pond", "night"]:
		var p := AudioStreamPlayer.new()
		p.stream = _loop(n)
		p.volume_linear = 0.
		add_child(p)
		p.play(randf() * p.stream.get_length())
		_air[n] = p

func _loop(name_: String) -> AudioStreamOggVorbis:
	var s: AudioStreamOggVorbis = load("res://sounds/%s.ogg" % name_)
	s.loop = true
	return s

## The pond, always; crickets and a frog as it gets dark. Softer behind walls, softer still under a record.
func weather(dt: float, dark: float, outside: bool) -> void:
	var v := (1. if outside else .42) * (.4 if _tune.playing else 1.) * .8
	_air.pond.volume_linear = lerpf(_air.pond.volume_linear, .20 * v, 1. - exp(-dt / .6))
	_air.night.volume_linear = lerpf(_air.night.volume_linear, .30 * v * dark, 1. - exp(-dt / .6))

func turn(to: bool) -> void:
	on = to
	AudioServer.set_bus_mute(0, not on)

func play(name_: String, loud := 1., rate := 1.) -> void:
	var now := Time.get_ticks_msec()
	if not on or now - int(_last.get(name_, -99)) < 30: return
	_last[name_] = now
	var p := _free[_next]
	_next = (_next + 1) % _free.size()
	p.stream = load("res://sounds/%s.mp3" % name_)
	p.volume_linear = loud * .8
	p.pitch_scale = rate
	p.play()

func note(i: int) -> void:
	if i >= 0 and i < 9: play("pluck", .9, pow(2., STRINGS[i] / 12.))

func song(file: String, at: float) -> void:
	hush()
	var s := _loop(file)
	if _fade: _fade.kill()
	_tune.stream = s
	_tune.volume_linear = .001
	_tune.play(fmod(maxf(0, at), maxf(1, s.get_length())))
	_fade = create_tween()
	_fade.tween_property(_tune, "volume_linear", .45, 1.2)

func hush() -> void:
	if not _tune.playing: return
	if _fade: _fade.kill()
	_fade = create_tween()
	_fade.tween_property(_tune, "volume_linear", .001, .5)
	_fade.tween_callback(_tune.stop)
