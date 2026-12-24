"""Independent per-piece comparison, using a locally saved [model, paths] from the previous release."""
import json, sys, math, subprocess
from pathlib import Path
from collections import Counter
from itertools import combinations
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
            src=subprocess.check_output(['git','show','d0a7f2d456:x2/'+f],cwd=ROOT)
            return json.JSONDecoder().raw_decode(src.decode('utf-8-sig').split('=',1)[1].lstrip())[0]
        before,old=base('eight-model.js'),base('eight-paths.js')
    m,paths=json.loads(Path(sys.argv[2]).read_text('utf8')) if len(sys.argv)>2 else (load('eight-model.js'),load('eight-paths.js'))
    # The only physical change beyond routing is the approved C-IN lead standoff.
    cap=next(t for t in m['parts'] if t['id']=='C-IN')
    if 'standoff' in cap:assert cap.pop('standoff')==3
    assert {k:v for k,v in m.items() if k!='wires'}=={k:v for k,v in before.items() if k!='wires'}
    was,now=stats(before,old),stats(m,paths)
    print('baseline',totals(was))
    print('release',totals(now))
    changes=[]
    for i,(a,b,p,q,first,second) in enumerate(zip(before['wires'],m['wires'],old,paths,was,now,strict=True)):
        if a==b and p==q:continue
        assert not (a.get('supplyPin') or a.get('loose') or a['kind']=='rail'), a['id']
        for key in a:
            if key not in ('from','to','fromLabel','toLabel'):assert a[key]==b[key],a['id']
        assert all(second[key]<=v for key,v in first.items()),(a['id'],first,second)
        assert any(second[k]<first[k] for k in ('short','corners','mm','overlap','cross','risers','height')),a['id']
        assert math.dist(b['from'],b['to'])>=7.6199
        changes.append(dict(id=a['id'],net=a['net'],before=[a['fromLabel'],a['toLabel']],after=[b['fromLabel'],b['toLabel']],was=first,now=second))
    assert len(changes)>0 and totals(now)['short']<66, 'No measured improvement in short bends'
    print('improved',len(changes),'moved terminals', sum(x!=y for c in changes for x,y in zip(c['before'],c['after'])))
    if len(sys.argv)>3:Path(sys.argv[3]).write_text(json.dumps(changes,indent=2,ensure_ascii=False),'utf8')
