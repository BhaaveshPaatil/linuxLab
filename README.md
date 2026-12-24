# LinuxLab

## Connect Gemini locally

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) using a project without billing. Check [model pricing](https://ai.google.dev/gemini-api/docs/pricing) before changing models. The app cannot check the billing tier on your key.
2. In the project root, copy `.env.example` to `.env` if it does not exist. In PowerShell use `if (!(Test-Path .env)) { Copy-Item .env.example .env }`.
3. In `.env`, paste the key after `GEMINI_API_KEY=`. Keep `GEMINI_MODEL=gemini-3.1-flash-lite` for the default model. Never use a VITE_ prefix or commit the key.
4. Restart `npm run dev`. Check Settings for the configured model and ask the tutor a question. A Gemini response confirms the key works. An empty key selects offline mode.

The local Express API runs inside Vite during development and preview. A static build alone uses the offline guide.

## Host the tutor on Vercel

Import this repository as a Vite project from its root so Vercel includes the Node function in `api/tutor.ts`. Under Project Settings → Environment Variables add `GEMINI_API_KEY` for Production, then redeploy. Optionally set `GEMINI_MODEL`. Do not prefix secrets with `VITE_`. Check `/api/tutor` for enabled status and send a question to verify Google accepts the key.

Visitors share the project’s Google quota without seeing the key. No visitor account is required. The endpoint checks the browser origin and allows ten requests per minute per running instance. This is not authentication or a global quota cap. Use a project without billing. For a public launch, configure a shared rate limit or access controls to prevent quota exhaustion. No key is needed for the offline guide.

## Switch environments

Use the top selector to switch between Ubuntu 24.04 and generic Linux. Ubuntu is a Linux distribution. Both simulations use the same Bash command subset, with separate virtual disks and shell histories. Compare `cat /etc/os-release` and `uname -a`. Switching tabs resets the tutor conversation.

Practise Linux commands in a browser-based Ubuntu-style terminal. Each tab runs a TypeScript simulator with its own in-memory files. No Linux installation, API keys, Docker or server required.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. In LinuxLab, try the following commands.

```bash
mkdir devops
cd devops
echo "first deployment" > notes.txt
cat notes.txt
grep ERROR /var/log/app.log | wc -l
ls -la
```

Type `help` for the command list and `man ls` for usage tips. Tab completes names, arrow keys recall and edit input, and Ctrl+C cancels the current line. The offline tutor uses built-in explanations. Select Practice to try five navigation tasks from a fresh terminal.

## Data and resets

- Clear removes visible output. Restart opens a fresh shell on the same virtual disk.
- Settings → Factory reset replaces only the active tab's virtual disk. Closing a terminal or refreshing the page also discards unsaved virtual data.
- Successful command names are stored in localStorage. Settings → Reset progress clears that list separately.
- Automatic explanations stay local. With Gemini configured, sending a question or clicking a suggestion or hint sends the question, up to three recent chat exchanges, the current task and up to four command summaries to Google. Summaries include recognized command names, selected flags, exit codes, common error categories and standard directory names. Raw terminal input, file contents and output are excluded. Never type secrets in chat. Pattern checks cannot identify every credential.
- New conversation and tab changes clear tutor context. Gemini replies are plain text and never run automatically. The local API limits requests to ten per minute across tabs. Provider limits can be lower.

## Verify

```sh
npm test
npm run build
node tests/browser.mjs
```

The optional browser check uses installed Google Chrome and the production build. For static hosting, use `npm run build` and publish `dist/`.

See [implementation status](docs/STATUS.md) for supported features and limitations.
