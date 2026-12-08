"""Generate the six-board socket layout from the gate-to-package pin map."""
from collections import defaultdict
from itertools import combinations
from pathlib import Path
import csv
import json
import math

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT/"dist" if (ROOT/"dist").is_dir() else ROOT
PITCH = 2.54
ROWS = dict(zip("jihgfedcba", [5,6,7,8,9,12,13,14,15,16]))
ROWS.update({"top-":1, "top+":2, "bot-":19, "bot+":20})
RAIL = [3+g*6+i for g in range(10) for i in range(5)]
boards = [{"id":f"{side}{r+1}","x":c*165.1,"z":round(r*55.88,2)}
          for c,side in enumerate("LR") for r in range(3)]
origins = {b["id"]:(b["x"],b["z"]) for b in boards}
holes = {}
strips = defaultdict(list)
nets = defaultdict(set)
used = set()
parts = []
fixed_links = []
external = {}
wires = []

def normal_hole(board,row,col):
    x,z = origins[board]
    strip = f"{board}/{row}{'L' if col<32 else 'R'}" if len(row)>1 else f"{board}/{'a-e' if row in 'abcde' else 'f-j'}{col}"
    name = f"{board} {row}{col}"
    h=dict(x=round(x+(col+1)*PITCH,2),z=round(z+ROWS[row]*PITCH,2),hole=name,strip=strip,board=board,row=row,col=col)
    holes[name]=h
    strips[strip].append(name)

for board in origins:
    for row in ROWS:
        for col in (RAIL if len(row)>1 else range(1,64)):
            normal_hole(board,row,col)

def hole(board,row,col):
    return holes[f"{board} {row}{col}"]

def pin(label,h,net):
    key=h["hole"]
    assert key not in used,key
    used.add(key)
    if net!="NC": nets[net].add(h["strip"])
    return dict(label=str(label),x=h["x"],z=h["z"],net=net,strip=h["strip"],hole=key)

def body(ident,board,label,kind,pins,box,height,**extra):
    x1,z1,x2,z2=box
    parts.append(dict(id=ident,board=board,label=label,kind=kind,pins=pins,x1=round(x1,2),z1=round(z1,2),x2=round(x2,2),z2=round(z2,2),height=height,**extra))

def pair_body(ident,board,label,kind,pins,width=1.5):
    a,b=pins
    cx,cz=(a["x"]+b["x"])/2,(a["z"]+b["z"])/2
    dx,dz=width,width
    height=3.5
    if kind=="resistor":
        dx,dz=(3.2,1.3) if abs(a["x"]-b["x"])>abs(a["z"]-b["z"]) else (1.3,3.2)
    elif kind=="led":
        dx=dz=2.8
        height=9
    elif ident=="C-IN":
        dx=dz=2.5
        height=12
    elif kind=="capacitor":
        dx,dz=2.0,1.3
        height=5
    body(ident,board,label,kind,pins,[cx-dx,cz-dz,cx+dx,cz+dz],height)

