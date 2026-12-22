"""Check the actual gates in LAGUS3.bdf. Force the input boundary of the Left Box."""
import re, itertools
from pathlib import Path
T=[[int(x) for x in row] for row in ['0510','1250','2536','3450','4557','5550','6516','7517']]
import csv, hashlib, json
base=Path(__file__).resolve().parents[1]
source=base/'LAGUS3.bdf'
text=source.read_text('utf-8-sig')
pts=lambda s: [tuple(map(int,z)) for z in re.findall(r'\(pt (\d+) (\d+)\)',s)]
blocks=re.findall(r'(?ms)^\((symbol|pin|connector)\s(.*?)^\)',text)
parent={}
def root(p):
    if p not in parent:parent[p]=p
    if parent[p]!=p:parent[p]=root(parent[p])
    return parent[p]
def join(a,b):parent[root(a)]=root(b)
ends=[]
for k,b in blocks:
    if k!='connector':continue
    p,q=pts(b)
    assert (p[0]==q[0])!=(p[1]==q[1]),(p,q)
    ends+=[p,q]
    join(p,q)
    name=re.search(r'\(text "([^"]+)"',b)
    if name:join(p,name[1])
junctions=set(tuple(map(int,z)) for z in re.findall(r'\(junction \(pt (\d+) (\d+)\)\)',text))
assert junctions=={p for p in ends if ends.count(p)>2}
gates=[];const={};pins={};chips={};inputs=set()
for k,b in blocks:
    if k=='connector':continue
    typ,n=re.findall(r'(?m)^\t?\(text "([^"]+)"',b)[:2]
    x,y=map(int,re.search(r'\(rect (\d+) (\d+) ',b).groups())
    def net(a,b):return root((x+int(a),y+int(b)))
    if k=='pin':
        pins[n]=net(*pts(b)[0])
        continue
    ports={p:net(a,c) for a,c,p in re.findall(r'\(port\s+\(pt (\d+) (\d+)\)\s+\((?:input|output)\)\s+\(text "([^"]+)"',b)}
    if typ in ('VCC','GND'):const[ports['1']]=int(typ=='VCC')
    elif typ.startswith('74'):chips[n]=ports
    else:
        assert typ in ('AND2','AND3','OR2','OR4','NOT'),typ
        out=ports.pop('OUT')
        gates.append((typ,n,list(ports.values()),out))
reg=chips['STATE_FF'];dec=chips['STATE_DECODER']
assert dec['G1'] in const and const[dec['G1']]==1
assert all(const[dec[n]]==0 for n in ('G2AN','G2BN'))
assert all(dec[k]==reg[f'{i+1}Q']==pins['Q'+str(i)] for i,k in enumerate('ABC'))
assert reg['CLRN']==pins['RST_N']
assert const[chips['RX_FF']['1CLRN']]==1 and const[chips['RX_FF']['2CLRN']]==1
assert all(chips[k][p]==pins['CLK'] for k,p in [('RX_FF','1CLK'),('STATE_FF','CLK'),('PAUSE_COUNT','CLK'),('PRESS_COUNT','CLK')])
assert pins['X2']==chips['PRESS_COUNT']['QD']
assert chips['PRESS_COUNT']['ENP']==chips['PRESS_COUNT']['ENT']==root('NOT_PRESS_QD')
assert any(t=='NOT' and ins==[pins['X2']] and o==root('NOT_PRESS_QD') for t,n,ins,o in gates)
def solve(q,e,x,fault):
    # Only replace the specified input in memory. No writes to the schematic.
    # S1 belongs to the positive decoder branch. Hard-low models a missing contribution.
    old=dict()
    for typ,n,ins,out in gates:
        if fault==1 and n=='D1_001N':
            assert root('S1') in ins
            old[n]=ins[:];ins[ins.index(root('S1'))]=root('S2')
        elif fault==2 and n=='B0':
            assert root('IN_010') in ins
            old[n]=ins[:];ins[ins.index(root('IN_010'))]=dec['G2AN']
    assert len(old)==int(bool(fault))
    return evaluate(q,e,x,old)
def evaluate(q,e,x,old):
    # apply the externally selected state at the decoder and the full 3-bit input bus
    # evaluating combinational behavior, not propagation delays

    v={**const,pins['X1']:x>>1,pins['X0']:x&1,pins['X2']:e,root('NOT_PRESS_QD'):1-e}
    for i in range(8):v[dec['Y%dN'%i]]=int(i!=q)
    for _ in range(len(gates)+1):
        size=len(v)
        for typ,n,ins,out in gates:
            if out in v or any(w not in v for w in ins):continue
            values=[v[w] for w in ins]
            v[out]=int(not values[0] if typ=='NOT' else all(values) if typ.startswith('AND') else any(values))
        if len(v)==size:break
    d=sum(v[reg[f'{i+1}D']]<<i for i in range(3))
    b=sum(v[out]<<int(name[1]) for _,name,_,out in gates if name in ('B0','B1','B2'))
    assert (v[pins['LED_N']],v[pins['LED_C']])==(q==6,q==7)
    for _,n,ins,_ in gates:
        if n in old:ins[:]=old[n]
    return d,b

rows=[]; count=[0,0,0]
for q,x in itertools.product(range(8),repeat=2):
    values=[solve(q,x>>2,x&3,f) for f in range(3)]
    ref=5 if x>>2 else T[q][x]
    for f,(d,b) in enumerate(values):
        count[f]+=int(d!=ref)
    actual,baseline=values[0]
    assert baseline==T[q][x&3] and actual==ref,(q,x,actual,ref)
    rows.append([q*8+x,f'{q:03b}',f'{x:03b}',f'{baseline:03b}',f'{ref:03b}',f'{actual:03b}',
                 f'{int(q==6)}{int(q==7)}',f'{values[1][0]:03b}',f'{values[2][0]:03b}'])
assert count==[0,2,8],count
keys=['m','Q','X','B','D_table','D_BDF','NC_now','D_S1_swapped','D_IN010_low']
print("Wrong rows normal / S1 swapped / IN_010 low:",count)
out=base if (base/'index.html').exists() else base/'verification'
with (out/'QD-left.csv').open('w',encoding='utf-8',newline='') as f:
    w=csv.writer(f);w.writerow(keys);w.writerows(rows)
payload={'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'keys':keys,'rows':rows}
(out/'gate-check.js').write_text('window.GATE_CHECK='+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf-8')
