# deskit

A Claude Code mod for the **desktop app only** (it does nothing in the terminal, VS Code or mobile).

- **Two themes**, both with rounded orange message bubbles and white text:
  - **Jet Black** (dark): a pure black page and a near-black message box.
  - **Paper White** (light): a soft white page and a white message box.
- **Under the message box**: the context window's fill and the prompt cache's time left, coloured as they rise or run down.
- **↑ button**: sends what is in the message box as your message, leaving dictation running.
- **☰ button**: opens your saved prompt templates above the message box; a click puts one in the box.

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
