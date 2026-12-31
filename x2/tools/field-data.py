"""Render X2 wiring changes and the test-point tables from the actual pin list.
Run from x2/, with 0ce74065051c57922ea993e0f42b94b543862b69 available in git history. No edits to the BDF.
"""
from pathlib import Path
import csv
import html
import io
import json
import runpy
import subprocess

root = Path(__file__).resolve().parents[1]
routing = runpy.run_path(str(root / 'tools/compare-routes.py'))
load, stats = routing['load'], routing['stats']
model, paths = load('eight-model.js'), load('eight-paths.js')
get = lambda n: json.JSONDecoder().raw_decode(subprocess.check_output(
    ['git','show','0ce74065051c57922ea993e0f42b94b543862b69:x2/'+n],cwd=root).decode('utf-8-sig').split('=',1)[1].lstrip())[0]
base, oldpaths = get('eight-model.js'), get('eight-paths.js')
old, new = stats(base,oldpaths), stats(model,paths)
def save_csv(name, rows):
    text=io.StringIO()
    csv.writer(text,lineterminator='\n').writerows(rows)
    (root/name).write_bytes(text.getvalue().encode('utf-8-sig'))
def ref(w):
    return f'<a href="#{w}">{w}</a>'
def pin_link(r):
    return f'<a href="#{r["id"]}%20{r["pin"]}">{r["id"]} ขา {r["pin"]} {r["signal"]}</a>'
def change_rows():
    rows=[['wire','net','old A','old B','new A','new B','old cut mm','new cut mm','old bends','new bends',
           'old short lifts','new short lifts','old crossings','new crossings',
           'old max center mm','new max center mm','old overlap mm','new overlap mm','change']]
    body=[]
    for before,after,a,b,p,q in zip(base['wires'],model['wires'],old,new,oldpaths,paths,strict=True):
        # Adjacent wires can lose crossings without changing their actual cut.
        if p==q and before==after: continue
        wid=before['id']
        assert before['fromStrip']==after['fromStrip'] and before['toStrip']==after['toStrip']
        assert before['net']==after['net'] and not after.get('loose')
        assert b['height']<=4 and b['short']<=a['short'] and b['overlap_mm']<=a['overlap_mm']
        mm1,mm2=(f"{rec['mm']+12:.2f}" for rec in (a,b))
        end=[item[k+'Label'] for item in [before,after] for k in ('from','to')]
        from itertools import groupby
        plan=lambda path:[point for point,_ in groupby((x,z) for x,y,z in path)]
        what='ย้ายรูในแถบเดิม' if end[:2]!=end[2:] else ('ปรับระดับ' if plan(p)==plan(q) else 'ปรับแนว')
        row=[wid,before['net'],*end,mm1,mm2,a['corners'],b['corners'],a['short'],b['short'],a['cross'],b['cross'],a['height'],b['height'],a['overlap_mm'],b['overlap_mm'],what]
        rows.append(row)
        pair=' ↔ '.join(end[2:])
        body.append(f'<tr><td>{ref(wid)} · {before["net"]}<br><small>{what}</small></td><td>{end[0]} ↔ {end[1]}</td>'
                    f'<td>{pair}</td><td>{mm1} → {mm2}</td><td>{a["corners"]} → {b["corners"]}</td>'
                    f'<td>{a["short"]} → {b["short"]}</td><td>{a["height"]:.2f} → {b["height"]:.2f}</td></tr>')
    checks=json.JSONDecoder().raw_decode((root/'eight-paths.js').read_text().split('X2_RECHECK=')[1].strip())[0]
    assert len(body)==96 and checks==[r[0] for r in rows[1:]]
    save_csv('X2-changes.csv',rows)
    return '\n'.join(body)

