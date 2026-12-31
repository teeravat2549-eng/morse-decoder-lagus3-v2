"""Independent sockets-to-net check, using physical holes, not wired net names for connectivity.
Python 3.10+. Usage: py -3 -B tools/verify-strips.py [--write].
The pin functions are for the N (PDIP) top views; manufacturer references are included below.
The board has four electrically separate half-rail pairs and two isolated letter banks.
"""
import csv, io, itertools, json, math, re, sys
from collections import defaultdict,Counter
from pathlib import Path
from hashlib import sha256

root=Path(__file__).resolve().parents[1]
def load(f):return json.JSONDecoder().raw_decode((root/f).read_text('utf-8-sig').split('=',1)[1].lstrip())[0]
def readcsv(n):
    with (root/n).open(encoding='utf-8-sig',newline='') as fd:return list(csv.reader(fd))
# Top view, number 1 below the notch on the left.
INV='1A 1Y 2A 2Y 3A 3Y GND 4Y 4A 5Y 5A 6Y 6A VCC'
D2='1A 1B 1Y 2A 2B 2Y GND 3Y 3A 3B 4Y 4A 4B VCC'
roles={
 '74HC14N':INV,'74LS04N':INV,'74LS32N':D2,'74LS08N':D2,
 '74LS11N':'1A 1B 2A 2B 2C 2Y GND 3Y 3A 3B 3C 1Y 1C VCC',
 '74LS138N':'A B C G2AN G2BN G1 Y7N GND Y6N Y5N Y4N Y3N Y2N Y1N Y0N VCC',
 '74LS175N':'CLRN 1Q 1QN 1D 2D 2QN 2Q GND CLK 3Q 3QN 3D 4D 4QN 4Q VCC',
 '74LS161AN':'CLRN CLK A B C D ENP GND LDN ENT QD QC QB QA RCO VCC',
 '74LS74AN':'1CLRN 1D 1CLK 1PRN 1Q 1QN GND 2QN 2Q 2PRN 2CLK 2D 2CLRN VCC',
}
rows={**dict(zip('jihgfedcba',[5,6,7,8,9,12,13,14,15,16])),'top-':1,'top+':2,'bot-':19,'bot+':20}
rail={c for c in range(3,62) if c%6!=2}
assert len(rail)==50
board={t+str(n+1):[65*x,22*n] for x,t in enumerate('LR') for n in range(4)}
pads={}
for b,(x,z) in board.items():
    for row,y in rows.items():
        for col in (rail if len(row)>1 else range(1,64)):
            strip=row+('L' if col<=31 else 'R') if len(row)>1 else ('a-e' if row in 'abcde' else 'f-j')+str(col)
            pads[b+' '+row+str(col)]=(b+'/'+strip,[(x+col+1)*2.54,(z+y)*2.54])
assert len(pads)==6640
def socket(name,strip,pos):
    key,p=pads[name]
    assert key==strip and math.dist(p,pos)<1e-4,(name,strip,pos,p)
    return key
# Only shorts that exist with Morse and RST physically released.
closed=[('L1 f'+x,'L1 e'+x) for x in ['50','52','57','59']]+[('USB GND1','USB GND2'),('USB VBUS1','USB VBUS2')]
m,paths=load('eight-model.js'),load('eight-paths.js')
pins=readcsv('QD-pins.csv')[1:]
byrow={(r[0],r[2]):r for r in pins}
bom={r[0]:r for r in readcsv('QD-BOM.csv')[1:]}
# qd-pins.json identifies the gate set by its original (pre-repack) slot.
# Resolve by unique function and check the old ID independently of the current board ID.
ref={role:(chip,typ,nets) for chip,role,typ,nets in json.loads((root/'tools/qd-pins.json').read_text('utf-8-sig'))}
parts={u['id']:u for u in m['parts']}
assert {b['id'] for b in m['boards']}==set(board)
ic={d:u for d,u in parts.items() if u['kind']=='ic'}
assert {u['role'] for u in ic.values()}==set(ref) and len(ref)==len(ic)==24 and len(byrow)==len(pins)==344
assert Counter(u['board'] for u in ic.values())=={b:3 for b in board}
for code in roles:
    items=[d for d,u in ic.items() if u['label']==code]
    assert int(bom[code][1])==len(items) and set(bom[code][3].split())==set(items)
