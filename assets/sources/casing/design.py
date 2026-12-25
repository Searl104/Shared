import math,json,sys
P=(sys.argv[1] if len(sys.argv)>1 else ".")+"/project/" # where the design lives in 3D Builds
def w(n,s): open(P+n,'w').write(s)
W=182.0; R=W/math.sqrt(3); ROWS=[-290+157.62*k for k in range(5)]
def hexa(x,y,across): r=across/math.sqrt(3); return 'polygon(['+', '.join(f'[{x+r*math.sin(math.pi/3*k):.2f} mm, {y+r*math.cos(math.pi/3*k):.2f} mm]' for k in range(6))+'])'
def shell(side):
    s=1 if side=='right' else -1; L=[]
    cells=[]
    for k,y in enumerate(ROWS):
        b=W/4*(1 if k%2==0 else -1)
        for i in range(4):
            x=b+s*(W/2+i*W)
            if abs(x)-W/2<470: cells.append((x,y,k,i))
    tops={}
    for x,y,k,i in cells:
        luck=(math.sin(x*12.9898+y*78.233)*43758.5453)%1
        d=math.hypot(x/520,(y-60)/420); tops[(k,i)]=round(max(296-88*d**1.4+(luck-.5)*46,196))
    o=[f'partdown 3',f'part "Casing, {side} half" {{','  material "Basalt" (density: 2900 kg/m3)','  color "#4a4d57"','  made by carve','  param ceiling = 165 mm in 150..180 mm "Height of the hollow"','  param seam_gap = 3 mm in 1..8 mm "Gap along the seam"','','  // One bed of stone, its inner edge running along the joints between the columns.','  sketch bed_plan on xy(20 mm) {']
    for n,(x,y,k,i) in enumerate(cells): o.append(f'    c{n} = {hexa(x,y,W+.6)}')
    far='rect(%s mm, 762 mm, center: [%s mm, -15 mm])'%(600,s*190)
    o+=[f'    block = {far}','    outline = offset('+' + '.join(f'c{n}' for n in range(len(cells)))+', -0.3 mm - seam_gap / 2) & block','  }',f'  bed = extrude(bed_plan, 166 mm)','','  // The heads of the columns, each broken off at a height of its own.']
    for n,(x,y,k,i) in enumerate(cells):
        o+=[f'  sketch head{n}_plan on xy(180 mm) {{',f'    c = {hexa(x,y,W-7)}',f'    block = {far}','    outline = c & block','  }',f'  head{n} = extrude(head{n}_plan, {tops[(k,i)]-180} mm)',f'  worn{n} = chamfer(edges(head{n}.end, head{n}.sides), 7 mm)']
    o+=['','  // The hollow that the book lies in, open toward the other half.','  sketch hollow_plan on xy(20 mm) {',f'    hollow = rect(560 mm, 640 mm, center: [{s*160} mm, 0], corner: 14 mm)','  }','  hollow = cut(hollow_plan, depth: ceiling - 20 mm, from: 20 mm - ceiling)','',f'  frame hinge = place(origin: [{s*520} mm, 0, 20 mm], z: [0, {s}, 0], x: [1, 0, 0])','}','']
    w(f'casing_{side}.part.txt','\n'.join(o))
