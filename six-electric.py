"""Check the shipped six-board pinout against the actual Quartus BDF and VCD.

Run from any directory with Python 3 and Node on PATH: py six-electric.py
"""
from __future__ import annotations

from collections import Counter, defaultdict
from pathlib import Path
import hashlib
import json
import re
import subprocess


PROJECT = Path(__file__).resolve().parent
DIST = PROJECT / "dist" if (PROJECT / "dist").is_dir() else PROJECT
POS = re.compile(r"\(pt (-?\d+) (-?\d+)\)")
TABLE = (
    (0, 5, 1, 0), (1, 2, 5, 0), (2, 5, 3, 6), (3, 4, 5, 0),
    (4, 5, 5, 7), (5, 5, 5, 0), (6, 5, 1, 6), (7, 5, 1, 7),
)
PINOUT = {
    "7474": "1CLRN 1D 1CLK 1PRN 1Q 1QN GND 2QN 2Q 2PRN 2CLK 2D 2CLRN VCC",
    "74161": "CLRN CLK A B C D ENP GND LDN ENT QD QC QB QA RCO VCC",
    "74175": "CLRN 1Q 1QN 1D 2D 2QN 2Q GND CLK 3Q 3QN 3D 4D 4QN 4Q VCC",
    "74138": "A B C G2AN G2BN G1 Y7N GND Y6N Y5N Y4N Y3N Y2N Y1N Y0N VCC",
}
OUTPUTS = {
    "7414": [2, 4, 6, 8, 10, 12], "7404": [2, 4, 6, 8, 10, 12],
    "7408": [3, 6, 8, 11], "7432": [3, 6, 8, 11],
    "7474": [5, 6, 8, 9], "74161": [11, 12, 13, 14, 15],
    "74175": [2, 3, 6, 7, 10, 11, 14, 15], "74138": [7, 9, 10, 11, 12, 13, 14, 15],
}
REG = {"L1-U2": "RX_FF", "L1-U3": "PRESS_COUNT", "L2-U1": "PAUSE_COUNT",
       "L3-U3": "STATE_FF", "L4-U1": "STATE_DECODER"}


def require(test, message):
    if not test:
        raise ValueError(message)


class Groups:
    def __init__(self):
        self.parent = {}

    def root(self, p):
        first = self.parent.setdefault(p, p)
        if first != p:
            self.parent[p] = self.root(first)
        return self.parent[p]

    def join(self, a, b):
        self.parent[self.root(a)] = self.root(b)


