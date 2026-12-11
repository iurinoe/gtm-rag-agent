# fixtures

`recordings.json` holds real OpenAI responses (embeddings and structured generations) captured by `npm run record`. Demo mode (`npm run demo`, or any command with `DEMO=1` / no `OPENAI_API_KEY`) replays them, so the project runs without keys or network.

Each response is stored under a SHA-256 hash of its exact request (model, schema name, system prompt, user prompt). If a prompt, a knowledge chunk or a company row changes, the hash changes and replay fails loudly instead of serving a stale answer. Re-run `npm run record` after such changes.

All data in this folder is generated from the fictional companies and knowledge base in this repo.
