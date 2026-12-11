# gtm-rag-agent

> Personal portfolio project — not a production system. All companies, people and products in this repo are fictional.

A CLI agent that takes a list of companies, qualifies each one against a B2B product's knowledge base using retrieval-augmented generation (RAG), and drafts a first outreach email, with every claim cited to the source text and an eval harness measuring how often it gets things right.

**Status:** work in progress — retrieval, qualification and email drafts work; evals are next. See [docs/plan.md](docs/plan.md).

Try it without any API key (replays recorded responses):

```bash
npm install
npm run demo
```

Full README (diagram, demo, how to run, eval results, trade-offs, limitations) comes in Phase 5.

## License

MIT
