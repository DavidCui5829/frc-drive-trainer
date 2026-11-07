"""Audit whole-file gyro versus encoder ranges, without fitting or runtime changes.

Run from repository root: python3 tools/calibration/audit_ground.py [logs...]
These are whole-file ranges, not synchronized maneuver errors or carpet calibration.
"""
import json
import math
from pathlib import Path
import struct
import sys
from wpilog import read_wpilog, decode


def audit(path):
    _, _, entries, records = read_wpilog(path)
    result = {"log": str(path)}
    for entry, (name, typ, _) in entries.items():
        if name.endswith(("Pigeon2-25/Yaw", "Pigeon2-25/AngularVelocityZWorld",
                          "TalonFX-2/Velocity", "TalonFX-2/StatorCurrent")):
            values = [decode(typ, payload) for _, payload in records[entry]]
            values = [v for v in values if isinstance(v, (int, float)) and math.isfinite(v)]
            if values:
                result[name] = {"min": min(values), "max": max(values), "range": max(values)-min(values)}
        if name.endswith("DriveState/Speeds") and typ == "struct:ChassisSpeeds":
            omega = [abs(struct.unpack('<3d', payload)[2]) for _, payload in records[entry] if len(payload) == 24]
            if omega:
                result["encoderDerivedOmegaMaxRadPerSec"] = max(omega)
    return result


if __name__ == '__main__':
    paths = [Path(p) for p in sys.argv[1:]] or sorted((Path(__file__).parent/'logs').glob('*.wpilog'))
    if not paths:
        raise SystemExit('No wpilog files found')
    print(json.dumps([audit(path) for path in paths], indent=2))
