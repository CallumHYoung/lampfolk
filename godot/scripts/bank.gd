class_name Bank
## Everything `npm run bake` wrote down: shapes, colours, prices. Shapes are unpacked the first time they are needed.

static var data := {}
static var game := {}
static var paper: ShaderMaterial
static var _file: FileAccess
static var _meshes := {}
static var _solid := {}

static func open() -> void:
	if not data.is_empty(): return
	data = JSON.parse_string(FileAccess.get_file_as_string("res://data/bake.json"))
	game = JSON.parse_string(FileAccess.get_file_as_string("res://data/game.json"))
	_file = FileAccess.open("res://data/shapes.bin", FileAccess.READ)
	paper = ShaderMaterial.new()
	paper.shader = load("res://shaders/paper.gdshader")
	Paint.open()
	paper.set_shader_parameter("paints", Paint.texture)

static func has(shape: String) -> bool: return data.shapes.has(shape)

static func arrays(shape: String) -> Array:
	var s: Array = data.shapes[shape]
	_file.seek(int(s[0]))
	var raw := _file.get_buffer(int(s[1])).decompress(int(s[2]), FileAccess.COMPRESSION_ZSTD)
	var n := int(s[3])
	var out := []
	out.resize(Mesh.ARRAY_MAX)
	out[Mesh.ARRAY_VERTEX] = raw.slice(0, n * 12).to_vector3_array()
	out[Mesh.ARRAY_NORMAL] = raw.slice(n * 12, n * 24).to_vector3_array()
	out[Mesh.ARRAY_TEX_UV] = raw.slice(n * 24, n * 32).to_vector2_array()
	out[Mesh.ARRAY_CUSTOM0] = raw.slice(n * 32, n * 36)
	out[Mesh.ARRAY_INDEX] = raw.slice(n * 36).to_int32_array()
	return out

static func build(arr: Array) -> ArrayMesh:
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, Mesh.ARRAY_CUSTOM_RGBA8_UNORM << Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
	return m

static func shape(name: String) -> ArrayMesh:
	if not has(name): return null
	var key := int(data.shapes[name][0])
	if not _meshes.has(key): _meshes[key] = build(arrays(name))
	return _meshes[key]

## A leg of any length: every point sits between the shortest and the longest one that was baked.
static func leg(kind: int, trousers: bool, tall: float) -> ArrayMesh:
	var a := arrays("leg:%d:%d:0" % [kind, int(trousers)])
	var b := arrays("leg:%d:%d:1" % [kind, int(trousers)])
	var k := inverse_lerp(.15, .36, tall)
	for part: int in [Mesh.ARRAY_VERTEX, Mesh.ARRAY_NORMAL]:
		var p: PackedVector3Array = a[part]
		var q: PackedVector3Array = b[part]
		for i in p.size(): p[i] = p[i].lerp(q[i], k)
		a[part] = p
	return build(a)

## Something to draw. `casts` = the sun sees it, so it throws a shadow.
static func node(parent: Node, mesh: Mesh, casts := true) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	m.mesh = mesh
	m.material_override = paper
	m.layers = 3 if casts else 1
	m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(m)
	return m

## Where a ray first touches a shape, as a distance along the ray, or INF. The ray is in the shape's own space.
static func touch(mesh: Mesh, from: Vector3, dir: Vector3) -> float:
	if mesh == null or mesh.get_aabb().grow(.02).intersects_ray(from, dir) == null: return INF
	var key := mesh.get_instance_id()
	if not _solid.has(key): _solid[key] = mesh.generate_triangle_mesh()
	var hit: Dictionary = (_solid[key] as TriangleMesh).intersect_ray(from, dir)
	return INF if hit.is_empty() else (hit.position as Vector3).distance_to(from)
