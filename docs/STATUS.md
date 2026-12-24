# Implementation status

## Initial release · Phases 1 and 2

- [x] React, TypeScript, Vite, Tailwind and xterm.js workspace
- [x] Independent terminal tabs, history, completion, clear, restart and factory reset
- [x] Resizable desktop split, collapsible panes, fullscreen workspace, light and dark themes, font controls
- [x] In-memory filesystem, basic permissions, 54 commands, quoting, variables, filename patterns, pipelines, redirection and chaining
- [x] Offline command reference, automatic explanations, five-step practice and local command tracking
- [x] Command tests and Chrome smoke test
- [ ] Phase 3 · Gemini backend, contextual conversations and quota controls
- [ ] Phase 4 · Guided lessons, challenge validation, interviews and detailed progress
- [ ] Phase 5 · Packages, processes, services, networking and scripts
- [ ] Phase 6 · Authenticated SSH with host verification, isolation and deployment

## Scope

This is a teaching simulator with a subset of Bash and Linux command options. It has no real shell, network access from commands, live SSH or generative chat. Outputs such as system identity are simulated. File permissions are simplified. There is no full POSIX access control, interactive stdin, job control or regular expression support in grep. Use files or pipes for input. Variables expand before a line runs. A command error can stop the rest of a chain. Practice checks the requested command text. Progress counts the first command of successful lines.

## Implementation history

The initial release introduced the virtual disk and parser, connected the command engine to xterm.js, added local learning tools, and verified command behavior and key browser flows. See the Git history for subsequent changes.
