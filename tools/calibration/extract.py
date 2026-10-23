import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np, pickle, struct
from wpilog import read_wpilog, decode
ver, extra, entries, records = read_wpilog(sys.argv[1])
byname = {v[0]:(k,v[1]) for k,v in entries.items()}
out = {}
for name,(k,t) in byname.items():
    if t in ('double','float','int64','boolean'):
        arr = np.array([(ts/1e6, float(decode(t,p))) for ts,p in records[k]]) if records[k] else np.zeros((0,2))
        out[name] = arr
    elif t in ('string',):
        out[name] = [(ts/1e6, decode(t,p)) for ts,p in records[k]]
    elif t == 'struct:SwerveModuleState[]':
        rows=[]
        for ts,p in records[k]:
            v = struct.unpack('<%dd'%(len(p)//8), p)
            rows.append([ts/1e6]+list(v))
        out[name]=np.array(rows)
    elif t == 'struct:ChassisSpeeds':
        out[name]=np.array([[ts/1e6]+list(struct.unpack('<3d',p)) for ts,p in records[k]])
    elif t == 'float[]':
        out[name]=[(ts/1e6, decode(t,p)) for ts,p in records[k]]
    elif t == 'boolean[]':
        out[name]=[(ts/1e6, decode(t,p)) for ts,p in records[k]]
pickle.dump(out, open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/data.pkl','wb'))
print('ok', len(out))
