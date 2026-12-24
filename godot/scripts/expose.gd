class_name Expose
extends CompositorEffect
## Turns light into picture brightness with 1 - exp(-light), so bright paper blooms toward white instead of clipping.

var amount := 1.3
var _rd: RenderingDevice
var _shader: RID
var _pipe: RID

func _init() -> void:
	effect_callback_type = EFFECT_CALLBACK_TYPE_POST_TRANSPARENT
	access_resolved_color = true
	RenderingServer.call_on_render_thread(_start)

func _start() -> void:
	_rd = RenderingServer.get_rendering_device()
	if not _rd: return
	_shader = _rd.shader_create_from_spirv((load("res://shaders/expose.glsl") as RDShaderFile).get_spirv())
	_pipe = _rd.compute_pipeline_create(_shader)

func _notification(what: int) -> void:
	if what == NOTIFICATION_PREDELETE and _shader.is_valid(): _rd.free_rid(_shader)

func _render_callback(_type: int, data: RenderData) -> void:
	if not _pipe.is_valid(): return
	var buffers := data.get_render_scene_buffers() as RenderSceneBuffersRD
	var size := buffers.get_internal_size()
	if size.x == 0 or size.y == 0: return
	var u := RDUniform.new()
	u.uniform_type = RenderingDevice.UNIFORM_TYPE_IMAGE
	u.binding = 0
	u.add_id(buffers.get_color_layer(0))
	var push := PackedByteArray()
	push.resize(16)
	push.encode_s32(0, size.x)
	push.encode_s32(4, size.y)
	push.encode_float(8, amount)
	var list := _rd.compute_list_begin()
	_rd.compute_list_bind_compute_pipeline(list, _pipe)
	_rd.compute_list_bind_uniform_set(list, UniformSetCacheRD.get_cache(_shader, 0, [u]), 0)
	_rd.compute_list_set_push_constant(list, push, push.size())
	_rd.compute_list_dispatch(list, ceili(size.x / 8.), ceili(size.y / 8.), 1)
	_rd.compute_list_end()