records=json.loads((ROOT/'tools/six-pins.json').read_text())
assignment={}
for idx,(old,role,part,netlist) in enumerate(records):
    board=boards[idx//4]["id"]
    slot=idx%4+1
    ident=f"{board}-U{slot}"
    assignment[old]=ident
    # L1 and L3 reserve the right-hand columns for switches and LEDs.
    # On the other boards the two outside DIP edges are ~15.5 mm from the case.
    columns = (3,15,27,39) if board in ("L1","L3") else (6,21,36,51)
    col = columns[slot-1]
    half=len(netlist)//2
    pins=[]
    for n,net in enumerate(netlist,1):
        row='e' if n<=half else 'f'
        h=hole(board,row,col+(n-1 if n<=half else 2*half-n))
        pins.append(pin(n,h,net))
    fam='74HC' if part=='7414' else '74LS'
    label=fam+part[2:]+('A' if part in ('74161','7474') else '')+'N'
    a,b=pins[0],pins[half-1]
    body(ident,board,label,"ic",pins,[a['x']-2.25,a['z']-7.2,b['x']+2.25,a['z']-.42],4,part=part,legacyId=old,fam=fam,role=role)

board='L1'
for ident,col,nets_ab in [('MORSE',50,('VCC','MORSE_RAW')),('RST',57,('GND','RST_N'))]:
    pp=[]
    for dc,net in enumerate(nets_ab):
        pair=[pin(f"{dc+1}{r}",hole(board,r,col+dc*2),net) for r in ('f','e')]
        pp.extend(pair)
        fixed_links.append([p['strip'] for p in pair])
    body(ident,board,ident,'button',pp,[pp[0]['x']-.6,pp[0]['z']+.8,pp[-1]['x']+.6,pp[-1]['z']-.8],4)
for ident,col,net,rail,power in [('R-M',52,'MORSE_RAW','top-','GND'),('R-RST',59,'RST_N','top+','VCC')]:
    dest=min(RAIL,key=lambda c:abs(c-col) if hole(board,rail,c)['hole'] not in used else 999)
    pp=[pin(1,hole(board,'j',col),net),pin(2,hole(board,rail,dest),power)]
    pair_body(ident,board,'10 kΩ','resistor',pp)
pp=[pin(1,hole(board,'a',52),'MORSE_RAW'),pin(2,hole(board,'bot-',52),'GND')]
pair_body('C-M',board,'100 nF','capacitor',pp)
pp=[pin('+',hole(board,'top+',6),'VCC'),pin('−',hole(board,'top-',6),'GND')]
pair_body('C-IN',board,'100 µF','capacitor',pp,1.9)

for letter,col,net in [('N',52,'Y6N'),('C',58,'Y7N')]:
    ident='LED-'+letter
    middle='ANODE_'+letter
    r=[pin(1,hole('L3','top+',col),'VCC'),pin(2,hole('L3','j',col),middle)]
    pair_body('R-'+letter,'L3','1.5 kΩ','resistor',r)
    led=[pin('A',hole('L3','h',col),middle),pin('K',hole('L3','h',col+1),net)]
    pair_body(ident,'L3',ident,'led',led,2.25)

# Terminations at the Blue Pill and the USB power breakout. Header row is
# on the near side, port facing left. Duplicate breakout pads share copper.
def ext_device(board,label,coords,box):
    pp=[]
    for name,x,z,net in coords:
        key=f'{board} {name}'
        h=dict(x=x,z=z,hole=key,strip=key,board=board)
        holes[key]=h
        strips[key].append(key)
        nets[net].add(key)
        external[key]=net
        pp.append(dict(label=name,x=x,z=z,hole=key,strip=key,net=net))
    body(board,board,label,'module',pp,box,5)
ext_device('STM32','Blue Pill · USB ←',[('PA8',-49.53,17.78,'CLK_4HZ'),('5V',-16.51,17.78,'VCC'),('GND',-13.97,17.78,'GND')],[-63,-23,-10,0])
ext_device('USB','USB 5 V',[('VBUS1',-48.26,45.72,'VCC'),('GND1',-45.72,45.72,'GND'),('VBUS2',-35.56,45.72,'VCC'),('GND2',-33.02,45.72,'GND')],[-51,48,-30,61])
fixed_links.extend([['USB VBUS1','USB VBUS2'],['USB GND1','USB GND2']])

# Use only rail halves carrying a load. Supply feeds and common strips are
# single conductors. Split rail halves remain distinct until explicitly wired.
for b in boards:
    for c in (5,45):
        nets['VCC'].add(hole(b['id'],'top+',c)['strip'])
        nets['GND'].add(hole(b['id'],'top-',c)['strip'])
obstacles=[{k:p[k] for k in ('id','x1','x2','z1','z2','height')} for p in parts]
# A wire leg cannot occupy the same point as the bent lead of a component.
lead_spans=[]
for part in parts:
    for pad in part['pins']:
        x,z=pad['x'],pad['z']
        end_x=max(part['x1'],min(x,part['x2']))
        end_z=max(part['z1'],min(z,part['z2']))
        lead_spans.append((x,z,end_x,end_z,pad['hole']))
for name,x in [('PA8',-49.53),('5V',-16.51),('GND',-13.97)]:
    obstacles.append(dict(id='socket-'+name,x1=x-1.22,x2=x+1.22,z1=.1,z2=16.4,height=3.0))
def accessible(h):
    x,z=h['x'],h['z']
    if any(p['x1']-.76<=x<=p['x2']+.76 and p['z1']-.76<=z<=p['z2']+.76 for p in obstacles):
        return False
    for x1,z1,x2,z2,pad in lead_spans:
        if h['hole']==pad and h['hole'] in external:
            continue
        dx,dz=x2-x1,z2-z1
        t=max(0,min(1,((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz))) if dx or dz else 0
        if math.hypot(x-x1-t*dx,z-z1-t*dz)<.95:
            return False
    return True
free={s:[holes[n] for n in items if n not in used and accessible(holes[n])] for s,items in strips.items()}
assert all(len(set.intersection(n1,n2))==0 for n1,n2 in combinations(nets.values(),2))
def join(a,b,net):
    kind='power' if net in ('VCC','GND') else ('clock' if net=='CLK_4HZ' else 'signal')
    if a['board']=='USB' or b['board']=='USB':kind='supply'
    elif a.get('row','').startswith(('top','bot')) and b.get('row','').startswith(('top','bot')):kind='rail'
    wires.append(dict(id=f'W{len(wires)+1}',net=net,kind=kind,fromLabel=a['hole'],toLabel=b['hole'],fromStrip=a['strip'],toStrip=b['strip'],fromBoard=a['board'],toBoard=b['board'],**{'from':[a['x'],a['z']],'to':[b['x'],b['z']]}))
    for h in (a,b): free[h['strip']].remove(h)

# Reuse the approved socket pairs when rebuilding an assembly with a cut list.
# Fresh layouts without a cut list still use the socket allocator below.
cut_list = DIST / 'LAGUS3-six-wire-cuts.csv'
if cut_list.exists():
    with cut_list.open(encoding='utf-8-sig', newline='') as source:
        for record in csv.DictReader(source):
            net = record['เน็ต']
            a = holes[record['จุดเสียบ A']]
            b = holes[record['จุดเสียบ B']]
            assert a['strip'] in nets[net] and b['strip'] in nets[net], record['สาย']
            join(a,b,net)
            assert wires[-1]['id'] == record['สาย'], record['สาย']
else:
    for net,ss in sorted(nets.items(),key=lambda item:(item[0] not in ('VCC','GND'),item[0])):
        parent={s:s for s in ss}
        def root(s):
            while s!=parent[s]:
                parent[s]=parent[parent[s]]
                s=parent[s]
            return s
        def merge(a,b):parent[root(a)]=root(b)
        for a,b in fixed_links:
            if a in ss:merge(a,b)
        if net in ('GND','VCC'):
            lab='GND' if net=='GND' else 'VBUS'
            a=holes[f'USB {lab}1']; b=holes['STM32 '+('GND' if net=='GND' else '5V')]
            join(a,b,net)
            merge(a['strip'],b['strip'])
            a=holes[f'USB {lab}2']; rail='top-' if net=='GND' else 'top+'
            target=hole('L1',rail,4 if net=='GND' else 3)
            b=min(free[target['strip']],key=lambda h:abs(h['x']-target['x']))
            join(a,b,net)
            merge(a['strip'],b['strip'])
        # Candidate edges use real free sockets; preference for short same-board links.
        edges=[]
        for a,b in combinations(sorted(ss),2):
            for h in free[a]:
                for j in free[b]:
                    d=abs(h['x']-j['x'])+abs(h['z']-j['z'])+(45 if h['board']!=j['board'] else 0)
                    span=math.hypot(h['x']-j['x'],h['z']-j['z'])
                    # Use a longer socket on the same copper strip before accepting tight folds.
                    tight=900 if span < 2*PITCH-.01 else 90 if span < 3*PITCH-.01 else 0
                    turns=0 if h['x']==j['x'] or h['z']==j['z'] else 4
                    clearance=sum(3 for pad in (h,j) if pad.get('row') in ('g','d'))
                    edges.append((round(d+tight+turns+clearance,2),h['hole'],j['hole']))
        for _,u,v in sorted(edges):
            a,b=holes[u],holes[v]
            if root(a['strip'])==root(b['strip']) or a not in free[a['strip']] or b not in free[b['strip']]:continue
            join(a,b,net)
            merge(a['strip'],b['strip'])
        assert len({root(s) for s in ss})==1,(net,[s for s in ss if not free[s]])
# Check electrical copper reuse independently of geometric path planning.
assert len({str(pt) for w in wires for pt in [w['from'],w['to']]})==2*len(wires)
model=dict(geometry=dict(pitch=PITCH,width=165,depth=55,firstColumnX=2*PITCH,columns=63,railColumns=RAIL,rows={k:round(v*PITCH,2) for k,v in ROWS.items()}),boards=boards,parts=parts,links=fixed_links,obstacles=obstacles,wires=wires,routeBounds=dict(x1=-69,z1=-5,x2=332,z2=168))
(DIST/'six-model.js').write_text('window.SIX_MODEL = '+json.dumps(model,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
print('wires',len(wires),'cross-board',sum(w['fromBoard'] in origins and w['toBoard'] in origins and w['fromBoard']!=w['toBoard'] for w in wires))
