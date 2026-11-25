# Deskpet

A small pet that lives on your desktop: one of twelve, from a lucky bamboo to a dragon. It wanders, droops, sleeps and grows; it opens things for you; and any agent can take the controls and be it. macOS and Linux.

    npm install
    npm start

Press **option+space** and your pet opens the launcher over its head. Click to pet, drag to move, double-click to search, right-click for the rest.

## Characters

| | | Care | Grows |
|---|---|---|---|
| `sprig` | Sprig, a lucky bamboo | water, sun, petting, dancing | shoot → young bamboo → lucky bamboo → bamboo grove |
| `capybara` | Yuzu, a capybara | hot springs, watermelon, ear scratches, balancing | pup → yearling → grown capybara → hot spring sage, gaining a yuzu on its head each time |
| `dragon` | Cinder, a dragon | coals, basking, chin scratches, treasure | horns, with age. See below |
| `axolotl` | Ripple, an axolotl | fresh water, worms, boops, bubbles | larva → wriggler → axolotl → lagoon elder |
| `robot` | Rivet, a tin robot | oil, charge, polish, dancing | prototype → version 1 → version 2 → long-term support |
| `cat` | Miso, a cat | food, sunbeams, chin scratches, yarn | kitten → young cat → cat → household deity |
| `dog` | Biscuit, a dog | food, naps, belly rubs, fetch | puppy → young dog → dog → very good dog |
| `bird` | Pip, a parakeet | seeds, a covered cage, preening, singing | chick → fledgling → parakeet → songmaster |
| `hamster` | Nugget, a hamster | sunflower seeds, a fluffed nest, cuddles, the wheel | pinkie → pup → hamster → cheek champion |
| `rabbit` | Clover, a rabbit | greens, a quiet burrow, ear strokes, binkies | kit → bunny → rabbit → warren elder |
| `turtle` | Pebble, a tortoise | lettuce, basking, shell scrubs, racing | hatchling → youngster → tortoise → ancient one |

**The dragon.** Look after Cinder and it stays small. Let any need fall below half and it swells, over some hours, until it fills the screen, and from about halfway it rampages. Care shrinks it again. Only its face takes clicks while it is big, so you can still work behind it. It cannot start a rampage while the app is closed, and `"rampage": false` (or right-click → Allow rampages) keeps it small. Type `taunt` to see it without waiting.

Right-click → Character, type its name in the launcher, or set `character` in settings. Each keeps its own save and personality. To add one, write its words in `src/shared/characters.ts` and draw it in `src/renderer/art.ts`.

## Launcher

| Type | Get |
|---|---|
| `firefox` | apps, commands and care, ranked by what you use |
| `open notes`, or a leading space | open a file |
| `find notes` | show a file in its folder |
| `~/` or `/` | walk the disk |
| `12*(3+4)` | a sum; Enter copies it |
| `wiki moss` | web searches (`g` `ddg` `wiki` `gh` `yt` `maps`) |
| `> git status` | shell; output lands in the bubble |
| `? how are you`, or Tab | talk |

Cmd/ctrl+Enter does the other thing (reveals an app or file, opens a folder).

**With Alfred.** Alfred offers no way to read its results from outside, so Deskpet is its own launcher and not a true skin. It can hand any query to Alfred (last row), and `scriptFilters` in settings run scripts that print Alfred's Script Filter JSON. Alfred normally owns option+space. Give one of them a different key: either Alfred's, in its General settings, or Deskpet's, in `hotkeys`.

## Agents

Deskpet serves a local HTTP API (`127.0.0.1:4747`, bearer token) and an MCP server. See [docs/api.md](docs/api.md).

    claude mcp add deskpet -- node /path/to/deskpet/bin/deskpet.mjs mcp
    node bin/deskpet.mjs say "hello"
    node examples/agent.mjs

When no agent is listening, chat goes to the `brain` in settings: any program that reads a prompt on stdin and prints a reply. [examples/brain-claude.json](examples/brain-claude.json) uses the `claude` CLI with tools off.

## Settings

`config.json` (right-click → Settings…) reloads when saved. It sits with the token and the pet's save in `~/Library/Application Support/deskpet` or `~/.config/deskpet`.

| Key | Default | |
|---|---|---|
| `character` | `"sprig"` | |
| `hotkeys` | `["Alt+Space", "Control+Alt+Space"]` | first free one wins |
| `port` | `4747` | falls back to any free port; read at startup |
| `wander`, `voice` | `true`, `false` | |
| `rampage` | `true` | whether a neglected dragon may grow |
| `agentRun` | `"ask"` | `ask`, `allow` or `deny`. Shell, script and system commands always ask |
| `brain` | `null` | `{ "command": [...], "timeoutSeconds": 45 }` |
| `searches`, `fallbackSearch` | | `{q}` is replaced by the query |
| `scriptFilters` | `[]` | `{ "keyword", "title", "command": [...], "run": "open" \| "copy" \| "say" \| [cmd] }` |

## Linux

- Runs through XWayland on Wayland, since native Wayland does not let an app place its own windows. A compositor is needed for transparency.
- If the hotkey does not fire (common on Wayland; GNOME also uses alt+space), bind a key in your desktop's settings to `node /path/to/deskpet/bin/deskpet.mjs toggle`.
- Uses `gio` to open apps, `plocate` for files if present, and `espeak-ng` or `spd-say` for voice.

## Development

    npm run check && npm test
    npm run dist          # dmg, or AppImage and deb

`src/shared/rig.ts` is the skeleton and animations, `src/main/life.ts` the needs and growth, `src/main/server.ts` the API, `src/renderer/pet.ts` the drawing.
