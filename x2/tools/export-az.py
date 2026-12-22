"""Build the two 26-letter views from ModelSim's raw pre/post-edge records."""
from pathlib import Path
import csv, json
root=Path(__file__).resolve().parents[1]
if not (root/'observed.txt').exists():
    root=root/'verification'
def rows(name):
    return (root/name).read_text(encoding='utf-8-sig').splitlines()

stimulus=rows('regression.mem')
results=rows('observed.txt')
letters=list(csv.DictReader(rows('QD-AZ.csv')))
assert len(results)==len(stimulus)==16567
assert len(letters)==52
table=('0510','1250','2536','3450','4557','5550','6516','7517')
output=[]
for index,row in enumerate(letters):
    mode='single' if index<26 else 'stream'
    ch=chr(65+index%26)
    assert row['mode']==mode and row['letter']==ch
    start=int(row['first_edge']);end=int(row['last_edge'])
    if index<=26:
        assert stimulus[start-5:start-1]==['00','00','10','10']
    else:
        assert start==output[-1]['end']+1
    raw=[]
    before=results[start-2].split()[1]
    for edge in range(start,end+1):
        rst,key=stimulus[edge-1]
        inputs,q,led,over=results[edge-1].split()
        x=int(inputs[:3],2)
        assert rst=='1' and x<4 and over=='0' and (inputs[-1]=='1')==(x in (1,2))
        assert int(q,2)==int(table[int(before,2)][x]),(edge,q,before,x)
        assert led=={'110':'10','111':'01'}.get(q,'00')
        raw.append([edge,int(key),inputs[:3],int(inputs[3]),before,q,led])
        before=q
    assert ''.join({1:'.',2:'-'}.get(int(item[2],2),'') for item in raw)==row['code']
    assert [v[1] for v in raw[-11:]]==[1]+[0]*10
    assert [v[2] for v in raw[-3:]]==['000','011','011']
    assert (q,led)==(row['Q'],row['NC'])=={'C':('111','01'),'N':('110','10')}.get(ch,('000','00'))
    output.append(dict(mode=mode,letter=ch,code=row['code'],start=start,end=end,edges=raw))
print('PASS 26 single and 26 stream records,',sum(len(r['edges']) for r in output),'edges read from observed.txt')
(root/'az-data.js').write_text('// Generated from actual ModelSim records. See tools/export-az.py.\nwindow.AZ_DATA='+json.dumps(output,separators=(',',':'))+';\n',encoding='utf-8')
