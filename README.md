# LinuxLab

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
- Questions and terminal input stay in the current page. No AI provider or SSH connection is configured.

## Verify

```sh
npm test
npm run build
node tests/browser.mjs
```

The optional browser check uses installed Google Chrome and the production build. For static hosting, use `npm run build` and publish `dist/`.

See [implementation status](docs/STATUS.md) for supported features and limitations.
