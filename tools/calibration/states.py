import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from wpilog import read_wpilog, decode
ver, extra, entries, records = read_wpilog(sys.argv[1])
byname = {v[0]:(k,v[1]) for k,v in entries.items()}
def series(name):
    k,t = byname[name]
    return [(ts/1e6, decode(t,p)) for ts,p in records[k]]
for nm in ['SysIdTranslation_State','RobotMode']:
    s = series(nm); prev=None
    print('==',nm)
    for t,v in s:
        if v!=prev: print(f'{t:9.3f} {v}'); prev=v
    print(f'{s[-1][0]:9.3f} (last) {s[-1][1]}')
# schemas
for k,(n,t,m) in entries.items():
    if n.startswith('/.schema'): print(n, decode('string', records[k][0][1]))