class Logic:
    def __init__(self):
        self.gates = []
        self.registers = {}
        self.ports = {}
        self.constants = {}

    def add(self, typ, name, pins):
        if typ in {"VCC", "GND"}:
            self.constants[pins["1"]] = int(typ == "VCC")
        elif typ in {"7474", "74175", "74161"}:
            self.registers[name] = pins
        elif typ == "74138":
            inputs = [pins[k] for k in ("A", "B", "C", "G1", "G2AN", "G2BN")]
            for i in range(8):
                self.gates.append(("Y" + str(i), inputs, pins[f"Y{i}N"]))
        else:
            self.gates.append((typ, [v for k, v in pins.items() if k != "OUT"], pins["OUT"]))

    def prepare(self):
        available = set(self.constants) | {self.ports[k] for k in ("Morse_In", "CLK", "RST_N")}
        for device, bits in {"RX_FF": ["1Q"], "STATE_FF": ["1Q", "2Q", "3Q"],
                             "PRESS_COUNT": ["QC"], "PAUSE_COUNT": ["QD"]}.items():
            available.update(self.registers[device][p] for p in bits)
        ordered, pending = [], self.gates[:]
        while pending:
            ready = [g for g in pending if set(g[1]) <= available]
            require(ready, f"Floating input / combinational cycle: {pending[:4]}")
            ordered.extend(ready)
            available.update(g[2] for g in ready)
            pending = [g for g in pending if g not in ready]
        self.gates = ordered

    def settle(self, state, prev, press, pause, key, rst, clk):
        v = self.constants.copy()
        for k, bit in (("Morse_In", key), ("RST_N", rst), ("CLK", clk)):
            v[self.ports[k]] = bit
        for device, pin, bit in (("RX_FF", "1Q", prev), ("PRESS_COUNT", "QC", press >> 2 & 1),
                                 ("PAUSE_COUNT", "QD", pause >> 3 & 1)):
            v[self.registers[device][pin]] = bit
        f = self.registers["STATE_FF"]
        for i in range(3):
            v[f[f"{i+1}Q"]] = (state >> i) & 1
        for typ, ins, out in self.gates:
            bits = [v[x] for x in ins]
            if typ == "NOT":
                val = not bits[0]
            elif typ.startswith("AND"):
                val = all(bits)
            elif typ.startswith("OR"):
                val = any(bits)
            elif typ.startswith("Y"):
                a,b,c,g1,g2a,g2b = bits
                val = not (g1 and not g2a and not g2b and a+2*b+4*c == int(typ[1]))
            else:
                raise ValueError(typ)
            v[out] = int(val)
        return v

    def observe(self, v):
        return {k: v[n] for k,n in self.ports.items() if k not in {"Morse_In", "RST_N", "CLK"}}

    def advance(self, regs, key, rst, clk, rising):
        state, prev, press, pause = regs
        f, rx = self.registers["STATE_FF"], self.registers["RX_FF"]
        def clear_async():
            nonlocal state, press, pause
            v = self.settle(state, prev, press, pause, key, rst, clk)
            if not v[f["CLRN"]]:
                state = 0
            if not v[self.registers["PRESS_COUNT"]["CLRN"]]:
                press = 0
            if not v[self.registers["PAUSE_COUNT"]["CLRN"]]:
                pause = 0
        clear_async()
        if rising:
            v = self.settle(state, prev, press, pause, key, rst, clk)
            def count(name, old):
                p = self.registers[name]
                if not v[p["CLRN"]]:
                    return 0
                if not v[p["LDN"]]:
                    return sum(v[p[bit]] << i for i,bit in enumerate("ABCD"))
                return (old + (v[p["ENP"]] & v[p["ENT"]])) & 15
            state = sum(v[f[f"{i+1}D"]] << i for i in range(3)) if v[f["CLRN"]] else 0
            prev = v[rx["1D"]]
            press, pause = count("PRESS_COUNT", press), count("PAUSE_COUNT", pause)
            clear_async()
        return state, prev, press, pause


def read_bdf(path):
    data = path.read_text("utf-8")
    graph, blocks = Groups(), re.findall(r"(?ms)^\((symbol|pin|connector)\s(.*?)^\)", data)
    def point(match, origin=(0,0)):
        return tuple(int(x)+off for x,off in zip(match, origin))
    def anchor(block):
        return tuple(map(int, re.search(r"\(rect (\d+) (\d+) ", block).groups()))
    for kind,b in blocks:
        if kind == "connector":
            a,c = [point(m) for m in POS.findall(b)]
            graph.join(a,c)
            label = re.search(r'\(text "([^"]+)"', b)
            if label:
                graph.join(a, label[1])
    l = Logic()
    for kind,b in blocks:
        if kind == "connector":
            continue
        typ, name = re.findall(r'(?m)^\t\(text "([^"]+)"', b)[:2]
        if kind == "pin":
            l.ports[name] = graph.root(point(POS.search(b).groups(), anchor(b)))
        else:
            ports = {}
            for x,y,p in re.findall(r'\(port\s+\(pt (\d+) (\d+)\)\s+\((?:input|output)\)\s+\(text "([^"]+)"', b):
                ports[p] = graph.root(point((x,y), anchor(b)))
            l.add(typ, name, ports)
    l.prepare()
    return l


def read_model():
    src = "const fs=require('fs'),vm=require('vm'),ctx={window:{}};" \
          "vm.runInNewContext(fs.readFileSync(process.argv[1],'utf8'),ctx);" \
          "process.stdout.write(JSON.stringify(ctx.window.SIX_MODEL));"
    proc = subprocess.run(["node", "-e", src, str(DIST/"six-model.js")], check=True, stdout=subprocess.PIPE)
    return json.loads(proc.stdout)


