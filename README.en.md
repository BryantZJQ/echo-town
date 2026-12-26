# Echo Town

[Play in the browser](https://bryantzjq.github.io/echo-town/) · [Downloads](https://github.com/BryantZJQ/echo-town/releases/latest) · [中文说明](README.md)

A mechanical nightingale vanishes during a five-minute blackout. Five residents remember different parts of the evening. Can a phone call change what a witness is willing to tell you?

Echo Town is an original Chinese-language detective game built with TypeScript, React, Node.js and SQLite. It puts a small social simulation behind a playable investigation. The browser edition runs locally. The optional local service connects to DeepSeek for live dialogue and resident decisions.

[![The five districts of Echo Town](assets/showcase/town.jpg)](https://bryantzjq.github.io/echo-town/)

## A quick demonstration

1. Click the museum label **回声博物馆**, search the display case, and click the curator's portrait. Use **出示** to present the clue and press Send.
2. Open **智能体观察室** in the upper right. **对照实验** runs two copies of the same situation. In one, the caller keeps a fact private. In the other, the caller shares it. Lower trust to zero and see if the same question still unlocks testimony.
3. **DeepSeek 实录** replays [four recorded model requests](assets/example-trace.json) with timings and token counts. Replaying them costs nothing and leaves your case unchanged.

![Controlled information sharing experiment](assets/showcase/experiment.jpg)

## Run locally

For a standalone game, [download EchoTown.html](https://github.com/BryantZJQ/echo-town/releases/latest/download/EchoTown.html) and open it in a modern browser. For live dialogue, use Node.js 22.13 or newer.

```sh
git clone https://github.com/BryantZJQ/echo-town.git
cd echo-town
npm ci
npm run build
npm start
```

Open [127.0.0.1:4317](http://127.0.0.1:4317/). Alternatively, extract [the local build](https://github.com/BryantZJQ/echo-town/releases/latest/download/EchoTown-local.zip) and run `node dist/server.mjs` or double-click `start.cmd` on Windows.

Set `DEEPSEEK_API_KEY` in the server environment or a private `.env` file to enable live calls. The default model is `deepseek-flash`. Use `npm start -- --offline` to force local play. The local server only listens on loopback. Game data lives in `.data/town.sqlite`, and the browser stores the save identifier and personal notes.

Live interviews send the current question, up to three recent exchanges with that resident, selected memory labels and available choices. Calls use the two residents' separate contexts. Avoid sensitive information. A live interview uses up to one paid request, and a resident phone call uses up to two. Search, movement, experiments and verdicts use no model calls.

## Engineering notes

- [Residents](engine/residents.ts) have separate memories, relationships, goals, moods and trust. Meetings share snapshots, with provenance, deduplication and a two-hop limit. Private interview transcripts never become shareable facts.
- [Interviews](engine/dialogue.ts) and [calls](engine/telephone.ts) use constrained decisions. The model can select an allowed action and generate small talk. The engine owns evidence, fixed case facts and verdicts. A timeout or malformed choice falls back to a local policy. Free text can still be imperfect.
- [Paired experiments](engine/experiment.ts) run the same phone and interview code with controlled decisions. The two worlds never touch a player save.
- [The server](server/http.ts) validates input and serializes turns per save. [SQLite](server/store.ts) checks revisions and stores the most recent response for retry. The static browser build includes the story and its solution. This is a single-player application.
- [Offline evaluation](scripts/evaluate.ts) covers 120 location orders followed by a fixed evidence route, 12,000 proof and hypothesis combinations, and 20 ordered resident pairs with a controlled model substitute. These are regression checks, not model accuracy measurements.

Run `npm run check` and `npm run e2e`. The browser suite uses Chrome on Windows. Elsewhere, install Chromium with `npx playwright install chromium`. The optional `npm run live` smoke test makes four paid requests with a configured key.

## Credits

Original fictional setting and cast. The illustrations were generated with OpenAI's built-in image tool. See the [art prompts](assets/prompts.txt), [original PNGs](assets/original), [font license](assets/OFL.txt) and [third-party notices](assets/THIRD_PARTY.txt). The optional ocean ambience is synthesized with Web Audio.
