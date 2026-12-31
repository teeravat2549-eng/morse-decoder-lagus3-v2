"""Plan A, measured against the previous X2 release, separate from the main-site and historical X2 comparisons.
Usage: python -B tools/check-r4.py (or give a baseline JSON array [model, paths, order]).
"""
import csv
from decimal import Decimal
import json
import math
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
PARENT = '11fa32b399045330bb8ffac5e25a07d047b70323'


def data(name, previous=False):
    if previous:
        raw = subprocess.check_output(['git', 'show', PARENT + ':x2/' + name], cwd=ROOT)
    else:
        raw = (ROOT / name).read_bytes()
    return json.JSONDecoder().raw_decode(raw.decode('utf-8-sig').split('=', 1)[1].lstrip())[0]


def rows(name):
    with (ROOT / name).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]


def main():
    model, paths = data('eight-model.js'), data('eight-paths.js')
    order = data('qd-order.js')['order']
    if len(sys.argv) == 2:
        old, previous, old_order = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
    else:
        old, previous = data('eight-model.js', True), data('eight-paths.js', True)
        old_order = data('qd-order.js', True)['order']
    assert model == old, 'Part, IC, terminal or net changed'
    assert len(paths) == len(previous) == 271
    changed = {i for i, (a, b) in enumerate(zip(previous, paths), 1) if a != b}
    # W number -> net, endpoints, installed position, bends, cut length including 6 mm at each end.
    expected = {
        224: ('S0', 'L4 a46', 'R4 a45', 226, 15, 213.40),
        230: ('S2', 'L4 b50', 'R4 b29', 217, 8, 145.68),
        235: ('S4', 'R4 a13', 'R4 a30', 216, 8, 82.18),
        250: ('S7', 'R4 a17', 'R4 a33', 177, 5, 77.96),
        253: ('S7', 'L4 a16', 'R4 b17', 178, 7, 214.26),
    }
    assert changed == set(expected), ('Expected exactly the five Plan A paths', sorted(changed))
    old_order.remove(235)
    old_order.insert(old_order.index(230), 235)
    assert order == old_order, 'W235 must move just ahead of W230'
    steps = rows('QD-order.csv')
    assert [r[1] for r in steps] == ['W'+str(n) for n in order]
    for i, row in enumerate(steps, 1):
        w = model['wires'][order[i-1]-1]
        assert row[:5] == [str(i), w['id'], w['net'], w['fromLabel'], w['toLabel']]
    cuts = {int(r[0][1:]): r for r in rows('LAGUS3-eight-wire-cuts.csv')}
    assert rows('X2-R4.csv') == [
        [str(i), *cuts[n]] for i, n in enumerate(order, 1) if n in expected
    ], 'Plan A work list must match every cut, bend and step in assembly order'
    assert len(cuts) == 266 and sum(Decimal(v[10]) for v in cuts.values()) == Decimal('16920.38')
    assert sum(len(paths[i-1])-2 for i in cuts) == 1035
    for n, row in cuts.items():
        path = paths[n-1]
        for j, (a, b) in enumerate(zip(path, path[1:])):
            if j and j < len(path)-2 and a[1] != b[1]:
                assert abs(a[1]-b[1]) >= 2.54-1e-6, (n, j)
        if n not in expected:
            continue
        net, term_a, term_b, step, bends, cut = expected[n]
        assert (row[1], row[4], row[6]) == (net, term_a, term_b)
        assert order[step-1] == n and len(path)-2 == bends and float(row[10]) == cut
        assert math.isclose(sum(math.dist(a,b) for a,b in zip(path,path[1:]))+12, cut)
        assert {pt[1] for pt in path} == {0, .8, 3.34}
    assert [n for n in cuts if max(p[1] for p in paths[n-1]) >= 4] == [181]
    print('PASS Plan A: only W224 W230 W235 W250 W253. All original holes, order, 266 cuts, 1035 bends, no short internal lifts.')


if __name__ == '__main__':
    main()
