class_name View
extends Node3D
## The camera, the pond, the sun and the fireflies. Everything about light that is not on a thing itself.

var cam := Camera3D.new()
var sun := SubViewport.new()
var sun_cam := Camera3D.new()
var expose := Expose.new()
var env := Environment.new()
var pond := ShaderMaterial.new()
var finish := ShaderMaterial.new()
var flies: Array[MeshInstance3D] = []

func _ready() -> void:
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color.BLACK
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color.WHITE
	env.ssao_enabled = true
	env.ssao_radius = .75
	env.ssao_intensity = 2.4
	env.ssao_power = 1.35
	env.ssao_detail = .4
	cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	cam.near = 1.
	cam.far = 70.
	cam.cull_mask = 1
	cam.environment = env
	cam.compositor = Compositor.new()
	cam.compositor.compositor_effects = [expose]
	add_child(cam)
	cam.make_current()
	# the room as the sun sees it: how near, and what colour the paper is
	var bare := Environment.new()
	bare.background_mode = Environment.BG_COLOR
	bare.background_color = Color.BLACK
	bare.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED
	sun.size = Vector2i(2048, 2048)
	sun.use_hdr_2d = true
	sun.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	sun.positional_shadow_atlas_size = 0
	add_child(sun)
	sun_cam.projection = Camera3D.PROJECTION_ORTHOGONAL
	sun_cam.near = 1.
	sun_cam.far = 60.
	sun_cam.cull_mask = 2
	sun_cam.environment = bare
	sun.add_child(sun_cam)
	sun_cam.make_current()
	Bank.paper.set_shader_parameter("sun_map", sun.get_texture())
	pond.shader = load("res://shaders/water.gdshader")
	pond.set_shader_parameter("sun_map", sun.get_texture())
	var plane := PlaneMesh.new()
	plane.size = Vector2(90, 90)
	var water := MeshInstance3D.new()
	water.mesh = plane
	water.material_override = pond
	water.position.y = -.36
	water.layers = 1
	add_child(water)
	var dot := QuadMesh.new()
	dot.size = Vector2.ONE * .32
	var spark := ShaderMaterial.new()
	spark.shader = load("res://shaders/spark.gdshader")
	for i in 14:
		var f := MeshInstance3D.new()
		f.mesh = dot
		f.material_override = spark
		f.layers = 1
		add_child(f)
		flies.append(f)
	var over := CanvasLayer.new()
	over.layer = 0
	var rect := ColorRect.new()
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	finish.shader = load("res://shaders/finish.gdshader")
	rect.material = finish
	over.add_child(rect)
	add_child(over)

func _both(what: StringName, v: Variant) -> void:
	Bank.paper.set_shader_parameter(what, v)
	pond.set_shader_parameter(what, v)

func draw(w: World, sky: Dictionary) -> void:
	var size := get_viewport().get_visible_rect().size
	var right := w.axis_right()
	var out := w.axis_out()
	cam.size = size.y / w.ppu
	cam.transform = Transform3D(Basis(right, w.axis_up(), out), w.target + out * 30.)
	cam.h_offset = -(w.mid.x - size.x / 2.) / w.ppu
	cam.v_offset = (w.mid.y - size.y / 2.) / w.ppu
	# the sky's painting says where the sun is as you see it, so it turns with the room
	var d: Vector3 = sky.dir
	var l := (right * d.x + Vector3(sin(w.yaw), 0, cos(w.yaw)) * d.z + Vector3.UP * d.y).normalized()
	var c := w.n / 2.
	var focus := Vector3(c, 1.3, c)
	var span := w.n * .93
	var x := Vector3.UP.cross(l).normalized()
	sun_cam.size = span * 2.
	sun_cam.transform = Transform3D(Basis(x, l.cross(x), l), focus + l * 30.)
	for q: Array in [["sun_dir", l], ["sun_col", sky.sun], ["up_col", sky.up], ["down_col", sky.down], ["back_col", sky.back], ["day", sky.day], ["moon", sky.moon], ["now", 0. if w.calm else w.clock], ["sun_focus", focus], ["sun_span", span], ["tiles", float(w.n)]]: _both(q[0], q[1])
	var pos := PackedVector4Array()
	var col := PackedVector4Array()
	for q: Array in w.lamps.slice(0, 40):
		var k: Color = (q[2] as Color).srgb_to_linear()
		var f: Vector3 = q[3]
		pos.append(Vector4(q[0].x, q[0].y, q[0].z, q[1]))
		col.append(Vector4(pow(q[2].r, 2.2) * f.x * .57, pow(q[2].g, 2.2) * f.y * .61, pow(q[2].b, 2.2) * f.z * .68, q[4]))
	while pos.size() < 40:
		pos.append(Vector4())
		col.append(Vector4())
	_both("lamp_n", mini(40, w.lamps.size()))
	_both("lamp_pos", pos)
	_both("lamp_col", col)
	var paper := Bank.paper
	paper.set_shader_parameter("walled", not w.room.get("deck", false))
	paper.set_shader_parameter("walls_up", Vector4(w.up4[0], w.up4[1], w.up4[2], w.up4[3]))
	paper.set_shader_parameter("sky_hi", Vector3(sky.hi.r, sky.hi.g, sky.hi.b))
	paper.set_shader_parameter("sky_lo", Vector3(sky.lo.r, sky.lo.g, sky.lo.b))
	var o: Dictionary = Bank.data.windows[str(w.n)]
	paper.set_shader_parameter("win", Vector4(o.x, o.y, o.w / 2., o.h))
	pond.set_shader_parameter("deep", Vector3(sky.deep.r, sky.deep.g, sky.deep.b))
	pond.set_shader_parameter("sky_col", Vector3(sky.sky.r, sky.sky.g, sky.sky.b))
	pond.set_shader_parameter("koi", Vector3(c, c, w.n * .5 + 2.2))
	pond.set_shader_parameter("floats", w.floats)
	pond.set_shader_parameter("aim", w.target)
	pond.set_shader_parameter("aim_at", w.mid / size)
	expose.amount = sky.expo
	finish.set_shader_parameter("glow", sky.glow)
	var on := smoothstep(.55, 1., sky.lamp) if not w.calm else 0.
	for i in flies.size():
		var f := flies[i]
		f.visible = on > .01
		if not f.visible: continue
		var a := i * 2.4
		var t := w.clock * (.10 + (i % 4) * .03)
		var r := w.n * .78 * (.55 + .45 * fmod(i * .37, 1.)) + sin(t * 1.3 + i) * .5
		f.position = Vector3(c + cos(a + t) * r, .5 + fmod(i * .61, 1.) * 3.4 + sin(t * 3. + a) * .25, c + sin(a + t) * r)
		f.set_instance_shader_parameter("power", on * pow(.5 + .5 * sin(w.clock * (.8 + (i % 3) * .25) + i * 1.9), 2.5))