shell('right'); shell('left')
def hinge(side):
    s=1 if side=='right' else -1
    w(f'hinge_{side}.part.txt',f'''partdown 3
part "Hinge, {side}" {{
  material "Bronze" (density: 8800 kg/m3)
  color "#9a7440"
  made by cast then machine
  param pinion_teeth: count = 16 in 12..24 "Teeth on the pinion"

  // The shaft runs along the lectern's side and carries the pinion at the back.
  sketch shaft_plan on xz(372 mm) {{ shaft = circle(d: 26 mm, center: [{s*520} mm, 20 mm]) }}
  shaft = extrude(shaft_plan, 808 mm, down: true)
  shaft_ends = chamfer(edges(shaft.start + shaft.end, shaft.sides), 4 mm)

  // Meshes with the great wheel; a gap between two teeth faces it.
  sketch pinion_plan on xz(-386 mm) {{ teeth = move(gear(pinion_teeth, module: 10 mm, turn: 11.25 deg, backlash: 0.4 mm, pressure_angle: 25 deg), by: [{s*520} mm, 20 mm]) }}
  pinion = extrude(pinion_plan, 36 mm, down: true)

  // Straps that hold the stone, wrapped round the shaft.
  sketch strap_plan on xz(230 mm) {{
    leaf = rect(12 mm, 132 mm, center: [{s*497} mm, 86 mm], corner: 3 mm)
    knuckle = circle(d: 46 mm, center: [{s*520} mm, 20 mm])
    web = polygon([[{s*491} mm, 20 mm], [{s*520} mm, 20 mm], [{s*520} mm, 43 mm], [{s*503} mm, 62 mm], [{s*491} mm, 62 mm]])
    outline = leaf + knuckle + web
  }}
  strap = extrude(strap_plan, 140 mm, down: true)
  sketch strap_b_plan on xz(-90 mm) {{
    leaf = rect(12 mm, 132 mm, center: [{s*497} mm, 86 mm], corner: 3 mm)
    knuckle = circle(d: 46 mm, center: [{s*520} mm, 20 mm])
    web = polygon([[{s*491} mm, 20 mm], [{s*520} mm, 20 mm], [{s*520} mm, 43 mm], [{s*503} mm, 62 mm], [{s*491} mm, 62 mm]])
    outline = leaf + knuckle + web
  }}
  strap_b = extrude(strap_b_plan, 140 mm, down: true)

  // Rivets through the straps into the stone.
  sketch rivet_plan on yz({s*501} mm) {{ rivets = repeat(circle(d: 20 mm), at: [[-200 mm, 122 mm], [-120 mm, 122 mm], [120 mm, 122 mm], [200 mm, 122 mm]]) }}
  rivets = extrude(rivet_plan, 8 mm{', down: true' if s<0 else ''})
  rivet_rims = chamfer(edges(rivets.end), 3 mm)

  frame hinge = place(origin: [{s*520} mm, 0, 20 mm], z: [0, {s}, 0], x: [1, 0, 0])
}}
''')
hinge('right'); hinge('left')
w('wheel.part.txt','''partdown 3
part "Great wheel" {
  material "Bronze" (density: 8800 kg/m3)
  color "#a57c43"
  made by cast then machine
  param teeth: count = 40 in 30..50 "Teeth"
  param thick = 34 mm in 20..36 mm "Thickness"

  // Rim, six spokes and hub in one casting.
  sketch wheel_plan on xz {
    blank = gear(teeth, module: 10 mm, backlash: 0.4 mm, pressure_angle: 25 deg)
    window = circle(r: 156 mm) - circle(r: 50 mm)
    spoke = polygon([[0, -17 mm], [175 mm, -9 mm], [175 mm, 9 mm], [0, 17 mm]])
    spokes = spin(spoke, count: 6)
    bore = circle(d: 36.6 mm)
    outline = blank - (window - spokes) - bore
  }
  wheel = extrude(wheel_plan, thick, both: true)

  // A raised hub, front and back.
  sketch hub_plan on xz { ring = circle(r: 38 mm) - circle(d: 36.6 mm) }
  hub = extrude(hub_plan, 40 mm, both: true)

  // A shallow ring turned into the rim, so that it catches the light.
  sketch groove_plan on wheel.front { groove = circle(r: 176 mm) - circle(r: 167 mm) }
  groove = cut(groove_plan, depth: 3 mm)
  sketch groove_b_plan on wheel.back { groove = circle(r: 176 mm) - circle(r: 167 mm) }
  groove_b = cut(groove_b_plan, depth: 3 mm)

  frame axle = place(origin: [0, 0, 0], z: [0, 1, 0], x: [1, 0, 0])
}
''')
th=[f'[0, {20+15.708+31.416*k:.3f} mm]' for k in range(-2,8)]
w('weight.part.txt',f'''partdown 3
part "Toothed bar and moon" {{
  material "Bronze" (density: 8800 kg/m3)
  color "#9a7440"
  made by cast then machine

  // Teeth on both sides turn both great wheels at once.
  sketch bar_plan on xz(-388 mm) {{
    bar = rect(55 mm, 572 mm, center: [0, 19 mm])
    tooth = polygon([[-50 mm, -3 mm], [-50 mm, 3 mm], [-27 mm, 13.7 mm], [27 mm, 13.7 mm], [50 mm, 3 mm], [50 mm, -3 mm], [27 mm, -13.7 mm], [-27 mm, -13.7 mm]])
    teeth = repeat(tooth, at: [{', '.join(th)}])
    outline = bar + teeth
  }}
  bar = extrude(bar_plan, 30 mm, down: true)

  // A small moon on top: it stands over the closed stone by night, and sets as the casing opens.
  sketch moon_plan on xz(-394 mm) {{
    disc = circle(r: 46 mm, center: [0, 346 mm])
    bite = circle(r: 38 mm, center: [15 mm, 357 mm])
    stem = polygon([[-20 mm, 295 mm], [20 mm, 295 mm], [8 mm, 312 mm], [-8 mm, 312 mm]])
    outline = disc - bite + stem
  }}
  moon = extrude(moon_plan, 18 mm, down: true)

  // Jaws that hold the hanging stone.
  sketch jaw_plan on xz(-380 mm) {{ jaw = rect(96 mm, 46 mm, center: [0, -262 mm], corner: 6 mm) }}
  jaw = extrude(jaw_plan, 88 mm, down: true)

  frame slide = place(origin: [0, 404 mm, 20 mm], z: [0, 0, -1], x: [1, 0, 0])
  frame stone = place(origin: [0, 424 mm, -285.5 mm], z: [0, 0, -1], x: [1, 0, 0])
}}
''')
w('stone.part.txt','''partdown 3
part "Hanging stone" {
  material "Basalt" (density: 2900 kg/m3)
  color "#565a66"
  made by carve
  param across = 146 mm in 110..160 mm "Across the flats"

  // A slice of basalt column that pulls the bar down.
  sketch stone_plan on xz(-376 mm) { slab = turn(ngon(6, across: across), 30 deg) }
  stone = extrude(stone_plan, 96 mm, down: true)
  worn = chamfer(edges(stone.start + stone.end, stone.sides), 6 mm)
  frame top = place(origin: [0, 424 mm, 84.5 mm], z: [0, 0, -1], x: [1, 0, 0])
}
''')
def bearings():
    o=[]
    for n,(s,y0) in enumerate([(s,y) for s in(1,-1) for y in(362,20,-306)]):
        o.append(f'''  sketch bearing{n}_plan on xz({y0} mm) {{
    eye = circle(d: 48 mm, center: [{s*520} mm, 20 mm])
    foot = polygon([[{s*486} mm, -40 mm], [{s*494} mm, -40 mm], [{s*538} mm, 2 mm], [{s*520} mm, 20 mm], [{s*486} mm, 10 mm]])
    outline = eye + foot - circle(d: 26.8 mm, center: [{s*520} mm, 20 mm])
  }}
  bearing{n} = extrude(bearing{n}_plan, 40 mm, down: true)''')
    return '\n'.join(o)
