"""Rebuild the digital switch illustration from ModelSim. No analog model.

Put tools/button_test.v and tools/button_test.do beside the functional
bench.vo compiled from LAGUS3.bdf. Run vsim -c -do button_test.do in a
scratch directory. With the resulting button.vcd and button.csv in x2/,
run python tools/trace-button.py to check all values or add --write to
refresh X2-button.svg. No changes to the circuit are needed.
"""
import argparse
import csv
from pathlib import Path
import runpy

ROOT=Path(__file__).resolve().parents[1]
tags={}
events={}
t=0
for line in (ROOT/'button.vcd').read_text().splitlines():
    if line.startswith('$var '):
        _,kind,size,key,name,*extra=line.split()
        if size=='1':
            name+=extra[0] if len(extra)>1 else ''
            tags[key]=name
            events[name]=[]
    elif line.startswith('#'):
        ps=int(line[1:])
        assert ps%1000==0
        t=ps//1000
    elif line[:1] in ('0','1','x','z') and line[1:] in tags:
        events[tags[line[1:]]].append((t,line[0]))

def value(name,time):
    return next(v for ts,v in reversed(events[name]) if ts<=time)

def bus(name,high,time):
    return ''.join(value(f'{name}[{bit}]',time) for bit in range(high,-1,-1))

def check():
    """Compare sampled CSV with VCD, then replay M transitions on board logic."""
    with (ROOT/'button.csv').open(newline='') as f:
        rows=list(csv.DictReader(f))
    assert [int(r['ns']) for r in rows]==list(range(50,2200,100))
    pin=runpy.run_path(str(ROOT/'qd-electric.py'))
    board=pin['logic_from_model'](pin['read_model']())[0]
    for case in range(3):
        key='keys['+str(case)+']'
        assert [(ts,v) for ts,v in events[key] if ts>900]==[[],[(985,'1'),(1005,'0')],[(1040,'1'),(1060,'0')]][case]
        regs=(0,0,0,0)
        for row in rows:
            at=int(row['ns'])
            before=at-5
            after=at+40
            rst=value('reset_n',before)
            assert rst==row['rst_n'] and value('clk',before)=='0' and value('clk',at)=='1'
            assert row[f'M[{case}]']==value(key,before)
            assert row[f'Xpre[{case}]']==bus(f'x{case}',2,before)
            assert row[f'Ppre[{case}]']==value(f'pulse[{case}]',before)
            assert row[f'Qpost[{case}]']==bus(f'q{case}',2,after)
            assert row[f'NCpost[{case}]']==bus(f'n{case}',1,after)
            for ns,v in events[key]:
                if at-100<ns<at:
                    regs=board.advance(regs,int(v),int(value('reset_n',ns)),0,False)
            args=(int(value(key,before)),int(rst))
            regs=board.advance(regs,*args,0,False)
            pre=board.observe(board.settle(*regs,*args,0))
            regs=board.advance(regs,*args,1,True)
            post=board.observe(board.settle(*regs,*args,1))
            assert ''.join(str(pre[k]) for k in ('X2','X1','X0','PULSE'))==row[f'Xpre[{case}]']+row[f'Ppre[{case}]']
            assert f'{regs[0]:03b}'==row[f'Qpost[{case}]']
            assert str(post['LED_N'])+str(post['LED_C'])==row[f'NCpost[{case}]']
    assert [bus('q0',2,1749),bus('q0',2,1751),bus('q1',2,1849),bus('q1',2,1851)]==['010','110','010','110']
    assert bus('x2',2,1145)=='001' and bus('q2',2,1151)=='101'
    assert bus('x2',2,1945)=='011' and bus('q2',2,1951)=='000'

def chart(compact=False):
    width,px=(370,13) if compact else (780,16)
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 429" font-size="{px}" font-family="Leelawadee UI,Tahoma,sans-serif" fill="#142e48">',
      '<title>Signal M and registered Q on the same 100 ns clock. Two time scales.</title>',
      '<rect width="100%" height="429" rx="12" fill="#f2f7fa"/>']
    def label(x,y,s,extra=''):
        out.append(f'<text x="{x}" y="{y}" {extra}>{s}</text>')
    def grid(x,y,h):
        out.append(f'<path d="M{x} {y} v{h}" stroke="#90a6b8" stroke-dasharray="4 4"/>')
    title=f'font-size="{px+2}" font-weight="bold"'
    label(11,30,'01　ปล่อยจุดของ N · เส้นประคือขอบขึ้น CLK',title)
    left=107 if compact else 157
    u=lambda t:round(left+(width-left-11)*(t-870)/330,2)
    for t in [950,1050,1150]:
        grid(u(t),65,138)
        label(u(t),56,f'{t:,} ns','text-anchor="middle"')
    for k,(color,name) in enumerate([('#205997','0　ปกติ'),('#087561','1　ระหว่างขอบ'),('#b14720','2　คร่อมขอบ')]):
        y=98+46*k
        label(8,y-3,name,'font-weight="bold"')
        path=f'M{left} {y-24*int(value(f"keys[{k}]",869))}'
        for ts,v in events[f'keys[{k}]']:
            if 870<=ts<=1200:
                path+=f' H{u(ts)} V{y-24*int(v)}'
        path+=f' H{u(1200)}'
        out.append(f'<path d="{path}" stroke="{color}" fill="none" stroke-width="3"/>')
    label(11,237,'02　สถานะ Q หลังขอบ · ช่วงเวลายาวขึ้น',title)
    tx=lambda t:round(left+(t-950)*(width-left-11)/1100,2)
    for t in [950,1150,1750,1850,1950]:
        grid(tx(t),269,132)
        if not compact or t!=1850:
            label(tx(t),263,f'{t:,}','text-anchor="middle" font-size="13"')
    label(9,263,'เวลา (ns)','font-size="13"')
    for k in range(3):
        y=277+44*k
        label(8,y+22,['0　N ติด','1　N ติดช้า','2　เข้า Trap'][k],'font-weight="bold"')
        start=950
        for at in range(1050,2051,100):
            s=int(bus(f'q{k}',2,start+1),2)
            if at!=2050 and int(bus(f'q{k}',2,at+1),2)==s:
                continue
            color={2:'#dce9f5',5:'#ffddcc',6:'#b5ecdb',0:'#e1e6ed'}[s]
            out.append(f'<rect x="{tx(start):.1f}" y="{y}" width="{tx(at)-tx(start)-2:.1f}" height="33" rx="4" fill="{color}"/>')
            label(round((tx(at)+tx(start))/2),y+22,f'S{s}','text-anchor="middle" font-weight="bold"')
            start=at
    out.append('</svg>')
    return '\n'.join(out)+'\n'

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--write',action='store_true')
    args=ap.parse_args()
    check()
    for small,name in enumerate(['X2-button.svg','X2-button-small.svg']):
        target=ROOT/name
        data=chart(bool(small))
        if args.write:
            target.write_bytes(data.encode())
        assert target.read_text(encoding='utf-8')==data
    print("PASS ModelSim CSV, VCD, switch diagram and board logic 3 x 22 edges")
