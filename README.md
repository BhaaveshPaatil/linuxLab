# LinuxLab

Practise Linux in your browser, get feedback on the files and services you change, and troubleshoot a broken system without provisioning a server.

**[Launch LinuxLab](https://linux-lab-virid.vercel.app/)** · [Run locally](#run-locally) · [Simulator guide](docs/SIMULATOR.md) · [Live SSH setup](docs/SSH.md)

![LinuxLab showing a guided Ubuntu lesson alongside a terminal where the learner saves and reads the current username](docs/linuxlab.png)

## Try a lesson in one minute

Open **Lessons → Browse all → Linux fundamentals**. The first task asks you to save the current username in a file. Type these commands in the terminal.

```bash
whoami
whoami > ~/user.txt
cat ~/user.txt
```

The last command prints `student`. The lesson checks the contents of the virtual file, so another supported command that produces the same result can pass too. Try changing the file and checking it again.

## Choose a way to practise

| Mode | What you can do |
| --- | --- |
| Lessons | Search 56 lessons across 21 topics by command or subject. Follow 297 explained command steps across the library, complete a task and answer a review question. |
| Practice | Solve eight scored challenges in any order. Each checklist item checks the active terminal and carries equal weight. |
| Debug | Investigate seven incidents in fresh tabs. Inspect the symptoms, make repairs and retry from the original fault. |
| Scenarios | Solve 21 incidents in fresh simulated terminals. Commands and results are checked automatically. Ask for a hint or reveal a worked example for the current step. |
| Interview | Answer Linux questions, get immediate feedback and revisit weaker topics on the progress dashboard. |
| Explain | Read built-in command help or ask the optional Gemini tutor about a task or error. Copy examples and review them before running. |

Switch between **Ubuntu 24.04** and **generic Linux** to compare `cat /etc/os-release`. Each tab has its own virtual disk and command history. Use `help` to list commands, `man ls` for usage, Tab to complete names and ↑ to recall a command.

### What the simulator covers

The TypeScript shell supports 88 command names, pipelines, redirection, variables, permissions, package and service management, networking and a subset of Bash scripting. Multiline pastes open in the script editor.

AWS CLI, Docker, Kubernetes, Git and Terraform exercises use fixed sample data for the supplied command forms. For example, `aws s3 ls` shows fictional buckets. No cloud credentials, Docker daemon or Linux installation are needed. See the [simulator reference](docs/SIMULATOR.md) for limits.

## Run locally

Install Node.js 24 and npm, then run the following from a terminal.

```sh
git clone https://github.com/BhaaveshPaatil/linuxLab.git
cd linuxLab
npm ci
npm run dev
```

Open the address printed by Vite. The simulator, lessons and offline explanations work without any environment variables.

### Optional Gemini tutor

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey) and check the [model pricing](https://ai.google.dev/gemini-api/docs/pricing).
2. Copy `.env.example` to `.env` if you do not already have one. Set `GEMINI_API_KEY` there. Keep `GEMINI_MODEL` at its default or select an available model.
3. Restart the development server. Check Settings and send a question to confirm the key works.

For Vercel, import the repository root as a Vite project. Set `GEMINI_API_KEY` in the production environment and redeploy. The [tutor function](api/tutor.ts) calls Gemini on the server. Never commit the key or prefix it with `VITE_`. A static deployment of `dist/` alone uses the offline guide.

Visitors share the configured project's quota. The API allows ten requests per minute per running instance. For a public deployment, add shared rate limiting or access controls and monitor provider usage.

### Optional Live SSH

**Live SSH runs real commands on a server you control.** From the installed checkout, start the companion on your own computer.

```sh
npm run ssh
```

Open the printed loopback URL, enter the private pairing code and paste your SSH command. The companion detects the host fingerprint. Compare it with a trusted source before first use, then select your key locally. Changed fingerprints block login. Only public IPv4 destinations on port 22 and non-root usernames are supported.

The local browser and companion handle the private key in memory. The companion remembers trusted fingerprints in `~/.linuxlab/known-hosts/`. Vercel and Gemini are outside the SSH session. Disconnecting leaves the remote machine running. Read the [setup, trust and EC2 cost guide](docs/SSH.md) before connecting.

## How it works

| Component | Responsibility |
| --- | --- |
| [React workspace](client/src/main.tsx) and [xterm.js terminal](client/src/Terminal.tsx) | Manage tabs, keyboard input, terminal output and the learning panel. |
| [Shell](client/src/simulator/shell.ts) and [virtual filesystem](client/src/simulator/filesystem.ts) | Parse commands and update simulated machine state in the browser. |
| [Learning engine](client/src/learning/engine.ts) | Evaluate lesson rules against that state and report progress. |
| [Express tutor API](server/src/tutor.ts) | Validate requests and send limited context to Gemini when enabled. |
| [Local companion](server/src/ssh/companion.ts) | Connect a loopback WebSocket to an SSH session using ssh2. |

## Accounts and learning progress

Open **Account** to view your profile and progress. Guest mode works locally. With [Supabase configured](docs/ACCOUNTS.md), sign in by email or an enabled Google or GitHub provider, optionally import guest achievements, and sync progress across devices. Wait for **Synced** before closing the tab.

## Data and resets

- **Clear** removes visible output. **Restart** starts a new shell on the same virtual disk. **Factory reset** replaces the active disk. Closing a tab or reloading discards its virtual files.
- In guest mode the dashboard stores progress and successful command names in this browser's local storage. **Reset progress** clears learning data independently of virtual files.
- Automatic explanations stay local. Asking Gemini sends your question, up to three recent exchanges, the current task and up to four command summaries. Summaries can include recognized commands, selected flags, exit codes, error categories and standard directory names. The app excludes raw terminal input, file contents and output from these summaries. Keep secrets out of chat. Switching tabs or starting a new conversation clears the tutor context.

## Test the project

```sh
npm test
npm run build
node tests/browser.mjs
npm run test:live
```

The browser checks require Chrome and a production build. SSH tests use generated keys and a disposable local SSH server. They require no AWS account.

[Implementation status](docs/STATUS.md) · [Report an issue](https://github.com/BhaaveshPaatil/linuxLab/issues)
