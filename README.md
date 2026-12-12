# <img src="logo/logo.svg" width="32" height="32" alt="" align="top"> Deskpet

[![underhood: model optional](https://underhood-badge.netlify.app/badges/model-optional.svg)](https://underhood-badge.netlify.app)

[![Demo: an intro card, then a ghost-flame character sits beside a notes editor and talks while text is typed; it is petted, then opens a launcher that does sums, definitions, spelling and Wikipedia; with no model it says none is connected, then Claude Code is picked in settings and it answers; it walks off the screen edge to nap, leaving a way to call it back, comes back, turns into a cat, then into a bamboo, capybara, dragon, robot and more. The desktop and editor are a staged page; the character and its windows are the real app.](media/demo.webp)](media/demo.mp4)

A small pet that lives on your desktop: one of eleven, from a lucky bamboo to a dragon. It wanders, droops, sleeps and grows; it opens things for you; and any agent can take the controls and be it. macOS and Linux.

Everything works without a model. Models add extras: the pet chatting back when no agent is connected (through your Claude Code login by default, or switched off in Settings), and natural voices and listening, which stay off until you turn them on.

    yarn install
    yarn dev     # everything on
    yarn demo    # no models: no chat brain, no voices, no listening

Press **option+space** and your pet opens the launcher over its head.

## Controls

Deskpet is a desktop app, so there are no touch controls.

| action | desktop |
|---|---|
| open the launcher | option+space (`hotkeys` in settings), or double-click the pet |
| pet it | click |
| move it | drag |
| everything else | right-click the pet, or the menu bar icon |
| run a result | Enter; cmd/ctrl+Enter does the other thing |
| talk | `?` then your words, or Tab, in the launcher |
| listen (once turned on) | option+shift+space, or 🎤 |
| tuck away / bring back | `tuck` / click the tail |
| settings | right-click → Settings…, or `settings` |

## Characters

| | | Care | Grows |
|---|---|---|---|
| `sprig` | Sprig, a lucky bamboo | water, sun, petting, dancing | shoot → young bamboo → lucky bamboo → bamboo grove |
| `capybara` | Yuzu, a capybara | hot springs, watermelon, ear scratches, balancing | pup → yearling → grown capybara → hot spring sage, gaining a yuzu on its head each time |
| `dragon` | Cinder, a dragon | coals, basking, chin scratches, treasure | horns, with age. See below |
| `axolotl` | Ripple, an axolotl | fresh water, worms, boops, bubbles | larva → wriggler → axolotl → lagoon elder |
| `robot` | Rivet, a tin robot | oil, charge, polish, dancing | prototype → version 1 → version 2 → long-term support |
| `cat` | Miso, a blue tortoiseshell cat | food, sunbeams, chin scratches, yarn | kitten → young cat → cat → household deity |
| `dog` | Rusty, a red border collie | food, naps, belly rubs, fetch | puppy → young dog → dog → very good dog |
| `bird` | Pip, a parakeet | seeds, a covered cage, preening, singing | chick → fledgling → parakeet → songmaster |
| `hamster` | Nugget, a hamster | sunflower seeds, a fluffed nest, cuddles, the wheel | pinkie → pup → hamster → cheek champion |
| `rabbit` | Clover, a rabbit | greens, a quiet burrow, ear strokes, binkies | kit → bunny → rabbit → warren elder |
| `turtle` | Pebble, a tortoise | lettuce, basking, shell scrubs, racing | hatchling → youngster → tortoise → ancient one |

**The dragon.** Look after Cinder and it stays small. Let any need fall below half and it swells, over some hours, until it fills the screen, and from about halfway it rampages. Care shrinks it again. Only its face takes clicks while it is big, so you can still work behind it. It cannot start a rampage while the app is closed, and `"rampage": false` (or right-click → Allow rampages) keeps it small. Type `taunt` to see it without waiting.

Right-click → Character, type its name in the launcher, or set `character` in settings. Each keeps its own save and personality. To add one, write its words in `src/shared/characters.ts` and draw it in `src/renderer/art.ts`.

## Tucking away

Type `tuck`, right-click → Tuck away, or push the pet against the side of the screen. It walks straight off the side of the screen for a nap, and only its tail shows. Drag the tail anywhere along either side of the screen, or across to the other one (or type `tail`); click it to bring the pet back.

While it is away it says nothing: messages wait, with a red dot by the tail and on the menu bar icon when there are some or a Claude session needs you. Talking to it or caring for it from the launcher fetches it. Cinder does not rampage while tucked away. `hide` leaves nothing on screen, `untuck` brings it back, and either lasts through a restart.

The menu bar icon has the same menu as right-clicking (`"menuBar": false` removes it). On Linux it needs a desktop with a tray; GNOME needs an extension.

## Launcher

| Type | Get |
|---|---|
| `firefox` | apps, commands and care, ranked by what you use |
| `open notes`, or a leading space | open a file |
| `find notes` | show a file in its folder |
| `~/` or `/` | walk the disk |
| `12*(3+4)` | a sum; Enter copies it |
| `wiki moss` | web searches (`g` `ddg` `wiki` `gh` `yt` `maps`) |
| `define moss`, `spell mosss` | the macOS dictionary, as in Alfred: Enter opens Dictionary, cmd+Enter has the pet read it out. Spellings copy; cmd+Enter defines them (macOS only) |
| `> git status` | shell; output lands in the bubble |
| `? how are you`, or Tab | talk |

Cmd/ctrl+Enter does the other thing (reveals an app or file, opens a folder).

**With Alfred.** If Alfred is set up on this Mac, its things work here without configuring anything:

| | |
|---|---|
| Workflows | keyword inputs, script filters and list filters, with variables, workflow settings, icons, autocomplete and the cmd modifier |
| Custom web searches | by their keywords |
| Snippets | type the keyword, or `snip name`; copies. Ones with live placeholders like `{date}` are left to Alfred |

Steps run here: scripts, AppleScript, open URL, open and reveal file, launch files, clipboard, notification, large type (both to the bubble), arguments and variables, junction, delay, trim, "is equal" filters and conditionals, and triggers within a workflow. A workflow is checked before it runs. If it reaches any other step, such as a file filter, chained inputs, iTunes or system commands, or `{clipboard}` placeholders, the query is handed to Alfred whole. Nothing is half run.

Differences: "paste to front app" only copies, `rerun` does not refresh, only the cmd modifier is used, and hotkeys, snippet expansion and clipboard history stay with Alfred. Set `"alfred": false` to turn all this off.

Alfred normally owns option+space. Give one of them a different key: either Alfred's, in its General settings, or Deskpet's, in `hotkeys`. Without Alfred, `scriptFilters` in settings runs scripts that print the same Script Filter JSON.

## Sound

Both are off until you turn them on, by right-clicking the pet or in settings. Agents cannot turn on either.

**Speak aloud** (`voice`). Each character has its own voice. The natural ones come from [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), a small speech model that runs on this computer:

    node bin/deskpet.mjs voices install   # 350 MB, plus a Python environment; needs uv or python3 3.10+

It uses about 800 MB of memory while in use and is let go after ten idle minutes. Without it, or with `"naturalVoices": false`, the Mac's own voices speak; Linux uses espeak-ng or spd-say. To recast one: `"voices": { "cat": { "name": "bf_isabella", "speed": 1, "pitch": 1.1 } }`, or mix two as `"af_heart+bf_emma"`. [Kokoro's voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) starting `a` or `b` speak English. A Mac voice works too: `{ "name": "Karen", "rate": 170 }`; `say -v '?'` lists them.

**Listen** (`listen`). Press 🎤 or option+shift+space (`listenHotkey`) and talk; it stops when you go quiet, or when you press again. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) turns it into text on this computer, the recording is deleted, and the text is sent to whoever answers chat. Speech only chats: it cannot run launcher or shell commands, or answer permission questions. The microphone is open only while the button is red.

    brew install whisper-cpp
    cd ~/Library/Application\ Support/deskpet && mkdir -p models
    curl -fL -o models/ggml-small.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin

