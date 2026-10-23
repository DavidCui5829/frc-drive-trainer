import struct, sys
from collections import defaultdict

def read_wpilog(path):
    with open(path,'rb') as f:
        data = f.read()
    assert data[:6] == b'WPILOG', data[:6]
    ver = struct.unpack_from('<H', data, 6)[0]
    exlen = struct.unpack_from('<I', data, 8)[0]
    extra = data[12:12+exlen].decode(errors='replace')
    pos = 12+exlen
    entries = {}   # id -> (name, type, metadata)
    records = defaultdict(list)  # id -> list of (ts, payload bytes)
    n = len(data)
    while pos < n:
        h = data[pos]; pos += 1
        idl = (h & 0x3) + 1
        szl = ((h >> 2) & 0x3) + 1
        tsl = ((h >> 4) & 0x7) + 1
        if pos + idl + szl + tsl > n: break
        eid = int.from_bytes(data[pos:pos+idl],'little'); pos += idl
        sz = int.from_bytes(data[pos:pos+szl],'little'); pos += szl
        ts = int.from_bytes(data[pos:pos+tsl],'little'); pos += tsl
        payload = data[pos:pos+sz]; pos += sz
        if eid == 0:
            ctype = payload[0]
            if ctype == 0:
                e = struct.unpack_from('<I', payload, 1)[0]
                p = 5
                l = struct.unpack_from('<I', payload, p)[0]; p += 4
                name = payload[p:p+l].decode(errors='replace'); p += l
                l = struct.unpack_from('<I', payload, p)[0]; p += 4
                typ = payload[p:p+l].decode(errors='replace'); p += l
                l = struct.unpack_from('<I', payload, p)[0]; p += 4
                meta = payload[p:p+l].decode(errors='replace'); p += l
                entries[e] = (name, typ, meta)
        else:
            records[eid].append((ts, payload))
    return ver, extra, entries, records

def decode(typ, payload):
    if typ == 'double': return struct.unpack('<d', payload)[0]
    if typ == 'float': return struct.unpack('<f', payload)[0]
    if typ == 'int64': return struct.unpack('<q', payload)[0]
    if typ == 'boolean': return payload[0] != 0
    if typ in ('string','json'): return payload.decode(errors='replace')
    if typ == 'double[]': return list(struct.unpack('<%dd' % (len(payload)//8), payload))
    if typ == 'float[]': return list(struct.unpack('<%df' % (len(payload)//4), payload))
    if typ == 'int64[]': return list(struct.unpack('<%dq' % (len(payload)//8), payload))
    if typ == 'boolean[]': return [b != 0 for b in payload]
    return payload