def logic_from_model(model):
    l = Logic()
    l.constants = {"GND": 0, "VCC": 1}
    l.ports = {p: n for p,n in (("Morse_In","MORSE_RAW"), ("RST_N","RST_N"), ("CLK","CLK_4HZ"),
                ("LED_N","S6"), ("LED_C","S7"), *((n,n) for n in ("Q0","Q1","Q2","PULSE","X1","X0")))}
    ics = [p for p in model["parts"] if p.get("legacyId") in set(REG) or p.get("part") in OUTPUTS]
    expected = {"7414":1, "7404":3, "7432":10, "7408":5, "7474":1, "74161":2, "74175":1, "74138":1}
    require(Counter(p["part"] for p in ics) == expected, "IC count / part family changed")
    drivers,loads = defaultdict(list), defaultdict(list)
    nc = 0
    for u in ics:
        typ, identifier = u["part"], u["legacyId"]
        require(("HC" if typ == "7414" else "LS") in u["fam"], f"{identifier} family")
        pins = {int(p["label"]):p["net"] for p in u["pins"]}
        size = 16 if typ in {"74161","74175","74138"} else 14
        require(set(pins) == set(range(1,size+1)), f"{identifier} DIP pins")
        require(pins[size]=="VCC" and pins[size//2]=="GND", f"{identifier} supply pins")
        for i,n in pins.items():
            if i in {size, size//2}:
                continue
            if i in OUTPUTS[typ]:
                if not n or n.startswith("NC"):
                    pins[i] = f"NC/{identifier}/{i}"
                    nc += 1
                else:
                    drivers[n].append((typ,i))
            else:
                require(n and not n.startswith("NC"), f"{identifier}.{i} floating input")
                loads[n].append((typ,i))
        if typ in PINOUT:
            l.add(typ,REG[identifier], dict(zip(PINOUT[typ].split(),(pins[i] for i in range(1,size+1)))))
        elif typ in {"7404","7414"}:
            for a,c in [(1,2),(3,4),(5,6),(9,8),(11,10),(13,12)]:
                l.add("NOT","",{"IN":pins[a], "OUT":pins[c]})
        else:
            for a,b,c in [(1,2,3),(4,5,6),(9,10,8),(12,13,11)]:
                l.add("AND2" if typ=="7408" else "OR2","",{"IN1":pins[a],"IN2":pins[b],"OUT":pins[c]})
    for n in set(drivers) | set(loads):
        require(len(drivers[n]) == int(n not in {"VCC","GND","RST_N","MORSE_RAW","CLK_4HZ"}),
                f"{n} driven by {drivers[n]}")
    l.prepare()
    return l, loads, drivers, nc


def check_registers(logic):
    v = logic.settle(0,0,0,0,0,1,0)
    rx = logic.registers["RX_FF"]
    for name, port in [("PRESS_COUNT","CLK"),("PAUSE_COUNT","CLK"),("STATE_FF","CLK"),("RX_FF","1CLK")]:
        require(logic.registers[name][port] == logic.ports["CLK"], name+" clock net")
    require(logic.registers["STATE_FF"]["CLRN"] == logic.ports["RST_N"], "175 asynchronous clear")
    require(all(rx[p] in logic.constants and v[rx[p]]==1 for p in
                ("1PRN","1CLRN","2PRN","2CLRN","2D","2CLK")), "7474 control pins")
    for name in ("PRESS_COUNT", "PAUSE_COUNT"):
        p = logic.registers[name]
        require(p["LDN"] in logic.constants and v[p["LDN"]]==1, name+" load disable")
        require(all(p[z] in logic.constants and v[p[z]]==0 for z in "ABCD"), name+" parallel inputs")
    fourth = logic.registers["STATE_FF"]["4D"]
    require(fourth in logic.constants and v[fourth]==0, "175 fourth D")


def exercise(bdf, actual):
    seen = set()
    for l in (bdf, actual):
        check_registers(l)
    for q in range(8):
        for prev in (0,1):
            for raw in (0,1):
                for press in (0,4):
                    for pause in (0,8):
                        regs = (q,prev,press,pause)
                        a,b = [l.settle(*regs,raw,1,0) for l in (bdf, actual)]
                        ref, observed = bdf.observe(a), actual.observe(b)
                        require(ref == observed, f"{regs}/{raw}: BDF {ref} vs DIP {observed}")
                        x = (ref["X1"]<<1) | ref["X0"]
                        for l,v in [(bdf,a),(actual,b)]:
                            ff = l.registers["STATE_FF"]
                            d = sum(v[ff[f"{i+1}D"]] << i for i in range(3))
                            require(d == TABLE[q][x], f"S{q}, X={x} gives S{d}")
                        require(b["Y6N"] == 1-ref["LED_N"] and b["Y7N"] == 1-ref["LED_C"], "LED polarity")
                        seen.add((q,x))
    require(len(seen)==32,"Missing state/symbol combinations")


def replay_vcd(logic, path):
    text = path.read_text("utf-8")
    head, dump = text.split("$enddefinitions $end")
    symbols = {code:name for code,name in re.findall(r"\$var \w+ 1 (\S+) (\S+) \$end", head.split("$scope module i1")[0])}
    io, clk, regs, count, edges = {}, 0, (0,0,0,0), 0, 0
    for stamp,block in re.findall(r"(?ms)^#(\d+)\s*(.*?)(?=^#\d+|\Z)",dump):
        for val,code in re.findall(r"(?m)^([01xz])([^\s]+)\s*$",block):
            if code in symbols:
                require(val in "01", f"Unknown reference top pin {symbols[code]} at {stamp}")
                io[symbols[code]] = int(val)
        rising = clk==0 and io["CLK"]==1
        edges += rising
        clk = io["CLK"]
        args = (io["Morse_In"],io["RST_N"],clk)
        regs = logic.advance(regs,*args,rising)
        outputs = logic.observe(logic.settle(*regs,*args))
        for p,bit in outputs.items():
            require(io[p]==bit, f"VCD t={stamp} ps, {p} expected {io[p]} got {bit}")
        count += 1
    return {"settled_samples":count, "rising_edges":edges, "outputs_per_sample":len(outputs)}


def check_contacts(model):
    graph, used, tags = Groups(), {}, defaultdict(set)
    boards = {b["id"]:(b["x"],b["z"]) for b in model["boards"]}
    parts = {p["id"]:p for p in model["parts"]}
    rows = dict(zip("jihgfedcba",[5,6,7,8,9,12,13,14,15,16]))
    rows.update({"top-":1,"top+":2,"bot-":19,"bot+":20})
    for part in parts.values():
        if part["kind"]=="ic":
            pins=part["pins"]
            size=len(pins)
            require(re.fullmatch(r"[LR][1234] e\d+",pins[0]["hole"]) and
                    pins[0]["x"]==pins[-1]["x"] and pins[0]["z"]>pins[-1]["z"]
                    and pins[size//2-1]["x"]>pins[0]["x"],f"Notch / pin 1 on {part['id']}")
    for wire in model["wires"]:
        dx=wire["from"][0]-wire["to"][0]
        dz=wire["from"][1]-wire["to"][1]
        require(dx*dx+dz*dz>=7.62**2-1e-6,f"Short socket span on {wire['id']}")
    def terminal(hole, strip, coords, net, owner, reserve=True):
        board,name = hole.split()
        if board in boards:
            m = re.fullmatch(r"([a-j]|(?:top|bot)[+-])(\d+)",name)
            require(m, f"Invalid hole {hole}")
            row,col = m[1],int(m[2])
            ox,oz = boards[board]
            if len(row)==1:
                require(1<=col<=63,hole)
                metal = ("a-e" if row in "abcde" else "f-j") + str(col)
            else:
                require(3<=col<=61 and (col-3)%6<5,hole)
                metal = row + ("L" if col<32 else "R")
            expected = [round(ox+(col+1)*2.54,2),round(oz+rows[row]*2.54,2)]
            require(list(coords)==expected and strip==f"{board}/{metal}", f"{owner} pad {hole}")
        if reserve:
            require(hole not in used, f"{owner} and {used.get(hole)} share {hole}")
            used[hole] = owner
        tags[strip].add(owner if net=="NC" else net)
    for p in parts.values():
        for pin in p["pins"]:
            terminal(pin["hole"],pin["strip"],(pin["x"],pin["z"]),pin["net"],p["id"]+"."+pin["label"],p["kind"]!="module")
    for w in model["wires"]:
        for side in ("from","to"):
            terminal(w[side+"Label"],w[side+"Strip"],w[side],w["net"],w["id"])
        graph.join(w["fromStrip"],w["toStrip"])
    for a,b in model["links"]:
        graph.join(a,b)
    actual, expected = defaultdict(set),defaultdict(set)
    for strip,names in tags.items():
        root = graph.root(strip)
        actual[root].update(names)
        for n in names:
            expected[n].add(root)
    require(all(len(v)==1 for v in actual.values()), f"Shorted groups: {[n for n in actual.values() if len(n)>1]}")
    require(all(len(v)==1 for v in expected.values()), f"Open nets: {[n for n,v in expected.items() if len(v)>1]}")
    def check_pins(id_, values, label=None):
        p = parts[id_]
        require({pin["label"]:pin["net"] for pin in p["pins"]}==values, f"Passive/connector polarity {id_}")
        require(label is None or p["label"]==label,f"{id_} value")
    for id_,net,supply in [("R-M","MORSE_RAW","GND"),("R-RST","RST_N","VCC")]:
        check_pins(id_,{"1":net,"2":supply},"10 kΩ")
    check_pins("C-M",{"1":"MORSE_RAW","2":"GND"},"100 nF")
    check_pins("C-IN",{"+":"VCC","−":"GND"},"100 µF")
    check_pins("STM32",{"5V":"VCC","GND":"GND","PA8":"CLK_4HZ"})
    check_pins("USB",{"VBUS1":"VCC","VBUS2":"VCC","GND1":"GND","GND2":"GND"})
    for id_,at_rest,signal in [("MORSE","VCC","MORSE_RAW"),("RST","GND","RST_N")]:
        check_pins(id_,{"1e":at_rest,"1f":at_rest,"2e":signal,"2f":signal})
    for letter, output in [("N","Y6N"),("C","Y7N")]:
        check_pins("R-"+letter, {"1":"VCC","2":"ANODE_"+letter},"1.5 kΩ")
        check_pins("LED-"+letter, {"A":"ANODE_"+letter,"K":output})
    require({p["id"] for p in parts.values() if p["kind"]=="capacitor"} == {"C-M","C-IN"}, "Capacitor inventory")
    for p in parts.values():
        if p["kind"] == "ic":
            pin_count = len(p["pins"])
            for number, net, source in [(pin_count,"VCC","USB VBUS2"),(pin_count//2,"GND","USB GND2")]:
                pad = next(pin for pin in p["pins"] if pin["label"] == str(number))
                require(pad["net"] == net and graph.root(pad["strip"]) == graph.root(source),
                        f"{p['id']} pin {number} must reach {source}")
    return {"wires":len(model["wires"]),"occupied_holes_and_module_pads":len(used),"nets_including_supply_and_passives":sum(not n.split(".")[-1].isdigit() for n in expected)}


def check_loads(loads, drivers):
    # TI SN74LS161A data sheet p15 gives double loads on CLK, ENT, LOAD.
    # SN74LS74A p5 gives double loads on PRE and CLR. Evaluate signal nets
    # against the commercial LS data sheets' 0.4 mA source / 8 mA sink limits.
    result = {}
    for net, inputs in loads.items():
        if net in {"VCC","GND","MORSE_RAW","RST_N"}:
            continue
        high,low = 0.0,0.0
        for typ,pin in inputs:
            if typ=="7414":
                require(net=="NOT_MORSE" and drivers[net][0][0]=="7414","Invalid 5V HC signal source")
                high += .001
                low += .001
            else:
                double = typ=="74161" and pin in {2,9,10} or typ=="7474" and pin in {1,4,10,13}
                high += .04 if double else .02
                low += .8 if double else .4
        if net in {"Y6N","Y7N"}:
            # 5.25 V, 1.5k (-5%), ignore both LED and gate drops to bound sink.
            low += 5.25/(1.5*.95)
        if net == "CLK_4HZ":
            high_limit,low_limit = 8,8
        elif drivers[net][0][0]=="7414":
            high_limit,low_limit = 4,4
        else:
            high_limit,low_limit = .4,8
        require(high<=high_limit and low<=low_limit, f"Overloaded {net}: {high}/{low} mA")
        result[net] = {"inputs":len(inputs),"high_mA":round(high,3),"low_mA":round(low,3)}
    require(loads["RST_N"]==[("74175",1)],"RESET must only clear state")
    require(loads["MORSE_RAW"]==[("7414",1)],"Raw Morse must only feed HC Schmitt input")
    return {k:result[k] for k in dict.fromkeys(["CLK_4HZ","Y6N","Y7N",max(result,key=lambda n:result[n]["inputs"])])}


def check_sequences(logic):
    state=(0,0,0,0)
    def ticks(key,count,rst=1):
        nonlocal state
        for _ in range(count):
            state=logic.advance(state,key,rst,1,True)
    ticks(0,9,0)
    for text,expected in [("-.",6),("-.-.",7),("-.-.",7),("-.",6),(".",0),("-..",0),("-",0)]:
        for char in text:
            ticks(1,5 if char=="-" else 2)
            ticks(0,2)
        ticks(0,8)
        require(state[0]==expected,f"{text} end got {state}")
    check = []
    for held in (0,1,2,3,4,5,12):
        state=(0,0,0,0)
        ticks(1,held)
        state=logic.advance(state,0,1,0,False)
        out=logic.observe(logic.settle(*state,0,1,0))
        code=out["X1"]*2+out["X0"]
        require(code==(0 if held==0 else 1 if held<4 else 2),f"Press length {held} gives {code}")
        check.append(code)
    state=(2,0,0,0)
    ticks(0,7)
    require(state[0]==2 and state[3]==7,"Short gap")
    ticks(0,1)
    require(state[0]==2 and state[3]==8,"END becomes valid after edge 8")
    ticks(0,1)
    require(state[0]==6,"END sampled on edge 9")
    require(logic.advance(state,0,0,0,False)[0]==0,"Asynchronous reset without clock")
    codes = ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..".split()
    for continuous in (False, True):
        state=(0,0,0,0)
        for letter,code in zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ", codes):
            if not continuous:
                state=(0,0,0,0)
            for i,mark in enumerate(code):
                ticks(1,4 if mark=="-" else 2)
                if i+1<len(code):
                    ticks(0,2)
            ticks(0,10)
            require(state[3]==8 and state[0]=={"N":6,"C":7}.get(letter,0), f"{letter} {continuous} {state}")
    return {"sequence_trials":7,"alphabet_individual":26,"alphabet_continuous":26,"press_boundary_codes":check,"pause_assert_edge":8,"state_accept_edge":9}


def main():
    bdf_path = DIST/"LAGUS3.bdf"
    bdf = read_bdf(bdf_path)
    model = read_model()
    contacts = check_contacts(model)
    actual, loads, drivers, nc = logic_from_model(model)
    exercise(bdf, actual)
    vcd = replay_vcd(actual, DIST/"LAGUS3.msim.vcd")
    print(json.dumps({"bdf_sha256":hashlib.sha256(bdf_path.read_bytes()).hexdigest(),
                      "truth_rows":32, "digital_snapshots":128,"unused_DIP_outputs":nc,
                      "contacts":contacts,"loads":check_loads(loads,drivers),
                      "timing":check_sequences(actual),"vcd":vcd}, indent=2))


if __name__ == "__main__":
    main()