`whisper` in settings takes another `command` or `model`.

## Agents

Deskpet serves a local HTTP API (`127.0.0.1:4747`, bearer token) and an MCP server. See [docs/api.md](docs/api.md). Settings → Claude Code plugs the MCP server and hooks into Claude Code for this folder, or unplugs them; by hand it is:

    claude mcp add deskpet -- node /path/to/deskpet/bin/deskpet.mjs mcp
    node bin/deskpet.mjs say "hello"
    node examples/agent.mjs

### Claude Code

    node bin/deskpet.mjs hooks on            # every project on this computer
    node bin/deskpet.mjs hooks on ~/code/x   # just that one
    node bin/deskpet.mjs hooks off [folder]

The pet thinks while Claude thinks, works while it works, speaks up when a session needs you, and cheers when one finishes. Hooks run in the background and pass on only the event, the session's id, folder and transcript path, the tool's name and the kind of notice.

**Thought stream.** Hover over the pet and press 📜, or right-click, or type `stream`. It unfurls a live log of each session (prompts, thinking, replies, which tools ran, errors), plus chats and anything agents send to `/v1/log`. Deskpet reads transcripts from this computer and neither keeps nor sends them; agents cannot read the stream back. Thinking appears as far as Claude Code writes it to the transcript, which is often partly or not at all. `"claude": false` in settings ignores the hooks.

