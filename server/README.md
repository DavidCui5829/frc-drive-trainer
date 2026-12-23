# FRC Drive Trainer: server rooms

This program turns a computer into a 24/7 host for the trainer's online rooms. Players see its rooms in the trainer's
Online room list (marked "server") and join with one click, like any other room. The computer runs the matches; players
connect to it through a free Cloudflare tunnel. If the direct connection cannot open, the trainer automatically tries
the site's existing backend and Cloudflare Pages address.

- No router or port settings, no account, no domain, no cost.
- It keeps one empty room waiting at all times, opens more as rooms fill (up to what the computer can handle) and closes
  extra empty ones after 5 minutes.
- The first driver in a room is its leader and can start, restart and end matches.
- It reloads its rooms by itself when the trainer site is updated (only empty rooms; a match in progress isn't cut off).

## What the computer needs

- Any recent laptop or desktop (Windows, Mac or Linux), plugged in.
- Sleep turned off:
  - Windows: Settings > System > Power: "When plugged in, put my device to sleep after": Never. In Control Panel >
    Power Options > "Choose what closing the lid does": Do nothing (when plugged in).
  - Mac: System Settings > Battery (or Energy): turn on "Prevent automatic sleeping when the display is off". Keep the
    lid open (a closed MacBook lid sleeps).
- Internet: wired Ethernet is best. Each player in a room uses about 1.3 Mbit/s of this computer's upload (the
  server sends 60 updates a second), so a full room of 6 needs about 8 Mbit/s of upload.
- Memory: about 0.5 GB per open room.

## Setup (once)

1. Install Node.js (the LTS version) from https://nodejs.org.
2. Install Cloudflare's free `cloudflared`:
   - Windows: `winget install --id Cloudflare.cloudflared` (in PowerShell), or the installer from
     https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/
   - Mac: `brew install cloudflared` (needs Homebrew), or the download from the same page.
   - Linux: the package from the same page.
3. Download this folder: on https://github.com/DavidCui5829/frc-drive-trainer press Code > Download ZIP, unzip it, and
   open a terminal in its `server` folder.
4. Run `npm run setup` (installs the hidden browser the server uses).
5. Run `npm run bench` (about 2-5 minutes). It fills rooms with 6 fake drivers each until this computer can't keep the
   match running in real time, and saves how many rooms it can run smoothly (bench.json).

## Starting it

```
npm start
```

Give it a name for the room list with `NAME`, for example:

- Mac/Linux: `NAME="Jake's server" npm start`
- Windows (PowerShell): `$env:NAME="Jake's server"; npm start`

It prints the tunnel address once it's up, then "room ABCD open". The rooms appear in the trainer's Online screen within
a minute. Leave the window open; closing it (or Ctrl+C) takes the rooms offline.

Status page (on this computer only): http://localhost:8790/status

### Start automatically when the computer starts

- Windows: press Win+R, type `shell:startup`, Enter. In that folder make a file `trainer-server.bat` containing:
  ```
  cd /d "C:\path\to\server"
  set NAME=Jake's server
  npm start
  ```
- Mac: System Settings > General > Login Items: add a small script that runs `cd /path/to/server && NAME="Jake's server" npm start`
  (or use `launchd`).
- Linux: a systemd user service that runs `npm start` in this folder.

## Updating

The rooms follow a new version of the trainer site by themselves. When `dedicated.mjs` in this folder changes:

1. Stop the server: press Ctrl+C in its window, or close the window.
2. Put the new `dedicated.mjs` in your server's folder in place of the old one. The name, `bench.json` and the installed
   browser stay as they are.
3. Start the server the way you always do. If it reports a missing package, run `npm run setup` once and start again.

## Settings

| Variable | Default | What it does |
|---|---|---|
| `NAME` | Home server | the name in the room list (letters, numbers, spaces, `_ . -`, up to 20) |
| `MAX_ROOMS` | from `npm run bench` (else 2) | most rooms open at once |
| `PORT` | 8790 | the local port the tunnel points at (change it if something else uses 8790) |
| `SITE` | the trainer's Cloudflare site | the trainer site the rooms run |
| `CHROME_PATH` | Playwright's installed Chromium | optional path to an existing Chrome/Chromium executable |

## Good to know

- Only the trainer's game traffic goes through the tunnel; nothing else on this computer or network is reachable.
- The tunnel address changes every time the server restarts. That's fine: rooms are listed with the current address.
- If a join does not open, the trainer tries each connection for up to six seconds before moving to the next. A failed
  connection can mean an unavailable tunnel or a blocked route; it does not prove the room closed. Refresh the trainer
  and its room list before retrying. The current tunnel's `/status` URL shows whether the room is ready.
- The site fallback uses the existing free-plan Worker to forward a native WebSocket upgrade. It resolves a live room
  from the registry and permits only its validated tunnel; it is not a general proxy. No server installation change is
  needed for this fallback. Network access still needs to permit at least one route.
- If cloudflared isn't installed the server stops with a message saying so.
- Players can still host their own rooms in their browser as before; server rooms are extra, always-open rooms.
