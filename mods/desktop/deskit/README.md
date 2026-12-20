# deskit

A Claude Code mod for the **desktop app only** (it does nothing in the terminal, VS Code or mobile).

- **Two themes**, both with rounded orange message bubbles:
  - **Jet Black** (dark): a pure black page, a near-black message box, bubbles #A3501F with white text.
  - **Paper White** (light): a soft white page, a white message box, bubbles #D97757 with black text.
  - Claude's replies: pure white text on Jet Black, pure black on Paper White, orange semibold headings, and tool-call rows tinted orange.
- **Under the message box**: the context window's fill and the prompt cache's time left, coloured as they rise or run down.
- **↑ button**: sends what is in the message box as your message, leaving dictation running.
- **☰ button**: opens your saved prompt templates above the message box; a click sends one to Claude (or runs it, if it is a slash command), and ▸ shows a long one whole.

## Commands

- `/deskit on|off` turns the whole mod on or off.
- `/deskit-theme dark|light|off` picks Jet Black or Paper White, or turns the theme off; `on` brings back the last one picked.
- `/deskit-deck above|below` moves the readings above or below the message box.
- `/deskit-templates` opens or closes the templates.

## Install

From a clone of [claude-code-utilities](https://github.com/MoizAsif616/claude-code-utilities):

```
claude plugin marketplace add ./claude-code-utilities/mods/desktop
claude plugin install deskit@claude-code-utilities --scope user
```

Then start a new desktop session.
