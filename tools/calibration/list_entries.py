import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import sys
from wpilog import read_wpilog
ver, extra, entries, records = read_wpilog(sys.argv[1])
print('ver', hex(ver), 'extra', extra)
for e,(name,typ,meta) in sorted(entries.items(), key=lambda x: x[1][0]):
    r = records.get(e, [])
    t0 = r[0][0]/1e6 if r else None
    t1 = r[-1][0]/1e6 if r else None
    print(f'{e:5d} {len(r):7d} {typ:20s} {name}  [{t0}..{t1}]')