pins=list(csv.DictReader((root/'QD-pins.csv').read_text('utf-8-sig').splitlines()))
pin={(r['id'],int(r['pin'])):r for r in pins}
assert len(pin)==344
wires={w['id']:w for w in model['wires']}
form=[['หัวข้อ','IC','ขา','รู','เน็ต','จุดอ้างอิง','สิ่งที่ควรเห็น','ค่าที่วัดจริง','หมายเหตุ']]
def supplies():
    body=[]
    for chip in model['parts']:
        if chip['kind']!='ic':continue
        device=chip['id']
        n=len(chip['pins'])
        high,low=pin[device,n],pin[device,n//2]
        assert high['signal']==high['net']=='VCC' and low['signal']==low['net']=='GND'
        cells=[device,chip['label']]
        for r in [high,low]:
            assert chip['pins'][int(r['pin'])-1]['hole']==r['hole']
            assert len([w for w in wires.values() if w.get('supplyPin')==device+'.'+r['pin']])==1
            wr=next(w['id'] for w in wires.values() if w.get('supplyPin')==device+'.'+r['pin'])
            cells.append(f'{pin_link(r)} · {r["hole"]} · {ref(wr)}')
        body.append(f'<tr data-package="{device}"><td>'+'</td><td>'.join(cells)+'</td></tr>')
        form.append(['ไฟเลี้ยง',device,high['pin'],high['hole'],'VCC',f'ขา {low["pin"]} · {low["hole"]}','4.75–5.25 V บนระบบ 5 V','',''])
    assert len(body)==24
    return '\n'.join(body)

probes=[
    ('L1-U2',3,'CLK_4HZ','Clock จาก PA8 ผ่าน W138 · 4 Hz คาบ 250 มิลลิวินาที'),
    ('L1-U3',9,'CLK_4HZ','Clock ที่รีจิสเตอร์สถานะ ควรเห็นขอบขึ้นตรงกับอีกสามจุด'),
    ('L2-U1',2,'CLK_4HZ','Clock ของ PAUSE_COUNT เดินต่อแม้ตัวนับหยุดที่ 8'),
    ('L3-U1',2,'CLK_4HZ','Clock ของ PRESS_COUNT เดินต่อแม้ตัวนับหยุดที่ 8'),
    ('L1-U3',1,'RST_N','กด RST แล้วเป็น 0 ล้างสถานะของ 74LS175'),
    ('L1-U1',1,'MORSE_RAW','จุด RC ก่อน Schmitt · ช่วงปล่อยมี τ ตามค่า 10 kΩ × 100 nF ≈ 1 มิลลิวินาที ต้องวัดรูปคลื่นจริง'),
    ('L1-U1',4,'MORSE_IN','ผ่าน Schmitt สองครั้ง กดได้ 1 ปล่อยได้ 0'),
    ('L1-U2',5,'MORSE_PREV','ค่า MORSE_IN ที่เก็บไว้จากขอบขึ้นล่าสุด'),
    ('L3-U1',12,'DASH_QC','QC เป็น 1 ที่ 4–7 ขอบ กลับเป็น 0 เมื่อนับได้ 8'),
    ('L3-U1',11,'X2','QD ขึ้นหลังขอบที่ 8 ค้างจนปล่อยให้ผ่านขอบรับ'),
    ('L2-U2',12,'NOT_PRESS_QD','เมื่อ X2 เป็น 1 จุดนี้เป็น 0 หยุด PRESS กัน PULSE และปิด D1'),
    ('L3-U2',8,'PULSE','ตอนปล่อยที่ 1–7 ขอบ ต้องเห็นพัลส์ก่อนขอบรับ เมื่อครบ 8 ต้องไม่มีพัลส์'),
    ('L3-U2',12,'DOT_VALID','ปล่อยที่ 1–3 ขอบ ได้ DOT แตะไม่ข้ามขอบไม่ได้ DOT'),
    ('L3-U2',6,'DASH_VALID','ปล่อยที่ 4–7 ขอบ ได้ DASH'),
    ('L2-U1',11,'PAUSE_QD','หลังปล่อยครบ 8 ขอบ ได้ END ถ้ายังปล่อยอยู่ที่ขอบถัดไป FSM จะรับ END'),
    ('L3-U3',6,'X1','DASH_VALID หรือ PAUSE_QD'),
    ('L3-U3',8,'X0','DOT_VALID หรือ PAUSE_QD'),
    ('L1-U3',12,'D2','เมื่อ X2 สูง ก่อนขอบรับต้องได้ 1'),
    ('L1-U3',5,'D1','เมื่อ X2 สูง ก่อนขอบรับต้องได้ 0'),
    ('L1-U3',4,'D0','เมื่อ X2 สูง ก่อนขอบรับต้องได้ 1'),
    ('L4-U2',9,'Y6N','LED N ติดเมื่อขานี้เป็น 0 ที่ S6'),
    ('L4-U2',7,'Y7N','LED C ติดเมื่อขานี้เป็น 0 ที่ S7')
]
def signals():
    body=[]
    for device,n,net,exp in probes:
        r=pin[device,n]
        assert r['net']==net
        owner=next(p for p in model['parts'] if p['id']==device)
        assert owner['pins'][n-1]['net']==net and owner['pins'][n-1]['hole']==r['hole']
        body.append(f'<tr><td><strong>{net}</strong></td><td>{pin_link(r)} · {r["hole"]}</td><td>{html.escape(exp)}</td></tr>')
        gnd=pin[device,len(owner['pins'])//2]
        form.append(['สัญญาณ',device,n,r['hole'],net,f'ขา {gnd["pin"]} · {gnd["hole"]}',exp,'',''])
    return '\n'.join(body)


def same_lane():
    """Only positive-length collinear runs. A perpendicular crossing is not an overlap."""
    lines={}
    pairs=[]
    ordered={row[1]:int(row[0]) for row in list(csv.reader((root/'QD-order.csv').read_text('utf-8-sig').splitlines()))[1:]}
    for w,ps in zip(model['wires'],paths,strict=True):
        if w.get('loose'):continue
        for a,b in zip(ps,ps[1:]):
            if a[1]!=b[1]:continue
            axis=0 if a[0]!=b[0] else 2
            group=lines.setdefault((axis,a[2-axis]),[])
            start,end=sorted((a[axis],b[axis]))
            for wid,s,t,height in group:
                span=round(min(end,t)-max(start,s),2)
                if span<=0 or w['id']==wid:continue
                first,second=sorted([(a[1],w['id']),(height,wid)])
                assert ordered[first[1]]<ordered[second[1]]
                pairs.append((ordered[first[1]],first,second,span))
            group.append((w['id'],start,end,a[1]))
    assert len(pairs)==4 and round(sum(row[3] for row in pairs),2)==25.40
    rows=[]
    for order,(y,a),(z,b),length in sorted(pairs):
        rows.append(f'<tr><td>{ref(a)} · {wires[a]["net"]}</td><td>{ref(b)} · {wires[b]["net"]}</td>'
                    f'<td>{y:.2f} / {z:.2f}</td><td>{length:.2f}</td><td>{z-y-1.30:.2f}</td><td>{order} → {ordered[b]}</td></tr>')
    return '\n'.join(rows)

# The five-wire work list is a selection, in installation order, of the full cut sheet.
def r4_jobs():
    paths_js=(root/'eight-paths.js').read_text('utf-8-sig')
    changed=set(json.JSONDecoder().raw_decode(paths_js.split('window.X2_R4_RECHECK=',1)[1])[0])
    steps=list(csv.reader((root/'QD-order.csv').read_text('utf-8-sig').splitlines()))[1:]
    cols,*rows=csv.reader((root/'LAGUS3-eight-wire-cuts.csv').read_text('utf-8-sig').splitlines())
    cuts={r[0]:r for r in rows}
    jobs=[(s[0],cuts[s[1]]) for s in steps if s[1] in changed]
    assert [r[0] for _,r in jobs]==['W250','W253','W235','W230','W224']
    save_csv('X2-R4.csv',[['ลำดับใน QD-order',*cols]]+[[k,*r] for k,r in jobs])
    return '\n'.join(
        f'<a href="#{r[0]}"><small>ลำดับ {step} · {r[1]}</small><b>{r[0]}</b>'
        f'<span>{r[4]} → {r[6]}</span><span>ตัด {float(r[10]):.2f} มม. · {len(paths[int(r[0][1:])-1])-2} มุม</span></a>'
        for step,r in jobs)

# Update just the generated tables and R4 links in the page.
import re
doc=root/'eight.html'
def rebuild(source):
    source,count=re.subn(r'(<div id="r4-jobs">).*?(</div>)',
                         lambda m:m[1]+'\n'+r4_jobs()+'\n'+m[2],source,flags=re.S)
    assert count==1, 'Missing plan A work list'
    for key,rows in [('x2-delta',change_rows()),('x2-overlap',same_lane()),('power-check',supplies()),('signal-check',signals())]:
        pat=r'(<table id="'+key+r'">.*?<tbody>).*?(</tbody>)'
        source,count=re.subn(pat,lambda m:m[1]+'\n'+rows+'\n'+m[2],source,flags=re.S)
        assert count==1, key
    save_csv('X2-probes.csv',form)
    return source
result=rebuild(doc.read_text(encoding='utf8'))
end=b'\r\n' if b'\r\n' in doc.read_bytes() else b'\n'
doc.write_bytes(result.encode().replace(b'\n',end))
print('Checked 24 IC supply pairs, 22 named test points and 96 route deltas.')
