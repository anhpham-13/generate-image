# generate-image skill

Automates ChatGPT image generation (DALL-E) using dedicated browser profiles with persistent login sessions.

## Requirements

- Node.js 18 or later
- Google Chrome installed
- ChatGPT Plus or Pro account (DALL-E access required)

## Quick start

### 1. Install dependencies

```bash
cd .claude/skills/generate-image
npm install
```

### 2. Set up a profile (first time only)

```bash
npx ts-node scripts/setup-profile.ts acc1
```

Chrome opens and navigates to chatgpt.com. Log in with your ChatGPT account, then come back to the terminal and press Enter. The session is saved to `profiles/acc1/` and reused on every future run — no passwords stored.

Repeat for additional accounts:

```bash
npx ts-node scripts/setup-profile.ts acc2
npx ts-node scripts/setup-profile.ts acc3
```

### 3. Generate an image

```bash
npx ts-node scripts/generate-image.ts "a cute cat wearing sunglasses"
```

The image is saved to `./images/` in your project root.

Specify a different profile:

```bash
npx ts-node scripts/generate-image.ts --profile=acc2 "a cute cat wearing sunglasses"
```

Run across multiple profiles:

```bash
npx ts-node scripts/generate-image.ts --profile=acc1,acc2,acc3 "a futuristic city at sunset"
```

Run across all set-up profiles at once:

```bash
npx ts-node scripts/generate-image.ts --all "a futuristic city at sunset"
```

### 4. Use as a Claude Code skill

Once the skill is installed, type in any Claude Code session:

```
/generate-image a cute cat wearing sunglasses
/generate-image --profile=acc2 a glowing neon landscape
```

Claude runs the generation script automatically and reports the saved image path.

---

## File structure

```
.claude/skills/generate-image/
├── SKILL.md                     ← Claude Code skill descriptor
├── README.md                    ← This file
├── package.json                 ← Node dependencies
├── tsconfig.json                ← TypeScript settings for ts-node
├── .env.example                 ← Copy to .env and set CHROME_PATH if needed
├── .gitignore                   ← Ignores profiles/ (contains session cookies)
├── profiles/                    ← Created at runtime, ignored by git
│   ├── acc1/                    ← Browser profile for account 1
│   ├── acc2/                    ← Browser profile for account 2
│   ├── acc3/                    ← Browser profile for account 3
│   ├── acc4/                    ← Browser profile for account 4
│   └── acc5/                    ← Browser profile for account 5
├── images/                      ← Downloaded images (created at runtime)
├── screenshots/                 ← Debug screenshots on error (created at runtime)
└── scripts/
    ├── setup-profile.ts         ← Interactive login setup
    ├── generate-image.ts        ← CLI entry point
    ├── list-profiles.ts         ← Reports ready/available profile slots
    └── lib/
        ├── config.ts            ← Paths, Chrome path, profile names
        ├── browser.ts           ← launchPersistentContext + download utilities
        └── chatgpt.ts           ← ChatGPT navigation and image wait logic
```

---

## How session persistence works

`launchPersistentContext` (Playwright) opens Chrome pointed at a real on-disk profile directory (`profiles/acc1/`). That directory stores cookies, including the ChatGPT login session, exactly like a normal Chrome profile. Subsequent runs reuse that directory — no login needed.

**Before running:** Chrome must be fully closed. Chrome locks its profile folders while running, which prevents Playwright from opening the same profile.

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `CHROME_PATH` | OS default | Full path to `chrome.exe` or equivalent |

Copy `.env.example` to `.env` and set `CHROME_PATH` if Chrome is not in the standard location.

---

## Troubleshooting

**"User data directory is already in use"** — Close all Chrome windows, then retry.

**"Profile not set up"** — Run `npx ts-node scripts/setup-profile.ts acc1` first.

**"Prompt sent in guest mode"** — Re-run setup for that profile; the session expired.

**"Cloudflare verification required"** — Open Chrome manually for that profile, complete the Cloudflare check, close Chrome, then run again.

**"Image generation timed out"** — Increase `IMAGE_GENERATION_TIMEOUT_MS` in `scripts/lib/chatgpt.ts`.

**Chrome not found** — Set `CHROME_PATH` in `.env`.
