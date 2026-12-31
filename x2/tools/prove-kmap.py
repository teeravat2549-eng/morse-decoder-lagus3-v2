"""Verify the five maps, optimal SOP costs and factored B/D logic using the state diagram.
Run with Python 3, standard library only. Bit order Q2 Q1 Q0 X2 X1 X0.
"""
from functools import lru_cache
from itertools import product
from pathlib import Path
import json

table = ("0510", "1250", "2536", "3450", "4557", "5550", "6516", "7517")
def reference(q,x,j):
    d = 5 if x & 4 else int(table[q][x])
    return (d >> j) & 1 if j<3 else int(q==j+3)

def factored(q,x):
    s = [int(q==a) for a in range(8)]
    w,o,h,e = [int((x&3)==a) for a in range(4)]
    t = x>>2
    b0 = w*(s[1]+s[3]+s[5]+s[7]) + o*(s[0]+s[2]+s[4]+s[5]+s[6]+s[7]) + h + e*(s[4]+s[7])
    b1 = w*(s[2]+s[3]+s[6]+s[7]) + o*s[1] + h*s[2] + e*(s[2]+s[4]+s[6]+s[7])
    b2 = w*(s[4]+s[5]+s[6]+s[7]) + o*(1-s[1]) + h*(s[1]+s[3]+s[4]+s[5]) + e*(s[2]+s[4]+s[6]+s[7])
    return b0|t,b1&(1-t),b2|t,s[6],s[7]

def mask(pattern):
    return sum(1<<int(''.join(word),2) for word in product(*('01' if a=='-' else a for a in pattern)))
all_cubes = {''.join(k):mask(k) for k in product('01-',repeat=6)}
def cost(on):
    cubes = [(m,6-s.count('-')) for s,m in all_cubes.items() if not m & ~on]
    prime = [(m,n) for m,n in cubes if not any((m|a)==a and b<n for a,b in cubes)]
    by_bit = {1<<i:[(m,n) for m,n in prime if m & (1<<i)] for i in range(64) if on>>i&1}
    @lru_cache(None)
    def solve(left):
        if not left:return 0,0
        choices=min((terms for bit,terms in by_bit.items() if left&bit),key=len)
        return min((1+r,n+l) for m,n in choices for r,l in [solve(left & ~m)])
    return solve(on)

src = Path(__file__).resolve().parents[1] / 'groups.js'
groups = json.loads(src.read_text(encoding='utf-8-sig').split('=',1)[1].strip().rstrip(';'))
# Check the runtime data as well as the standalone reference, even offline.
html=src.with_name('index.html').read_text(encoding='utf-8-sig')
marker='<script id="kmap-data">'
assert html.count(marker)==1
assert html.split(marker,1)[1].split('</script>',1)[0].strip()==src.read_text(encoding='utf-8-sig').strip(), 'K-map page data out of sync'
assert len(groups)==5
for j,name in enumerate(['D0','D1','D2','LED_N','LED_C']):
    on = sum(1<<i for i in range(64) if reference(i//8,i%8,j))
    values = sum(1<<i for i in range(64) if factored(i//8,i%8)[j])
    terms=groups[j]['groups']
    covered=0
    for term in terms:
        cube=all_cubes[term]
        assert not cube & ~on,(name,term)
        covered |= cube
    assert covered == on == values,name
    minimum=cost(on)
    assert (len(terms),sum(6-t.count('-') for t in terms)) == minimum == (groups[j]['terms'],groups[j]['literals']), name
    print('%s: 64/64, ones=%d, minimum SOP terms=%d, literals=%d'%(name,bin(on).count('1'),*minimum))
print('PASS 320/320 entries including all four 1xx inputs. Cost counts SOP terms then literals, not hardware gates.')
