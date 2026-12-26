# Optional local AI construction bridge

**Preview only in this release.** My Space Station runs offline without this service. The formal Wallpaper Engine wallpaper has no trusted authorization UI for the external construction endpoint yet. Do not put a token in a wallpaper URL, project properties, source code, save or public repository. The native desktop pet's existing telemetry/control interface is separate.

## Start a session

1. Extract the full package. Open a local terminal in `AIBridge` and run `python broker.py` (Python 3.10+; standard library only). Review the prompt and type `ENABLE` yourself. No installation, account or AI provider is required. The broker listens only at `http://127.0.0.1:37642`.
2. Open the supplied offline **demo.html** in the wallpaper source directory. Open the web pet, choose Construction, then Local AI connection. Enter port 37642 and the **Wallpaper-only token** from the private terminal. Review and explicitly confirm. Do not give the AI client this token.
3. Give a trusted local AI client the distinct **AI client token** for this session. It must send structured JSON to the fixed loopback endpoint. Keep the token out of shared transcripts and logs. Neither AI token nor wallpaper token is saved by the broker. They expire when the broker stops.
4. To revoke access, select Disconnect and disable AI in the preview and stop the broker with Ctrl+C. The wallpaper stops polling while hidden/paused, revokes its own authorization when explicitly disabled, and can resume only if still authorized. No broker means normal offline operation. A task already accepted into the durable construction queue does not disappear on disconnect.

The preview may use temporary storage. Test with a separate retained package, not a live progression you cannot replace. A real browser can block file-origin loopback requests depending on its security policy. Do not weaken browser security, allow remote origins, or run a reverse proxy. These files were tested using actual loopback HTTP, actual JavaScript runtime, and explicit file-origin request headers in a cloud test; the native Wallpaper Engine/browser UI was not exercised.

## API

Send `Authorization: Bearer <AI client token>`. POST uses `Content-Type: application/json`, UTF-8, max 2048 bytes. GET has no body.

| Method | Path | Meaning |
|---|---|---|
| GET | /v1/build-state | Read actual modules, ports, resources, queue and state version |
| POST | /v1/preview | Validate a proposed command; does not enqueue or reserve materials |
| POST | /v1/commands | Submit a validated structured command to the existing queued construction executor |

Use a unique stable ASCII command ID for each new request; do not use the reserved `manual-` prefix. After preview, submit the same JSON. A stale or unsafe plan can still be rejected at submit or execution. For retries after an interrupted/unknown result, reuse exactly the same ID and body. Never create a new ID just to retry.

Allowed closed schema (examples only; choose actual IDs and operations from build-state):

```json
{"schema":1,"id":"ai-add-001","action":"add","parentId":0,"direction":"-x","moduleType":"storage"}
{"schema":1,"id":"ai-up-001","action":"upgrade","targetId":26,"level":2}
{"schema":1,"id":"ai-maint-001","action":"maintenance","targetId":26}
{"schema":1,"id":"ai-remove-001","action":"remove","targetId":26}
{"schema":1,"id":"ai-replace-001","action":"replace","targetId":26}
{"schema":1,"id":"ai-cargo-001","action":"resupply","kind":"cargo"}
```

Each line is a separate JSON request, not a single multi-command body. Add directions = +x,-x,+y,-y,+z,-z; module type must appear in current catalog; upgrades only one adjacent supported level; supplies = fuel or cargo. Core protection, occupied ports, volumes, energy/fuel/material reserves, safe routes, actual parts/task execution and persistence are enforced by the wallpaper, not overridden by the broker. At most one relay request is active; 12 requests/s and 3 submissions/s; 8-second relay deadline. Invalid authentication, origin, path, body and methods are rejected. Local same-session applications possessing the corresponding token are trusted by explicit user authorization. Do not expose the service through a tunnel, LAN, reverse proxy or external site.

HTTP 200 preview/read/duplicate, 202 queued, 409 reused ID with changed payload, 422 safety rejection, 429 rate/busy (retry later), 503 offline/state/persistence pending, 504 unknown outcome (retry identical ID rather than changing it). Receipt fields distinguish preview, accepted, queued and idempotent. A receipt is **not** installation completion. Poll build-state for actual task status.

Python client example: read the secret interactively, not in command-line arguments.

```python
from getpass import getpass
from urllib.request import Request, urlopen
import json
token = getpass("AI client token: ")
base = "http://127.0.0.1:37642"
headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
with urlopen(Request(base + "/v1/build-state", headers=headers), timeout=12) as r:
    state = json.load(r)
print(state["state"])
```

## Verification and future scope

Maintainers: run `python AIBridge/qa-broker.py Source/Wallpaper` from the extracted package root (Node.js 18+ required for test only). It runs a real local Python HTTP server and actual current JS construction runtime, verifies preview, queue, idempotence, storage, role isolation, bad Host/origin, limits and suspension. No user computer tests are implied.


Repository / 项目仓库: https://github.com/G1itchFun/my-space-station
