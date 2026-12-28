# Implementation status

## Phases 1 through 8

- [x] React, TypeScript, Vite, Tailwind and xterm.js workspace
- [x] Independent terminal tabs, history, completion, clear, restart and factory reset
- [x] Resizable desktop split, collapsible panes, fullscreen workspace, light and dark themes, font controls
- [x] In-memory filesystem, basic permissions, 88 command names, quoting, variables, filename patterns, pipelines, redirection and chaining
- [x] Offline command reference, automatic explanations, local command tracking and state-based practice
- [x] Command tests and Chrome smoke test
- [x] Phase 3 · Local Express Gemini API, contextual questions, error summaries, per-conversation caching and rate limits
- [x] Phase 4 · 56 guided lessons, eight challenges, optional Gemini bonus drills, interview rounds and local progress dashboard
- [x] Phase 5 · Virtual packages, processes, services, networking, bounded shell scripts, script editor and seven debugging cases
- [x] Phase 6 · Separate Live SSH page, authenticated gateway, host verification, local integration tests
- [x] Phase 7 · Per-user local SSH companion with private pairing, public IPv4 filtering, destination review and local key selection. Hosted SSH disabled.
- [ ] Verify a real authorized EC2 instance
- [x] Phase 8 · Optional Supabase sign-in, profile editing and account progress sync with mock browser tests
- [ ] Connect Supabase and verify production sign-in and row isolation using [the setup guide](ACCOUNTS.md)

## Scope

This is a teaching simulator with a subset of Bash and Linux command options. Simulation has no real shell or network access. The separate [Live SSH page](SSH.md) connects to an authorized remote machine. Outputs such as system identity are simulated. File permissions are simplified. There is no full POSIX access control, interactive stdin, job control or regular expression support in grep. Use files or pipes for input. Variables expand per pipeline. See the [virtual machine guide](SIMULATOR.md) for supported script syntax and execution limits. Practice checks the resulting filesystem, working directory and environment variables. Successful commands in chains and pipelines count individually. Some text-processing challenges use fixed reports under `/lab`.

## Implementation history

Phase 5 connected package and service state to process lists, listeners, virtual HTTP responses and the journal. The Debug panel tracks repairs in separate tabs. The script editor writes only to virtual files. Tests run all incident solutions on both profiles.

Phase 4 added JSON learning content, automatic checklist validation, interview review and a dashboard. The learning tests execute every built-in solution on both profiles. Browser tests cover saved progress, reset, a complete interview and a bonus drill with mocked Gemini responses.

Phase 3 added optional Gemini questions, local fallback, a rose and peach light theme, and mock-provider tests. Automatic explanations use the offline guide. Free-form answers require a working Google AI Studio key.

The initial release introduced the virtual disk and parser, connected the command engine to xterm.js, added local learning tools, and verified command behavior and key browser flows. See the Git history for subsequent changes.
Follow-up work added separate Ubuntu and generic Linux sessions and a Vercel API function. Hosted behavior was tested locally with a mock provider. The workspace is deployed on Vercel.
The workspace now uses sliding environment and mode controls, warm ivory light mode and a reduced-motion-aware theme transition.
