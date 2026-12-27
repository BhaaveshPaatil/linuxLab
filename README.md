# LinuxLab

## Live SSH

Use Node 24 and run `npm ci` once, then `npm run ssh` on each user’s computer. Open the printed loopback address. Live SSH uses a private local pairing code and automatic host fingerprint detection. Verify the first fingerprint independently before trusting it. Vercel handles no SSH connections. Read the [EC2 setup and trust guide](docs/SSH.md) before selecting a key.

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

Type `help` for the command list and `man ls` for usage tips. Tab completes names, arrow keys recall and edit input, and Ctrl+C cancels the current line. The offline tutor uses built-in explanations. The five learning modes share the active terminal.

## Learn and practise

- **Explain** gives command help. Use the sparkle button from a lesson or challenge to open the tutor with the current objective.
- **Lessons** offers 56 guided lessons across 21 topics. Each includes a demonstration, workplace example, terminal task, checklist, solution and review question. Use Browse all to search by topic or command. Practice AWS CLI, Docker, Kubernetes, Git and Terraform with the supplied commands. These examples use fixed offline data and require no credentials. Only the listed command forms are simulated. On reload the lesson selector starts at the first unfinished lesson.
- **Practice** offers eight scored challenges. Work in any order and use any supported commands. The checklist reads the active tab’s virtual state after every submission. Check work also evaluates existing files. Each checklist item has equal weight. Full completion is recorded once even if you later change files.
- **Interview** gives one multiple-choice question per module, immediate feedback and an end-of-round review. A refresh starts a new round while retaining aggregate answer counts.

- **Debug** opens one of seven isolated incident tabs. Restore a service, diagnose a port conflict, fix network connectivity, recover disk space, repair permissions, stop a runaway job or update a worker image.

All five modes work offline. The [virtual machine guide](docs/SIMULATOR.md) covers networking, packages, services, processes, the script editor and simulator limits. Live exercises use the virtual machine. Selected file-processing tasks still use historical reports under `/lab`. No external machine is involved. With Gemini configured, Practice → Browse all also offers a bonus drill. Only a fixed generation prompt is sent. The app validates the project name, report type and mode, then builds the solution and grading rules locally. A new drill replaces the previous bonus activity. Completed bonus IDs persist separately.

Open the chart icon for the progress dashboard. Overall completion counts 56 lessons and eight challenges. Topics with more incorrect than correct interview answers appear for review. The streak counts consecutive local days with a command, manual check or interview answer, including a streak ending yesterday. Active time is estimated in five-second intervals while the page is visible and within one minute of keyboard or pointer activity.

## Data and resets

- Clear removes visible output. Restart opens a fresh shell on the same virtual disk and retains packages, processes, interfaces and service state.
- Settings → Factory reset replaces only the active tab's virtual disk. Closing a terminal or refreshing the page also discards unsaved virtual data.
- Learning statistics and successful command names are stored in localStorage on this browser. Settings → Reset progress clears learning data separately and keeps virtual files.
- Automatic explanations stay local. With Gemini configured, sending a question or clicking a tutor suggestion sends the question, up to three recent chat exchanges, the current task and up to four command summaries to Google. Summaries include recognized command names, selected flags, exit codes, common error categories and standard directory names. Raw terminal input, file contents and output are excluded. Never type secrets in chat. Pattern checks cannot identify every credential.
- New conversation and tab changes clear tutor context. Gemini replies are plain text and never run automatically. The local API limits requests to ten per minute across tabs. Provider limits can be lower.

## Verify

```sh
npm test
npm run build
node tests/browser.mjs
```

The optional browser check uses installed Google Chrome and the production build. For static hosting, use `npm run build` and publish `dist/`.

See [implementation status](docs/STATUS.md) for supported features and limitations.
