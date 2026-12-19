"""Audit the shipped assembly, or pass MODEL.json PATHS.json for a candidate.

py -3 tools/check-assembly.py [MODEL PATHS] [--endpoints]
py -3 tools/check-assembly.py --eight   # wire22-8e including CSV
The optional JSON endpoint ledger names parts sharing each socket's metal strip.
"""
import argparse
from collections import defaultdict
import csv
from itertools import product
import json
import math
from pathlib import Path
import re
import runpy


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist" if (ROOT / "dist").is_dir() else ROOT
electric = runpy.run_path(str(ROOT / "six-electric.py"))
require = electric["require"]
JACKET_RADIUS = 0.65
PIN_RADIUS = 0.26
PITCH = 2.54
SIX_IDS = ("L1", "L2", "L3", "R1", "R2", "R3")
ROW_PITCHES = dict(zip("jihgfedcba", [5, 6, 7, 8, 9, 12, 13, 14, 15, 16]))
ROW_PITCHES.update({"top-": 1, "top+": 2, "bot-": 19, "bot+": 20})
RAIL_COLUMNS = [c for c in range(3, 62) if c % 6 != 2]
MODULE_PADS = {
    "STM32 PA8": (-49.53, 17.78), "STM32 5V": (-16.51, 17.78),
    "STM32 GND": (-13.97, 17.78), "USB VBUS1": (-48.26, 45.72),
    "USB GND1": (-45.72, 45.72), "USB VBUS2": (-35.56, 45.72),
    "USB GND2": (-33.02, 45.72),
}


def read_data(path, name):
    data = path.read_text(encoding="utf-8-sig")
    if path.suffix == ".js":
        match = re.search(r"(?m)^window\." + name + r"\s*=\s*", data)
        require(match, f"{path} lacks {name}")
        return json.JSONDecoder().raw_decode(data[match.end():])[0]
    return json.loads(data)


EIGHT_IDS = ("L1","L2","L3","L4","R1","R2","R3","R4")
# Reference device indices from the shared, unchanged gate-to-DIP netlist.
EIGHT_ORDER = (1,2,9, 4,5,8, 3,6,7, 12,10,11, 24,15,16, 23,19,20, 22,13,17, 21,18,14)


