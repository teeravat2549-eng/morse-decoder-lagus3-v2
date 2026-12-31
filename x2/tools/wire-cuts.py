"""Rebuild 22 AWG lengths and the corner ledger from physical centerlines (Python 3.10+).
Run with --write only to generate the static CSV. The offline default is a read-only check.
"""
from pathlib import Path
from itertools import accumulate
from decimal import Decimal as D
import argparse, csv, io, json

ROOT=Path(__file__).resolve().parents[1]
LEG=D('6')
COLS='สาย|เน็ต|ประเภท|บอร์ดต้น|จุดเสียบ A|บอร์ดปลาย|จุดเสียบ B|ระยะเดินสาย (มม.)|เผื่อปลาย A (มม.)|เผื่อปลาย B (มม.)|ตัด (มม.)|ความสูงสูงสุด (มม.)|ลำดับดัด X/Y/Z รวมปลายเข้าหัว (มม.)|ตำแหน่งดัดวัดจากปลาย A (มม.)|ต่อแล้ว'.split('|')
def load(n):
    return json.JSONDecoder(parse_float=D,parse_int=D).raw_decode((ROOT/n).read_text('utf-8-sig').split('=',1)[1].lstrip())[0]
def fm(v):
    return format(v.normalize(),'f')
def section(a,b):
    (axis,)=tuple(k for k in range(3) if a[k]!=b[k])
    direction=(('ซ้าย −X','ขวา +X'),('ลง −Y','ขึ้น +Y'),('ไปแถว j −Z','ไปแถว a +Z'))[axis][int(a[axis]<b[axis])]
    return direction,abs(b[axis]-a[axis])
def export():
    model,paths=load('eight-model.js'),load('eight-paths.js')
    rows=[COLS]
    total=D(0)
    for w,p in zip(model['wires'],paths,strict=True):
        if w.get('loose'): continue
        assert p[0][1]==p[-1][1]==0
        assert [p[0][0],p[0][2]]==w['from'] and [p[-1][0],p[-1][2]]==w['to']
        d,lengths=zip(*(section(a,b) for a,b in zip(p,p[1:])))
        assert d[0]=='ขึ้น +Y' and d[-1]=='ลง −Y'
        assert all(a[-1]!=b[-1] for a,b in zip(d,d[1:]))
        run=sum(lengths)
        lengths=[*lengths]
        lengths[0]+=LEG
        lengths[-1]+=LEG
        marks=list(accumulate(lengths))
        total+=marks[-1]
        rows.append([w[k] for k in ('id','net','kind','fromBoard','fromLabel','toBoard','toLabel')]+[
            fm(run),fm(LEG),fm(LEG),fm(marks[-1]),fm(max(row[1] for row in p)),
            ' → '.join(f'{label} {fm(length)}' for label,length in zip(d,lengths,strict=True)),
            ' · '.join(map(fm,marks[:-1])),''])
    assert len(rows)==267 and total==D('16920.38'),(len(rows),total)
    return rows,total
if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--write',action='store_true')
    args=cli.parse_args()
    f=ROOT/'LAGUS3-eight-wire-cuts.csv'
    rows,mm=export()
    if args.write:
        buf=io.StringIO(newline='')
        csv.writer(buf,quoting=csv.QUOTE_ALL).writerows(rows)
        f.write_bytes(buf.getvalue().removesuffix('\r\n').encode('utf-8-sig'))
    with f.open(encoding='utf-8-sig',newline='') as fd:
        for expect,got in zip(rows,csv.reader(fd),strict=True):
            if got!=expect:raise ValueError((expect[0],[(a,b) for a,b in zip(expect,got) if a!=b]))
    print(f'PASS {len(rows)-1} rigid wires, {sum(len(r[13].split(" · ")) for r in rows[1:])} bend marks, {mm} mm. Includes 2 x {LEG} mm per wire.')
