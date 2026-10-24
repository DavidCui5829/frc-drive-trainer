# Imported robots

One folder per robot made with `npm run import-robot -- robots/<key> ...` (README section 6.6):

- `robot.json`: the team's description (kind, component roles, overrides). This is the file you edit.
- `profile.json`, `report.md`: written by the importer. `report.md` says where every value came from.
- `model.glb`: the robot model, when the importer built one from the CAD.

`python3 build.py` adds every folder that has a `profile.json` to the robot menu.