net_pins,strip_pins=defaultdict(list),defaultdict(list)
used,drivers,empty,feeds=set(),defaultdict(list),[],{}
for d,u in parts.items():
    if d in ic:
        code=u['label']
        lut=roles[code].split()
        old_id,typ,nets=ref[u['role']]
        assert old_id==u['legacyId'],d
        assert typ==u['part'] and len(nets)==len(lut)==len(u['pins'])
        count=len(lut)
        first=int(u['pins'][0]['hole'].split(' e')[-1])
    for i,p in enumerate(u['pins'],1):
        hole,key,net=p['hole'],p['strip'],p['net']
        if d in ic:
            role=lut[i-1]
            assert p['label']==str(i) and nets[i-1]==net,(d,i,net,nets[i-1])
            row,col=('e',first+i-1) if i<=count//2 else ('f',first+count-i)
            assert hole==d[:2]+' '+row+str(col),(d,i,hole)
            assert byrow[d,str(i)][1:6]==[code,str(i),hole,role,net]
            output=bool(re.fullmatch(r'(?:\dY|Y[0-7]N|\dQN?|Q[ABCD]|RCO)',role))
            if net=='NC':
                assert output,('floating input',d,i)
                empty.append(key)
            elif output:drivers[net].append(d+'.'+str(i))
            if role in ('GND','VCC'):
                assert net==role
                feeds[d+'.'+str(i)]=(key,u['board']+(' top+' if role=='VCC' else ' bot-')+str(col))
        if u['kind']=='module':
            assert hole==key and hole not in pads
            pads[hole]=(key,[p['x'],p['z']])
        else:
            assert hole not in used,hole
            used.add(hole)
        socket(hole,key,[p['x'],p['z']])
        strip_pins[key].append(d+'.'+p['label'])
        if net!='NC':net_pins[net].append(key)
assert len(feeds)==48 and all(len(dr)==1 for dr in drivers.values())
assert not set(drivers).intersection({'VCC','GND','CLK_4HZ','RST_N','MORSE_RAW'})
edges=lambda a,b:(pads[a][0],pads[b][0])
internal=[edges(*pair) for pair in closed]
assert {tuple(sorted(e)) for e in internal}=={tuple(sorted(e)) for e in m['links']}
all_edges={};bridges=[];hard=loose=0
order={r[1]:int(r[0]) for r in readcsv('QD-order.csv')[1:]}
assert set(order.values())==set(range(1,272))
detail=[]
for i,(w,p) in enumerate(zip(m['wires'],paths,strict=True),1):
    wid=w['id']
    assert wid=='W'+str(i)
    a,b=w['fromLabel'],w['toLabel']
    ka,kb=edges(a,b)
    for end,k in [('from',0),('to',-1)]:
        t=w[end+'Label']
        assert t not in used,(wid,t)
        used.add(t)
        socket(t,w[end+'Strip'],w[end])
        assert math.dist(p[k],[w[end][0],0,w[end][1]])<1e-5
    all_edges[wid]=(ka,kb)
    row={'id':wid,'net':w['net'],'A':a,'B':b,'A_devices':strip_pins[ka],'B_devices':strip_pins[kb],'step':order[wid]}
    if w.get('loose'):
        loose+=1
        row['type']='detachable'
    else:
        hard+=1
        assert all(sum(s!=t for s,t in zip(v,u))==1 for v,u in zip(p,p[1:]))
        row.update(type='22 AWG',cut_mm=round(12+sum(math.dist(v,u) for v,u in zip(p,p[1:])),3),
                bends=len(p)-2,peak_mm=max(q[1] for q in p))
        if w.get('supplyPin'):
            assert feeds.pop(w['supplyPin'])==(ka,b)
            assert len(p)==4 and p[1][0]==p[2][0] and p[1][1]==p[2][1]==.8
        if w['kind']=='rail' and ka[:-1]==kb[:-1] and set([ka[-1],kb[-1]])==set('LR'):
            bridges.append(wid)
    detail.append(row)