When no agent is listening, the pet answers chat itself through the manunamz model switch, the same one as `@manunamz/kit/models` (and the kit itself, when it's installed). Settings → "When no agent is connected, chat with" picks the engine, or turns chat off; left on Default it follows `MODEL_ENGINE`, else Claude Code:

| engine | uses | needs |
|---|---|---|
| `claude-code` (default) | your `claude` login, as a plain question and answer: no tools, settings, hooks or MCP | Claude Code installed and signed in |
| `anthropic` | the Claude API | `ANTHROPIC_API_KEY` |
| `openai` | the OpenAI API | `OPENAI_API_KEY` |
| `local` | Ollama, LM Studio, llama.cpp or any OpenAI-compatible server | `MODEL_BASE_URL` (Ollama's by default) |
| `fake` | no model: says back what you said | nothing |

`MODEL_NAME` or the Model field picks the model. `yarn demo` always uses `fake`. A `brain` in settings, any program that reads a prompt on stdin and prints a reply, wins over all of these; [examples/brain-claude.json](examples/brain-claude.json) is one.

## Settings

Right-click → Settings…, or type `settings`, opens the settings window. It writes `config.json`, which also reloads when saved by hand; the window's last button opens it, for what the window doesn't cover (web searches, script filters, voices, the chat brain). "Start … over" there resets the pet you're looking at; the others keep their saves. It all sits with the token and the pets' saves in `~/Library/Application Support/deskpet` or `~/.config/deskpet`.

| Key | Default | |
|---|---|---|
| `character` | `"sprig"` | |
| `hotkeys` | `["Alt+Space", "Control+Alt+Space"]` | first free one wins |
| `port` | `4747` | falls back to any free port; read at startup |
| `wander` | `true` | |
| `menuBar` | `true` | an icon in the menu bar or tray |
| `voice`, `listen` | `false`, `false` | sound out and in; see Sound |
| `naturalVoices` | `true` | use Kokoro when it is installed |
| `rampage` | `true` | whether a neglected dragon may grow |
| `agentRun` | `"ask"` | `ask`, `allow` or `deny`. Shell, script, workflow and system commands always ask |
| `brain` | `null` | `{ "command": [...], "timeoutSeconds": 45 }` |
| `searches`, `fallbackSearch` | | `{q}` is replaced by the query |
| `alfred` | `true` | use what is installed in Alfred |
| `theme` | `"system"` | `system`, `light` or `dark` |
| `modelEngine`, `modelName` | `null`, `null` | who answers chat when no agent is connected; see Agents. `"off"` turns it off |
| `scriptFilters` | `[]` | `{ "keyword", "title", "command": [...], "run": "open" \| "copy" \| "say" \| [cmd] }` |

## Linux

- Runs through XWayland on Wayland, since native Wayland does not let an app place its own windows. A compositor is needed for transparency.
- If the hotkey does not fire (common on Wayland; GNOME also uses alt+space), bind a key in your desktop's settings to `node /path/to/deskpet/bin/deskpet.mjs toggle`.
- Uses `gio` to open apps, `plocate` for files if present, and `espeak-ng` or `spd-say` for voice. Natural voices play through `pw-play`, `paplay` or `aplay`.

## Development

    yarn check && yarn test
    yarn test:e2e         # drives the built app in hidden windows
    yarn dist             # dmg, or AppImage and deb

`src/shared/rig.ts` is the skeleton and animations, `src/main/life.ts` the needs and growth, `src/main/server.ts` the API, `src/renderer/pet.ts` the drawing.

## License

MIT ([LICENSE](LICENSE)), except `vendor/wisp/`: the Wisp character, which appears in the demo as a ghost-flame, is © manunamz, all rights reserved, and is not covered by this project's license. That folder is not in this repository; builds without it have no ghost, and anyone who picked it gets Rivet.
