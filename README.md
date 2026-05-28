# AI Roundtable

> Ask 4 AI agents with different stances. Watch them argue, challenge each other, and converge on consensus — instead of one bland averaged answer.

**🔗 Live demo:** [muzi.studio/tools/ai-roundtable](https://muzi.studio/tools/ai-roundtable)

---

## Why this exists

A single LLM gives you one smoothed-over answer. Real decisions need tension — an optimist, a skeptic, a pragmatist, a contrarian. This tool runs 4 AI agents with assigned stances, lets them debate your question across rounds, then synthesizes where they agree and disagree.

Good for: hard decisions, pre-mortems, stress-testing an idea, seeing blind spots.

## Features

- 🎭 **4 distinct agent stances** — they genuinely disagree, not just rephrase
- 🔄 **Multi-round debate** — agents respond to each other, not just the prompt
- 🤝 **Consensus synthesis** — final summary of agreement + open tensions
- 🌐 Bilingual UI (EN + ZH)

## ⚠️ Backend required

This is the **frontend code**. The debate runs through a backend endpoint (`/api/roundtable`) that orchestrates multiple LLM calls. To run it yourself:

1. Copy [`src/page.tsx`](src/page.tsx) + [`src/roundtable.tsx`](src/roundtable.tsx) to `app/[locale]/tools/ai-roundtable/`
2. **Implement your own `/api/roundtable` route** — takes a question, runs N agents × M rounds against your LLM, streams back the debate
3. Replace muzi.studio-internal imports (`@/lib/json-ld`, `@/lib/analytics`, `@/i18n/navigation`, `next-intl`, `<NextStep>`, `<LeadCapture>`)

The agent-orchestration prompts live in the backend (not included), but the frontend shows the full multi-agent debate UX.

## License

MIT — see [LICENSE](LICENSE).

## About

Built by [Muzi](https://muzi.studio). Other open-source tools:

- [Claude Code Cost Estimator](https://github.com/Muzili919/claude-code-cost-estimator)
- [AI API Calculator](https://github.com/Muzili919/ai-api-calculator)
- [Chinese AI Model Pricing](https://github.com/Muzili919/ai-model-compare)

[muzi.studio](https://muzi.studio) · [X @MUZILI28919](https://x.com/MUZILI28919) · [GitHub @Muzili919](https://github.com/Muzili919)
