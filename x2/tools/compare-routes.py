"""Independent per-piece comparison, using a locally saved [model, paths] from the previous release."""
import json, sys, math, subprocess
from pathlib import Path
from collections import Counter
from itertools import combinations, groupby
ROOT=Path(__file__).resolve().parents[1]
def load(file):
    return json.JSONDecoder().raw_decode((ROOT/file).read_text('utf-8-sig').split('=',1)[1].lstrip())[0]
def stats(m,paths):
    data=[]
    flat=[]
    for i,(w,path) in enumerate(zip(m['wires'],paths,strict=True)):
        if w.get('loose'):
            data.append(None)
            continue
        s={'mm':0,'corners':len(path)-2,'risers':0,'short':0,'height':max(p[1] for p in path),'up_mm':0,'cross':0,'overlap':0,'overlap_mm':0}
        data.append(s)
        for j,(a,b) in enumerate(zip(path,path[1:])):
            l=math.dist(a,b)
            s['mm']+=l
            if a[1]==b[1]:
                assert l>5.079, (i+1,j,l)
                if a[1]>.8:s['up_mm']+=l
                flat.append((i,a[1],min(a[0],b[0]),max(a[0],b[0]),min(a[2],b[2]),max(a[2],b[2])))
            elif j>0 and j<len(path)-2:
                s['risers']+=1
                if l<2:s['short']+=1
    pairs=set()
    overlaps=set()
    for (i,h,x,X,z,Z),(k,y,l,r,t,b) in combinations(flat,2):
        if i==k:continue
        span=min(X,r)-max(x,l)
        length=min(Z,b)-max(z,t)
        if min(span,length)<0:continue
        assert abs(h-y)>1.599, (i+1,k+1)
        pairs.add((i,k))
        if span+length>0:
            overlaps.add((i,k))
            data[i]['overlap_mm']+=span+length
            data[k]['overlap_mm']+=span+length
    for name,items in [('cross',pairs),('overlap',overlaps)]:
        for i,j in items:
            data[i][name]+=1
            data[j][name]+=1
    for s in data:
        if s:
            for key,val in s.items():s[key]=round(val,4)
    return data
def totals(d):
    s=Counter()
    for row in d:
        if row:s.update(row)
    for key in 'cross','overlap','overlap_mm':s[key]/=2
    s['stepped']=sum(1 for v in d if v and v['risers'])
    s['height']=max(v['height'] for v in d if v)
    s['lifted']=sum(1 for v in d if v and v['height']>.8)
    return {k:round(v,4) for k,v in s.items()}
if __name__=='__main__':
    if len(sys.argv)>1:
        before,old=json.loads(Path(sys.argv[1]).read_text('utf8'))
    else:
        def base(f):
            src=subprocess.check_output(['git','show','0ce74065051c57922ea993e0f42b94b543862b69:x2/'+f],cwd=ROOT)
            return json.JSONDecoder().raw_decode(src.decode('utf-8-sig').split('=',1)[1].lstrip())[0]
        before,old=base('eight-model.js'),base('eight-paths.js')
    m,paths=json.loads(Path(sys.argv[2]).read_text('utf8')) if len(sys.argv)>2 else (load('eight-model.js'),load('eight-paths.js'))
    # Compare against the locked Round 2 layout, including the existing 3 mm C-IN standoff.
    assert next(t for t in m['parts'] if t['id']=='C-IN')['standoff']==3
    assert len(m['wires'])==len(paths)==271
    assert {k:v for k,v in m.items() if k!='wires'}=={k:v for k,v in before.items() if k!='wires'}
    was,now=stats(before,old),stats(m,paths)
    print('baseline',totals(was))
    print('release',totals(now))
    changes=[]
    wire_ids=set()
    def plan(p):
        return [x for x,_ in groupby((a,c) for a,b,c in p)]
    def planar(p):
        return [math.dist(a,b) for a,b in zip(p,p[1:]) if a[1]==b[1]]
    def pairs(rows):
        flat=[]
        for n,p in enumerate(rows):
            if m['wires'][n].get('loose'):continue
            for (x,h,z),(X,H,Z) in zip(p,p[1:]):
                if h==H:flat.append((n,min(x,X),max(x,X),min(z,Z),max(z,Z)))
        return {(i,j) for (i,x,X,z,Z),(j,l,r,t,b) in combinations(flat,2)
                if i!=j and min(X,r)>=max(x,l) and min(Z,b)>=max(z,t)
                and (min(X,r)>max(x,l) or min(Z,b)>max(z,t))}
    assert pairs(paths)<=pairs(old),'An extra pair now shares a lane'
    old_totals, new_totals=totals(was),totals(now)
    assert all(new_totals[k]<=v for k,v in old_totals.items())
    assert all(new_totals[k]<old_totals[k] for k in ('short','risers','overlap','overlap_mm','corners','lifted','mm','cross','up_mm'))
    exceptions={'W224','W230','W190','W227','W261','W263','W267'}  # coordinated reroutes reviewed together below
    groups=[(224,230,235,250,253),(169,173),(172,185,187,188,190),(227,238,239,242,243),(260,261,262,263),(220,221,267)]
    for group in groups:
        old_group,new_group=(totals([rows[n-1] for n in group]) for rows in [was,now])
        old_two,new_two=(sum(v<7.6199 for n in group for v in planar(rows[n-1])) for rows in [old,paths])
        assert new_two<=old_two and new_group['short']<=old_group['short'], group
        assert new_two<old_two or new_group['overlap']<old_group['overlap'] or new_group['short']<old_group['short'],group
    for i,(a,b,p,q,first,second) in enumerate(zip(before['wires'],m['wires'],old,paths,was,now,strict=True)):
        if a==b and p==q:continue
        assert not (a.get('supplyPin') or a.get('loose') or a['kind']=='rail'), a['id']
        for key in a:
            if key not in ('from','to','fromLabel','toLabel'):assert a[key]==b[key],a['id']
        assert a.keys()==b.keys()
        assert second['height']<=4 and second['short']<=first['short'] and second['overlap_mm']<=first['overlap_mm']
        assert all(k==l for k,l in zip((a['fromStrip'],a['toStrip']),(b['fromStrip'],b['toStrip'])))
        assert min(planar(q))+.0001>=min(7.62,min(planar(p)))
        assert sum(v<7.6199 for v in planar(q))<=sum(v<7.6199 for v in planar(p))
        if second['corners']>first['corners']:wire_ids.add(a['id'])
        assert math.dist(b['from'],b['to'])>=7.6199
        changes.append(dict(id=a['id'],net=a['net'],profileOnly=plan(p)==plan(q),before=[a['fromLabel'],a['toLabel']],after=[b['fromLabel'],b['toLabel']],was=first,now=second))
    assert wire_ids==exceptions,wire_ids
    assert len(changes)==96 and sum(c['profileOnly'] for c in changes)==42
    assert new_totals['short']==0 and new_totals['overlap']==4
    print('changed',len(changes),'different sockets',sum(x!=y for c in changes for x,y in zip(c['before'],c['after'])))
    if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(changes,indent=2,ensure_ascii=False),'utf8')