def layout_check(model):
    eight = len(model['boards']) == 8
    board_ids, rows, per_board = (EIGHT_IDS,4,3) if eight else (SIX_IDS,3,4)
    geometry = model["geometry"]
    expected_rows = {k: round(v * PITCH, 2) for k, v in ROW_PITCHES.items()}
    require(geometry["rows"] == expected_rows and geometry["railColumns"] == RAIL_COLUMNS
            and geometry["columns"] == 63 and geometry["firstColumnX"] == 5.08
            and geometry["pitch"] == PITCH and geometry["width"] == 165
            and geometry["depth"] == 55, "Breadboard geometry differs from the assembly guide")
    origins = {b["id"]: (b["x"], b["z"]) for b in model["boards"]}
    require(len(model["boards"]) == len(board_ids) and origins == {
        board: ((i // rows) * 165.1, round((i % rows) * 55.88,2))
        for i, board in enumerate(board_ids)}, "Board origins differ")
    parts = {part["id"]: part for part in model["parts"]}
    require(len(parts) == len(model["parts"]), "Duplicate part ID")
    references = json.loads((ROOT / "tools/six-pins.json").read_text("utf-8"))
    require(len(references) == 24, "Expected 24 DIP assignments")
    if eight:
        references = [references[i-1] for i in EIGHT_ORDER]
    footprints = {}
    for i, (legacy, role, chip, nets) in enumerate(references):
        board, slot = board_ids[i // per_board], i % per_board
        ident = f"{board}-U{slot+1}"
        part = parts[ident]
        prefix = "74HC" if chip == "7414" else "74LS"
        label = prefix + chip[2:] + ("A" if chip in ("7474", "74161") else "") + "N"
        require((part["board"], part["kind"], part["legacyId"], part["role"], part["part"],
                 part["fam"], part["label"]) == (board, "ic", legacy, role, chip, prefix, label),
                f"{ident}: package/BOM/role")
        start = ((3, 15, 27, 39) if board in ("L1", "L3") else (6, 21, 36, 51))[slot]
        if eight:
            start = ((9,22,36) if board in ('L1','L3') else (12,29,45) if board=='L2' else (13,29,45))[slot]
        half = len(nets) // 2
        pins = {p["label"]: p for p in part["pins"]}
        require(len(pins) == len(part["pins"]) == len(nets), f"{ident}: pin count")
        for n, net in enumerate(nets, 1):
            row, offset = ("e", n-1) if n <= half else ("f", 2*half-n)
            expected = f"{board} {row}{start+offset}"
            pin = pins[str(n)]
            require(pin["hole"] == expected and pin["net"] == net,
                    f"{ident}.{n}: expected {expected} {net}, saw {pin['hole']} {pin['net']}")
        # Package dimensions used in the drawing. Expand the keep-out to include
        # both complete rows of legs, and test jacket thickness separately.
        left = round(pins["1"]["x"] - 2.25, 2)
        right = round(pins[str(half)]["x"] + 2.25, 2)
        low = pins[str(len(nets))]["z"]
        high = pins["1"]["z"]
        require([part[k] for k in ("x1", "x2", "z1", "z2")] ==
                [left, right, round(low + .42, 2), round(high - .42, 2)],
                f"{ident}: package extents")
        footprints[ident] = (left, right, low - PIN_RADIUS, high + PIN_RADIUS)
    modules = {pin["hole"]: (pin["x"], pin["z"])
               for p in parts.values() if p["kind"] == "module" for pin in p["pins"]}
    require(modules == MODULE_PADS, "USB/STM32 contact coordinates differ")
    passive_holes = {
        "R-M": ("L1", {"1": "j52", "2": "top-52"}),
        "R-RST": ("L1", {"1": "j59", "2": "top+59"}),
        "C-M": ("L1", {"1": "a52", "2": "bot-52"}),
        "C-IN": ("L1", {"+": "top+6", "−": "top-6"}),
    }
    for switch, col in (("MORSE", 50), ("RST", 57)):
        passive_holes[switch] = ("L1", {f"{i+1}{r}": f"{r}{col+2*i}"
                                        for i in range(2) for r in "ef"})
    led_board, columns = ("L4", (4, 9)) if eight else ("L3", (52, 58))
    for letter, col in zip("NC", columns):
        cathode = col - 1 if eight else col + 1
        passive_holes["LED-"+letter] = (led_board, {"A": f"h{col}", "K": f"h{cathode}"})
        passive_holes["R-"+letter] = (led_board, {"1": f"top+{col}", "2": f"j{col}"})
    require(set(parts) == set(footprints) | set(passive_holes) | {"USB", "STM32"}, "Part inventory")
    for ident, (board, holes) in passive_holes.items():
        expected = {label: f"{board} {addr}" for label, addr in holes.items()}
        require({p["label"]: p["hole"] for p in parts[ident]["pins"]} == expected,
                f"{ident}: socket placement/polarity")
    fixed = [("USB VBUS1", "USB VBUS2"), ("USB GND1", "USB GND2")]
    fixed += [(f"L1/f-j{c}", f"L1/a-e{c}") for c in (50, 52, 57, 59)]
    require(sorted(sorted(link) for link in model["links"]) == sorted(sorted(pair) for pair in fixed),
            "Split rail or switch/USB copper link differs")
    return parts, footprints


def trace_endpoints(model, parts):
    graph = electric["Groups"]()
    contacts = defaultdict(list)
    for part in parts.values():
        for pin in part["pins"]:
            contacts[pin["strip"]].append((part["id"] + "." + pin["label"], pin["net"]))
    for a, b in model["links"]:
        graph.join(a, b)
    for w in model["wires"]:
        graph.join(w["fromStrip"], w["toStrip"])
    physical_nets = defaultdict(set)
    for strip, pins in contacts.items():
        physical_nets[graph.root(strip)].update(net for _, net in pins)
    ledger = []
    for i, w in enumerate(model["wires"], 1):
        require(w["id"] == f"W{i}", f"Wire identity/order {w['id']}")
        for end in ("from", "to"):
            hole, strip, net = w[end+"Label"], w[end+"Strip"], w["net"]
            board, row = hole.split()
            require(w[end+"Board"] == board, f"{w['id']}: board label disagrees with {hole}")
            if board not in {b['id'] for b in model['boards']}:
                require(hole in MODULE_PADS and strip == hole and tuple(w[end]) == MODULE_PADS[hole],
                        f"{w['id']}: nonexistent module pad {hole}")
            elif row.startswith(("top", "bot")):
                supply = "VCC" if "+" in row else "GND"
                require(net == supply, f"{w['id']}: {hole} requires {supply}")
            attached = physical_nets[graph.root(strip)]
            require(attached == {net} and net != "NC",
                    f"{w['id']}: {hole} reaches component net(s) {sorted(attached)}, expected {net}")
            ledger.append({"wire": w["id"], "end": end, "hole": hole, "strip": strip,
                           "net": net, "parts_on_strip": [pin for pin, _ in contacts.get(strip, [])]})
    return ledger


def segment_box_distance(a, b, box):
    """Exact 2D distance. On each interval the squared gap is a quadratic."""
    bounds = [(box[0], box[1]), (box[2], box[3])]
    delta = [b[i] - a[i] for i in (0, 1)]
    gaps = [max(0, lo - max(u, v), min(u, v) - hi)
            for u, v, (lo, hi) in zip(a, b, bounds)]
    if not all(delta):
        return math.hypot(*gaps)
    breaks = {0., 1.}
    for u, d, limits in zip(a, delta, bounds):
        breaks.update((edge-u)/d for edge in limits if 0 < (edge-u)/d < 1)

    def distance(t):
        return math.hypot(*(max(0, lo - u - t*d, u + t*d - hi)
                            for u, d, (lo, hi) in zip(a, delta, bounds)))

    cuts = sorted(breaks)
    best = min(distance(t) for t in cuts)
    for start, stop in zip(cuts, cuts[1:]):
        slope = constant = 0.
        for u, d, (lo, hi) in zip(a, delta, bounds):
            at_mid = u + d * (start + stop) / 2
            if at_mid < lo or at_mid > hi:
                edge = lo if at_mid < lo else hi
                slope += d*d
                constant += d*(u-edge)
        if slope and start < -constant/slope < stop:
            best = min(best, distance(-constant/slope))
    return best


def check_paths(wires, paths, footprints, eight=False):
    require(len(paths) == len(wires), "Wire/path count")
    minimum, nearest = math.inf, None
    segments = 0
    for w, path in zip(wires, paths):
        require(len(path) >= 2 and all(len(p) == 3 and all(map(math.isfinite, p)) for p in path),
                f"{w['id']}: malformed path")
        for end, p in (("from", path[0]), ("to", path[-1])):
            require([p[0], p[2]] == w[end] and p[1] == 0,
                    f"{w['id']}: drawn {end} endpoint misses {w[end+'Label']}")
        for i, (a, b) in enumerate(zip(path, path[1:]), 1):
            segments += 1
            axes = [k for k in range(3) if abs(a[k] - b[k]) > 1e-6]
            if w.get("loose"):
                require(axes and min(a[1], b[1]) >= 0, f"{w['id']}: invalid lead")
                require(axes == [1] if i in (1, len(path)-1) else min(a[1], b[1]) >= 6,
                        f"{w['id']}: check connector exit or free span")
            else:
                require(len(axes) == 1, f"{w['id']}: non-orthogonal or empty segment {i}")
            axis = axes[0]
            if not w.get("loose") and axis != 1:
                require(abs(b[axis] - a[axis]) > 2.54 + 1e-6,
                        f"{w['id']}: planar run of one pitch or less at segment {i}")
            if (not eight and w["id"] in {"W97","W172","W209"}) or (eight and
                (w.get("supplyPin") or w["kind"]=="rail" and w["fromBoard"]==w["toBoard"] and w["from"][1]==w["to"][1])):
                require(len(path) == 4 and path[1][1] == path[2][1] == 0.8,
                        f"{w['id']}: expected a flat, straight jumper")
            for ident, rect in footprints.items():
                gap = segment_box_distance((a[0], a[2]), (b[0], b[2]), rect)
                require(gap >= JACKET_RADIUS - 1e-7,
                        f"{w['id']} segment {i} overlaps {ident} footprint at height {a[1]}..{b[1]} mm")
                if gap < minimum:
                    minimum, nearest = gap, [w["id"], i, ident]
    return {"segments": segments, "segment_footprint_pairs": segments * len(footprints),
            "jacket_radius_mm": JACKET_RADIUS, "minimum_surface_gap_mm": round(minimum-JACKET_RADIUS, 5),
            "nearest_wire_segment_package": nearest}


def compare_controls(bdf, assembly):
    # Only QC of PRESS and QD of PAUSE feed combinational logic. All remaining
    # counter bits are internal to the identical 74161 packages.
    controls = {"RX_FF": ("1D", "1CLK", "1CLRN", "1PRN"),
                "STATE_FF": ("CLRN", "CLK", "1D", "2D", "3D", "4D"),
                "PRESS_COUNT": ("CLRN", "CLK", "LDN", "A", "B", "C", "D"),
                "PAUSE_COUNT": ("CLRN", "CLK", "LDN", "A", "B", "C", "D")}
    def signature(logic, values):
        bits = [logic.observe(values)]
        for device, pins in controls.items():
            nets = logic.registers[device]
            bits.extend(values[nets[pin]] for pin in pins)
            if device.endswith("COUNT"):
                bits.append(values[nets["ENP"]] & values[nets["ENT"]])
        return bits
    count = 0
    for args in product(range(8), (0, 1), (0, 4), (0, 8), (0, 1), (0, 1), (0, 1)):
        require(signature(bdf, bdf.settle(*args)) == signature(assembly, assembly.settle(*args)),
                f"Quartus/register-control mismatch at {args}")
        count += 1
    return count


def check_csv(path, model, paths):
    with path.open(encoding="utf-8-sig", newline="") as source:
        rows = list(csv.DictReader(source))
    wires, paths = zip(*[(w,p) for w,p in zip(model["wires"],paths) if not w.get("loose")])
    require(len(rows) == len(paths), "Cut list row count")
    cut_total = 0
    for row, w, points in zip(rows, wires, paths):
        for header, key in (("สาย", "id"), ("เน็ต", "net"), ("ประเภท", "kind"),
                            ("บอร์ดต้น", "fromBoard"), ("บอร์ดปลาย", "toBoard"),
                            ("จุดเสียบ A", "fromLabel"), ("จุดเสียบ B", "toLabel")):
            require(row[header] == w[key], f"{w['id']}: CSV {header}")
        run = sum(math.dist(a, b) for a, b in zip(points, points[1:]))
        legs = [{"USB": 5, "STM32": 2}.get(w[key], 6) for key in ("fromBoard", "toBoard")]
        cut = run + sum(legs)
        cut_total += cut
        for header, value in (("ระยะเดินสาย (มม.)", run), ("ตัด (มม.)", cut),
                              ("เผื่อปลาย A (มม.)", legs[0]), ("เผื่อปลาย B (มม.)", legs[1]),
                              ("ความสูงสูงสุด (มม.)", max(p[1] for p in points))):
            require(abs(float(row[header]) - value) <= .00051, f"{w['id']}: CSV {header}")
        # Check direction and length of every cut instruction, including any
        # collinear waypoints merged by the printable view.
        sections = []
        for a, b in zip(points, points[1:]):
            diff = [y-x for x, y in zip(a, b)]
            axes = [i for i, d in enumerate(diff) if abs(d) > 1e-7]
            if w.get("loose"):
                require(axes and min(a[1], b[1]) >= 0, f"{w['id']}: invalid lead")
                require(axes == [1] if i in (1, len(path)-1) else min(a[1], b[1]) >= 6,
                        f"{w['id']}: check connector exit or free span")
            else:
                require(len(axes) == 1, f"{w['id']}: off-axis or duplicate cut waypoint")
            axis = axes[0]
            direction = ("+" if diff[axis] > 0 else "−") + "XYZ"[axis]
            length = abs(diff[axis])
            if sections and sections[-1][0] == direction:
                sections[-1][1] += length
            else:
                sections.append([direction, length])
        sections[0][1] += legs[0]
        sections[-1][1] += legs[1]
        actual = row["ลำดับดัด X/Y/Z รวมปลายเข้าหัว (มม.)"].split(" → ")
        require(len(actual) == len(sections), f"{w['id']}: CSV bend count")
        stops = []
        distance = 0
        for instruction, (direction, length) in zip(actual, sections):
            label, measurement = instruction.rsplit(" ", 1)
            require(label.endswith(direction) and abs(float(measurement)-length) <= .00051,
                    f"{w['id']}: CSV bend {instruction}")
            distance += length
            stops.append(distance)
        actual_stops = list(map(float, row["ตำแหน่งดัดวัดจากปลาย A (มม.)"].split(" · ")))
        require(len(actual_stops) == len(stops)-1 and all(abs(a-b) <= .00051
                for a, b in zip(actual_stops, stops)), f"{w['id']}: CSV cumulative bend marks")
    return {"rows": len(rows), "total_cut_mm": round(cut_total, 3)}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("model", type=Path, nargs="?", default=DIST/"six-model.js")
    cli.add_argument("paths", type=Path, nargs="?", default=DIST/"six-paths.js")
    cli.add_argument("--endpoints", action="store_true")
    cli.add_argument("--csv", type=Path, help="cut list to compare (automatic for release files)")
    cli.add_argument('--eight', action='store_true', help='use eight-board files and check their CSV')
    args = cli.parse_args()
    if args.eight:
        args.model, args.paths = DIST/'eight-model.js', DIST/'eight-paths.js'
        args.csv = args.csv or DIST/'LAGUS3-eight-wire-cuts.csv'
    model = read_data(args.model, "SIX_MODEL")
    paths = read_data(args.paths, "SIX_PATHS")
    parts, footprints = layout_check(model)
    eight = len(model['boards']) == 8
    if args.eight:
        require(eight, 'Expected 8 boards')
    if eight:
        power = {w['supplyPin']: w for w in model['wires'] if w.get('supplyPin')}
        require(len(power)==48, 'Each of 24 packages needs two direct supply wires')
        for ident in footprints:
            part = parts[ident]
            for num,net,row in ((len(part['pins']),'VCC','top+'),(len(part['pins'])//2,'GND','bot-')):
                pin = part['pins'][num-1]
                w = power[ident+'.'+str(num)]
                col = pin['hole'].split(' ')[1][1:]
                require(w['fromStrip']==pin['strip'] and w['net']==net and
                        w['toLabel']==part['board']+' '+row+col and w['from'][0]==w['to'][0],ident+' '+net)
    if eight:
        harness = {w["id"]: (w["fromLabel"],w["toLabel"]) for w in model["wires"] if w.get("loose")}
        require(harness == {"W1": ("USB GND1","STM32 GND"), "W2": ("USB GND2","L1 top-4"),
                            "W84": ("USB VBUS1","STM32 5V"), "W85": ("USB VBUS2","L1 top+4"),
                            "W138": ("L1 d24","STM32 PA8")}, "Detachable harness")
    physical = electric["check_contacts"](model)
    ledger = trace_endpoints(model, parts)
    plan = check_paths(model["wires"], paths, footprints, eight)
    logic, loads, drivers, nc = electric["logic_from_model"](model)
    ref = electric["read_bdf"](DIST/"LAGUS3.bdf")
    electric["exercise"](ref, logic)
    electric["check_loads"](loads, drivers)
    report = {"contacts": physical, "wire_endpoints": len(ledger), "devices": len(parts),
              "dip_packages": len(footprints), "dip_pins": sum(len(parts[p]["pins"]) for p in footprints),
              "unused_dip_outputs": nc, "plan_clearance": plan,
              "bdf_control_and_output_vectors": compare_controls(ref, logic), "state_symbol_rows": 32,
              "vcd": electric["replay_vcd"](logic, DIST/"LAGUS3.msim.vcd"),
              "sequences": electric["check_sequences"](logic)}
    if args.endpoints:
        report["endpoint_ledger"] = ledger
    csv_path = args.csv
    if csv_path is None and (args.model, args.paths) == (DIST/"six-model.js", DIST/"six-paths.js"):
        csv_path = DIST/"LAGUS3-six-wire-cuts.csv"
    if csv_path is not None:
        report["cut_list"] = check_csv(csv_path, model, paths)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
