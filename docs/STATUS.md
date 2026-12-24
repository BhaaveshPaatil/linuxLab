# Implementation status

## Phases 1 through 3

- [x] React, TypeScript, Vite, Tailwind and xterm.js workspace
- [x] Independent terminal tabs, history, completion, clear, restart and factory reset
- [x] Resizable desktop split, collapsible panes, fullscreen workspace, light and dark themes, font controls
- [x] In-memory filesystem, basic permissions, 54 commands, quoting, variables, filename patterns, pipelines, redirection and chaining
- [x] Offline command reference, automatic explanations, five-step practice and local command tracking
- [x] Command tests and Chrome smoke test
- [x] Phase 3 · Local Express Gemini API, contextual questions, error summaries, per-conversation caching and rate limits
- [ ] Phase 4 · Guided lessons, challenge validation, interviews and detailed progress
- [ ] Phase 5 · Packages, processes, services, networking and scripts
- [ ] Phase 6 · Authenticated SSH with host verification, isolation and deployment

## Scope

This is a teaching simulator with a subset of Bash and Linux command options. It has no real shell, network access from commands or live SSH. Outputs such as system identity are simulated. File permissions are simplified. There is no full POSIX access control, interactive stdin, job control or regular expression support in grep. Use files or pipes for input. Variables expand before a line runs. A command error can stop the rest of a chain. Practice checks the requested command text. Progress counts the first command of successful lines.

## Implementation history

Phase 3 added optional Gemini questions, local fallback, a rose and peach light theme, and mock-provider tests. Automatic explanations use the offline guide. Free-form answers require a working Google AI Studio key.

The initial release introduced the virtual disk and parser, connected the command engine to xterm.js, added local learning tools, and verified command behavior and key browser flows. See the Git history for subsequent changes.
Follow-up work added separate Ubuntu and generic Linux sessions and a Vercel API function. Hosted behavior was tested locally with a mock provider. Live deployment is pending.
The workspace now uses sliding environment and mode controls, warm ivory light mode and a reduced-motion-aware theme transition.
