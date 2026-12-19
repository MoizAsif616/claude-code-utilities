# deskit

A Claude Code mod for the **desktop app only** (it does nothing in the terminal, VS Code or mobile).

- **Jet Black theme**: a pure black page, orange message bubbles with white text, a near-black message box.
- **Under the message box**: the context window's fill and the prompt cache's time left, coloured as they rise or run down.
- **↑ button**: sends what is in the message box as your message, leaving dictation running.
- **☰ button**: opens your saved prompt templates above the message box; a click puts one in the box.

## Commands

- `/deskit on|off` turns the whole mod on or off.
- `/deskit-theme on|off` turns the theme on or off.
- `/deskit-deck above|below` moves the readings above or below the message box.
- `/deskit-templates` opens or closes the templates.

## Install

From a clone of [claude-code-utilities](https://github.com/MoizAsif616/claude-code-utilities):

```
claude plugin marketplace add ./claude-code-utilities/mods/desktop
claude plugin install deskit@claude-code-utilities --scope user
```

Then start a new desktop session.
