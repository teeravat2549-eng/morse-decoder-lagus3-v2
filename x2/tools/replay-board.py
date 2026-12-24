"""Cross-check physical strips, decoded pin logic, BDF and ModelSim.

Reads files only. Use --run DIR to compare with a fresh run in place of the
archived regression. An input symbol forced at the FSM boundary is not a
press sequence. The metal-strip model does not simulate analog timing.
"""
import argparse
from collections import Counter
from copy import deepcopy
import csv
from hashlib import sha256
import json
from pathlib import Path
import runpy

home=Path(__file__).resolve().parents[1]
e=runpy.run_path(str(home/'qd-electric.py'))
check=e['require']


def wiring(m):
    checked=e['check_contacts'](m)
    bridges={w['id']:w for w in m['wires'] if w['kind']=='rail' and w['fromBoard']==w['toBoard'] and w['from'][1]==w['to'][1]}
    check(len(bridges)==17,'Unexpected number of optional bridges')
    for wid,w in bridges.items():
        a,b=w['fromStrip'],w['toStrip']
        check(a[:-1]==b[:-1] and {a[-1],b[-1]}=={'L','R'},'Not a half-rail bridge: '+wid)
        check(w['net']==('VCC' if '+' in a else 'GND'),'Bridge polarity: '+wid)
    # Check all split, one at a time, and all continuous. A continuous rail
    # replaces the same link, so this operation is independent per rail.
    for skipped in [{k} for k in bridges]+[set(bridges)]:
        copy=dict(m,wires=[w for w in m['wires'] if w['id'] not in skipped])
        copy['links']=m['links']+[[bridges[k]['fromStrip'],bridges[k]['toStrip']] for k in skipped]
        if len(skipped)==17:
            copy['links']+=[[b['id']+'/'+row+'L',b['id']+'/'+row+'R'] for b in m['boards'] for row in ('top+','top-','bot+','bot-')]
        other=e['check_contacts'](copy)
        check(other['nets_including_supply_and_passives']==checked['nets_including_supply_and_passives'],'rail nets')
        check(other['occupied_holes_and_module_pads']==checked['occupied_holes_and_module_pads']-2*len(skipped),'rail contacts')
    return checked


def forced(logic):
    """Drive X1/X0 independently of Part 1. Use PRESS.QD to drive X2."""
    l=deepcopy(logic)
    x0,x1=(l.ports[k] for k in ('X0','X1'))
    check(sum(y in (x0,x1) for _,_,y in l.gates)==2,'Input driver count')
    l.gates=[(typ,ins,out) for typ,ins,out in l.gates if out not in {x0,x1}]
    ff=l.registers['STATE_FF']
    results=[]
    for q in range(8):
        for x in range(8):
            l.constants.update({x0:x&1,x1:(x>>1)&1})
            v=l.settle(q,0,8 if x>=4 else 0,0,0,1,0)
            d=sum(v[ff[f'{i+1}D']]<<i for i in range(3))
            obs=l.observe(v)
            check(d==(5 if x>=4 else e['TABLE'][q][x]),f'S{q} X={x:03b} → {d}')
            check((obs['LED_N'],obs['LED_C'])==(q==6,q==7),'Moore output')
            results.append(d)
    return results


def frame(l,regs,key,rst,edge):
    prior=l.advance(regs,key,rst,0,False)
    before=l.settle(*prior,key,rst,0)
    result=l.advance(prior,key,rst,1,True)
    after=l.settle(*result,key,rst,1)
    if 'Y6N' in after:
        for v in (before,after):
            check((1-v['Y6N'],1-v['Y7N'])==(v['S6'],v['S7']),f'LED polarity at {edge}')
    q,prev,press,pause=result
    check(press<=8 and pause<=8,f'Counter wrap at {edge}')
    return l.observe(before),l.observe(after),result


def replay(board,bdf,src):
    stim=(src/'regression.mem').read_text().splitlines()
    data=(src/'observed.txt').read_text().splitlines()
    check(len(stim)==len(data)==16567,'Wrong test vector count')
    regs=(0,0,0,0)
    reads=Counter()
    for i,(pair,reference) in enumerate(zip(stim,data,strict=True),1):
        rst,key=map(int,pair)
        ac=frame(board,regs,key,rst,i)
        bc=frame(bdf,regs,key,rst,i)
        check(ac==bc,f'Board/BDF divergence at edge {i}: {ac} vs {bc}')
        pre,post,regs=ac
        seq=lambda row,names:''.join(str(row[k]) for k in names.split())
        out=' '.join([seq(pre,'X2 X1 X0 PULSE'),seq(post,'Q2 Q1 Q0'),seq(post,'LED_N LED_C'),str(post['X2'])])
        check(out==reference.strip(),f'edge {i} expected {reference}, computed {out}')
        reads[out[:3]]+=1
        if pre['X2']:
            check(not pre['PULSE'] and regs[0]==(5 if rst else 0),f'OVERLONG at {i}')
    return dict(sorted(reads.items()))