assert hard==266 and loose==5 and not feeds and len(used)==910
assert len(bridges)==17 and 'W16' not in bridges
assert round(sum(a.get('cut_mm',0) for a in detail),3)==16920.38
def graphic(extra,joined=()):
    link=defaultdict(set)
    for a,b in itertools.chain(internal,extra,joined):
        link[a].add(b)
        link[b].add(a)
    return link
def reach(link,s):
    seen={s}
    stack=[s]
    while stack:
        for t in link[stack.pop()]:
            if t not in seen:seen.add(t);stack.append(t)
    return seen
def check(link):
    seen={}
    for name,ends in net_pins.items():
        pts=reach(link,ends[0])
        assert set(ends)<=pts,('open',name,set(ends)-pts)
        for k in pts:
            assert k not in seen,('short',k,seen.get(k),name)
            seen[k]=name
    for k in empty:assert k not in seen and not link[k],k
    for d in detail:
        assert seen[pads[d['A']][0]]==d['net']==seen[pads[d['B']][0]],d
    assert len(net_pins)==91
    return seen
physical=check(graphic(all_edges.values()))
# Break one wire at a time. Its physical endpoints must separate on split rails.
for wid,(a,b) in all_edges.items():
    cut=graphic(edge for key,edge in all_edges.items() if key!=wid)
    assert b not in reach(cut,a),('redundant',wid)
    assert a!=b and physical[a]==physical[b]
for skip in [*({k} for k in bridges),set(bridges)]:
    actual=graphic((e for k,e in all_edges.items() if k not in skip),
        (all_edges[k] for k in skip))
    assert physical==check(actual)
# Negative controls: demonstrate a detectable fault without editing a release file.
def reject(label,f):
    try:f()
    except (AssertionError,KeyError):return label
    raise RuntimeError('failure was not detected: '+label)
wlinks=list(all_edges.values())
tests=[reject('VCC-GND',lambda:check(graphic(wlinks,[(net_pins['VCC'][0],net_pins['GND'][0])]))),
    reject('X2 open',lambda:check(graphic(v for k,v in all_edges.items() if k!='W168'))),
    reject('short to D1',lambda:check(graphic(wlinks,[(net_pins['X2'][0],net_pins['D1'][0])])))]
for record,(a,b) in zip(detail,all_edges.values()):
    record['reachable_strips']=sum(net==physical[a] for net in physical.values())
report={'revision':'X2 Round 2 / R4 A / 2026-12-31','scope':'Ideal metal strips. No hardware measurements.',
        'files':{n:sha256((root/n).read_bytes()).hexdigest() for n in ('LAGUS3.bdf','eight-model.js','eight-paths.js','LAGUS3-eight-wire-cuts.csv','QD-pins.csv','QD-order.csv')},
        'package_pinout_references':{k:'https://www.ti.com/lit/ds/symlink/sn'+k[:-1].lower()+'.pdf' for k in roles},
        'boards':8,'sockets':6640,'packages':len(ic),'IC_pins':len(pins),'unused_outputs':len(empty),
        'occupied_including_module_pads':len(used),'nets':len(net_pins),'rigid':hard,'loose':loose,
        'open_circuit_tests':len(all_edges),'deliberate_faults_detected':tests,'optional_after_continuity_test':bridges,
        'wires':detail}
out=root/'wire-verification.json'
if '--write' in sys.argv:out.write_bytes((json.dumps(report,ensure_ascii=False,indent=2)+'\n').encode('utf8'))
assert json.loads(out.read_text('utf8'))==report
print('PASS 6640 sockets, 24 ICs, 344 DIP pins, 48 straight power drops, 91 nets,',len(empty),'unused outputs')
print('PASS all 271 single-wire opens, 19 rail cases, detected faults:',tests)