w('cradle.part.txt',f'''partdown 3
part "Cradle" {{
  material "Bronze" (density: 8800 kg/m3)
  color "#8a6a3c"
  made by cast then machine

  // The plate on the lectern's back carries both great wheels, and reaches down to guide the bar.
  sketch back_plan on xz(-368 mm) {{
    rail = rect(986 mm, 60 mm, center: [0, -30 mm], corner: 4 mm)
    seats = repeat(circle(r: 58 mm), at: [[-240 mm, 20 mm], [240 mm, 20 mm]])
    tail = polygon([[-120 mm, -55 mm], [120 mm, -55 mm], [76 mm, -150 mm], [-76 mm, -150 mm]])
    outline = rail + seats + tail
  }}
  back = extrude(back_plan, 9 mm, down: true)

  // Axles of the great wheels.
  sketch axle_plan on xz(-376 mm) {{ axles = repeat(circle(d: 36 mm), at: [[-240 mm, 20 mm], [240 mm, 20 mm]]) }}
  axles = extrude(axle_plan, 52 mm, down: true)
  sketch cap_plan on xz(-426 mm) {{ caps = repeat(ngon(6, across: 58 mm), at: [[-240 mm, 20 mm], [240 mm, 20 mm]]) }}
  caps = extrude(cap_plan, 12 mm, down: true)

  // Keeps the toothed bar upright as it sinks.
  sketch cheek_plan on xz(-376 mm) {{ cheeks = rect(18 mm, 40 mm, center: [-64 mm, -128 mm]) + rect(18 mm, 40 mm, center: [64 mm, -128 mm]) }}
  cheeks = extrude(cheek_plan, 46 mm, down: true)
  sketch strap_plan on xz(-420.5 mm) {{ strap = rect(146 mm, 40 mm, center: [0, -128 mm], corner: 4 mm) }}
  strap = extrude(strap_plan, 9 mm, down: true)

  // Rails along the sides, with three bearings each for the hinge shafts.
  sketch side_plan on yz(486 mm) {{ rail = rect(738 mm, 50 mm, center: [5 mm, -35 mm]) }}
  side_rail = extrude(side_plan, 7 mm)
  sketch side_b_plan on yz(-486 mm) {{ rail = rect(738 mm, 50 mm, center: [5 mm, -35 mm]) }}
  side_rail_b = extrude(side_b_plan, 7 mm, down: true)
{bearings()}

  frame seat = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
  frame slide = place(origin: [0, 404 mm, 20 mm], z: [0, 0, -1], x: [1, 0, 0])
  frame axle_left = place(origin: [-240 mm, 404 mm, 20 mm], z: [0, 1, 0], x: [1, 0, 0])
  frame axle_right = place(origin: [240 mm, 404 mm, 20 mm], z: [0, -1, 0], x: [1, 0, 0])
  frame hinge_left = place(origin: [-520 mm, 0, 20 mm], z: [0, -1, 0], x: [1, 0, 0])
  frame hinge_right = place(origin: [520 mm, 0, 20 mm], z: [0, 1, 0], x: [1, 0, 0])
}}
''')
hx=lambda r:'polygon(['+', '.join(f'[{r*math.cos(math.pi/3*k):.1f} mm, {r*math.sin(math.pi/3*k):.1f} mm]' for k in range(6))+'])'
w('lectern.part.txt',f'''partdown 3
part "Lectern, as it stands" {{
  material "Basalt" (density: 2900 kg/m3)
  color "#6b6e78"
  made by carve
  sketch desk_plan on xy(-80 mm) {{ desk = rect(972 mm, 736 mm, corner: 3 mm) }}
  desk = extrude(desk_plan, 100 mm)
  sketch tray_plan on desk.top {{ tray = rect(792 mm, 560 mm) }}
  tray = cut(tray_plan, depth: 20 mm)
  sketch neck_low on xy(-560 mm) {{ s = {hx(333)} }}
  sketch neck_high on xy(-160 mm) {{ s = {hx(243)} }}
  shaft = loft([neck_low, neck_high])
  sketch flare_high on xy(-79 mm) {{ s = {hx(387)} }}
  flare = loft([neck_high, flare_high])
  sketch step_plan on xy(-645 mm) {{ s = {hx(422)} }}
  step = extrude(step_plan, 90 mm)
  sketch foot_plan on xy(-745 mm) {{ s = {hx(540)} }}
  foot = extrude(foot_plan, 105 mm)
  frame seat = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}}
''')
w('book.part.txt','''partdown 3
part "Book, as it lies" {
  material "Leather" (density: 900 kg/m3)
  color "#6b2f1e"
  made by "bookbinding"
  sketch plan on xy { body = rect(366 mm, 496 mm, center: [191 mm, 0], corner: 4 mm) }
  body = extrude(plan, 126 mm)
  frame seat = place(origin: [0, 0, 0], z: [0, 0, 1], x: [1, 0, 0])
}
''')
w('main.asm.txt','''partdown 3
assembly "Stone casing for the book" {
  use lectern = part("lectern.part")
  use book = part("book.part")
  use cradle = part("cradle.part")
  use bar = part("weight.part")
  use stone = part("stone.part")
  use wheel_left = part("wheel.part")
  use wheel_right = part("wheel.part")
  use hinge_left = part("hinge_left.part")
  use hinge_right = part("hinge_right.part")
  use casing_left = part("casing_left.part")
  use casing_right = part("casing_right.part")

  joint book_seat = fixed(lectern.seat, book.seat, same_way: true)
  joint cradle_seat = fixed(lectern.seat, cradle.seat, same_way: true)

  // The stone sinks 167.5 mm, and everything else follows it through the teeth.
  joint sink = prismatic(cradle.slide, bar.slide, same_way: true, limit: 0..167.5 mm, at: 0 mm)
  joint stone_hold = fixed(bar.stone, stone.top, same_way: true)
  joint turn_left = revolute(cradle.axle_left, wheel_left.axle, same_way: true, follows: sink, per_turn: 1256.637 mm)
  joint turn_right = revolute(cradle.axle_right, wheel_right.axle, follows: sink, per_turn: 1256.637 mm)
  joint swing_left = revolute(cradle.hinge_left, hinge_left.hinge, same_way: true, follows: sink, per_turn: 502.655 mm)
  joint swing_right = revolute(cradle.hinge_right, hinge_right.hinge, same_way: true, follows: sink, per_turn: 502.655 mm)
  joint hold_left = fixed(hinge_left.hinge, casing_left.hinge, same_way: true)
  joint hold_right = fixed(hinge_right.hinge, casing_right.hinge, same_way: true)

  pose asleep = [sink: 0 mm]
  pose waking = [sink: 60 mm]
  pose awake = [sink: 167.5 mm]
  check no_collisions()
}
''')
json.dump({"v":1,"createdOnFiles":{"v":1,"at":"2026-12-25T06:10:00Z"},"title":"Stone casing for the island's book","units":"metric","couldInjure":True,"risks":[],"suggest":[{"title":"Try it","about":"Wake the casing and watch it open"}]},open(P+'design.json','w'))