def counter_replay(board,bdf,src):
    '''Check every sampled PRESS and PAUSE value in the independent capture.'''
    regs=(0,0,0,0)
    count=0
    with (src/'edges.csv').open(encoding='utf-8-sig',newline='') as fh:
        rd=csv.DictReader(fh)
        for count,row in enumerate(rd,1):
            key,rst=int(row['key']),int(row['rst_n'])
            check(int(row['ns'])==100*count-50,'Trace order or Clock period')
            prior=board.advance(regs,key,rst,0,False)
            a=frame(board,regs,key,rst,count)
            b=frame(bdf,regs,key,rst,count)
            check(a==b and prior==bdf.advance(regs,key,rst,0,False),f'Counter BDF mismatch at {count}')
            pre,post,regs=a
            for phase,state,bits in (('before',prior,pre),('after',regs,post)):
                encoded=''.join(str(bits[k]) for k in ('X2','X1','X0'))
                for tag,val in [('count',f'{state[2]:04b}'),('gap',f'{state[3]:04b}'),('X',encoded),('PULSE',str(bits['PULSE']))]:
                    exp=row[tag+'_'+phase]
                    check(val==exp,f"{row['ns']} ns {phase} {tag}: {val} != {exp}")
            check(f'{regs[0]:03b}'==row['Q_after'] and str(post['LED_N'])+str(post['LED_C'])==row['LED_NC_after'],f'Q/NC {count}')
    check(count==2573,'Wrong capture length')
    return count


def boundary(l):
    # Explicitly release on the first possible edge after each hold.
    count=0
    for q in range(8):
        for hold in [0,1,2,3,4,5,6,7,8,9,10,16,64,256]:
            regs=(q,0,0,0)
            for k in range(1,hold+1):
                pre,post,regs=frame(l,regs,1,1,k)
                check(regs[2]==min(k,8) and regs[0]==(q if k<=8 else 5),'hold')
                check(post['X2']==(k>=8) and not post['PULSE'],'QD at eighth')
            pre,post,regs=frame(l,regs,0,1,'release')
            x=4*pre['X2']+2*pre['X1']+pre['X0']
            check(x==(4 if hold>=8 else 2 if hold>=4 else 1 if hold else 0),'classification')
            check(regs[0]==(5 if x==4 else e['TABLE'][q][x]),'release state')
            if hold>=8:
                check(not pre['PULSE'] and not post['X2'],'QD or PULSE on release')
                for gap in range(2,10):
                    a,b,regs=frame(l,regs,0,1,gap)
                    check(regs[0]==(5 if gap<=8 else 0),f'END accepted on release {gap}')
                    check(regs[3]==min(8,gap),'pause')
            count+=1
    return count


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--run',type=Path,default=home,help='Directory with regression.mem, observed.txt and edges.csv')
    ap.add_argument('--bdf',type=Path,default=home/'LAGUS3.bdf')
    arg=ap.parse_args()
    m=e['read_model']()
    contacts=wiring(m)
    circuit,loads,drivers,unused=e['logic_from_model'](m)
    e['check_loads'](loads,drivers)
    bdf=e['read_bdf'](arg.bdf)
    test=forced(circuit)
    check(test==forced(bdf),'64 rows')
    holds=boundary(circuit)
    hist=replay(circuit,bdf,arg.run)
    captures=counter_replay(circuit,bdf,arg.run)
    hashes={}
    for name,p in [('LAGUS3.bdf',arg.bdf),('regression.mem',arg.run/'regression.mem'),('observed.txt',arg.run/'observed.txt'),('edges.csv',arg.run/'edges.csv')]:
        check(p.read_bytes().splitlines()==(home/name).read_bytes().splitlines(),name+' differs from published version')
        hashes[name]=sha256(p.read_bytes()).hexdigest()
    print(json.dumps({'contacts':contacts,'rail_configurations_checked':19,'forced_fsm_inputs':len(test),
                      'captured_counter_edges':captures,'release_boundary_cases':holds,'checked_edges':sum(hist.values()),'pre_edge_input_histogram':hist,
                      'source_sha256':hashes},indent=2))
