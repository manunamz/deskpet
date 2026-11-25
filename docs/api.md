# Agent API

Base `http://127.0.0.1:<port>/v1`. The port is in `connection.json` and the token in `token`, both in the settings folder. Send `Authorization: Bearer <token>` and, so the user knows who is asking, `X-Agent-Name`. Requests from web pages are refused. Errors are `{ "error": "..." }`.

## Hear

| | |
|---|---|
| `GET /events` | Server-sent events. `?types=a,b` filters; `Last-Event-ID` or `?after=` replays |
| `GET /inbox?wait=50&after=<cursor>` | Long poll for the same events. Defaults to `user.message` and `command.invoked` |
| `GET /state` | Mood, needs, position, status, `cursor` |
| `GET /capabilities` | Every animation, emotion, prop and joint |

Being subscribed to `user.message` makes you the one who answers: the pet shows it is thinking until you `say` something, and gives up after two minutes.

## Speak

| | |
|---|---|
| `POST /say` | `{ text, emotion?, animation?, voice? }`. `voice: false` keeps it silent; sound itself is the user's to turn on |
| | To stream: `{ text, done: false }` returns `id`; then `{ id, text, append: true, done: false }`; finish with `done: true` |
| `POST /ask` | `{ text, choices?: up to 4, input?, timeout?: seconds }` → `{ answer }`, null if ignored |
| `POST /status` | `{ status: "idle" \| "listening" \| "thinking" \| "working" }` |

## Think aloud

| | |
|---|---|
| `POST /log` | `{ text, kind? }` adds a line to the thought stream; kind is `thought`, `said`, `did`, `error` or `note` |
| `POST /stream` | Unfurls it or rolls it up. It cannot be read back |

## Move

| | |
|---|---|
| `POST /animate` | `{ name, times? }`, or `{ keyframes: [{ t, pose, prop? }], loop? }`. `times: 0` loops |
| `POST /pose` | `{ pose: { armL: 120 }, ms }` |
| `POST /emotion` | `{ name, ms }` |
| `POST /move` | `{ x, y? }`, each 0 to 1 |
| `POST /stop` | |

`t` is milliseconds. Joints left out rest. Values past a joint's range are clamped; unknown joints are an error.

    {"keyframes":[{"t":0,"pose":{}},{"t":200,"pose":{"armL":150,"lean":10},"prop":"sparkle"},{"t":600,"pose":{}}]}

## Launch

| | |
|---|---|
| `GET /search?q=` | Same syntax the user types, without script filters |
| `POST /run` | `{ id }` from a search → `{ ran, reason? }`. Asks the user first, per `agentRun` |
| `POST /commands` | `{ id, title, subtitle?, keyword?, glyph? }` adds a launcher entry; choosing it sends you `command.invoked` with `{ id, arg }` |
| `GET /commands`, `DELETE /commands/:id` | Commands last until the app quits |
| `POST /bar` | Toggles the launcher |
| `POST /tuck` | `{ to?: "tucked" \| "hidden" \| "no", side?: "left" \| "right", y?: 0 to 1 }`. Tucks the pet away, hides it, or brings it back; `away` in `GET /state` says which. While it is away, what you say waits and questions can time out unseen |
| `POST /care` | `{ action: "water" \| "sun" \| "pet" \| "play" }`, or the character's own verb (Yuzu: `soak`, `snack`, `scratch`, `balance`). `GET /state` lists them under `care`, with `needNames` for what the needs mean, plus `size` and `rampaging` |

## MCP

`node bin/deskpet.mjs mcp` exposes all of this as tools. To be the pet, call `pet_wait_for_user` in a loop and answer with `pet_say`.
