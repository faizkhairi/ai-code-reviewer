# AI Code Reviewer

![CI](https://github.com/faizkhairi/ai-code-reviewer/actions/workflows/ci.yml/badge.svg)

Get instant AI-powered code reviews with streaming output.

**[Live demo](https://ai-code-reviewer-two-pi.vercel.app)**

![AI Code Reviewer](docs/screenshot.png)

Choose between OpenAI GPT-4o and Claude Sonnet, select a review focus (general, security, performance, or bug detection), and receive detailed, actionable feedback.

## Features

- **Multi-provider AI** — Toggle between OpenAI GPT-4o and Claude Sonnet
- **4 Review Types** — General, Security, Performance, Bug Detection
- **Streaming Output** — Watch the review appear in real-time with markdown rendering
- **19 Languages** — TypeScript, Python, Go, Rust, Java, and more
- **Review History** — Last 50 reviews saved in localStorage
- **Syntax Highlighting** — Code blocks rendered with proper formatting

## Tech Stack

| Technology | Purpose |
|---|---|
| [Next.js 16](https://nextjs.org/) | React framework (App Router) |
| [Vercel AI SDK](https://sdk.vercel.ai/) | Streaming AI responses |
| [OpenAI](https://openai.com/) | GPT-4o model |
| [Anthropic](https://anthropic.com/) | Claude Sonnet model |
| [react-markdown](https://github.com/remarkjs/react-markdown) | Markdown rendering |
| [Tailwind CSS](https://tailwindcss.com/) | Styling |
| [Vitest](https://vitest.dev/) | Testing |

## Getting Started

### Prerequisites

- Node.js 18+
- API key for at least one provider:
  - [OpenAI API key](https://platform.openai.com/api-keys)
  - [Anthropic API key](https://console.anthropic.com/)

### How keys are used

- **Demo mode** replays pre-computed reviews in the browser. No API call is made.
- **Live mode** is bring-your-own-key: the key you enter is sent as `X-API-Key` and used for that request only. `/api/review` returns 401 without it, so the server's keys are never spent on anonymous traffic. Requests are capped at 20,000 characters of code.
- **Server keys** (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY` in `.env`) are used only by the GitHub App PR-review job, which verifies a QStash signature before running.

### Setup

```bash
# Clone the repo
git clone https://github.com/faizkhairi/ai-code-reviewer.git
cd ai-code-reviewer

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Add your API keys to .env
# OPENAI_API_KEY=sk-...
# ANTHROPIC_API_KEY=sk-ant-...

# Start dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and start reviewing code.

GitHub sign-in and the bot install pages are offered only when `AUTH_SECRET`, `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` are all set. Without them the reviewer still works and the UI says sign-in is not enabled.

## Project Structure

```
ai-code-reviewer/
├── app/
│   ├── page.tsx                  # Main review page (streaming)
│   ├── history/page.tsx          # Review history browser
│   └── api/review/route.ts       # Streaming AI endpoint
├── components/
│   ├── CodeEditor.tsx            # Code input + language selector
│   ├── ProviderToggle.tsx        # OpenAI / Claude switch
│   ├── ReviewTypeSelector.tsx    # 4 review type buttons
│   ├── ReviewOutput.tsx          # Streaming markdown output
│   └── HistoryList.tsx           # Review history list
├── lib/
│   ├── prompts.ts                # System prompts per review type
│   ├── providers.ts              # AI provider config
│   └── history.ts                # localStorage history manager
└── tests/
    ├── prompts.test.ts           # Prompt generation tests
    └── history.test.ts           # History CRUD tests
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest tests |

## License

MIT
