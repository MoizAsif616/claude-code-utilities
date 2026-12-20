// The context window's fill: percent used, tokens in it and its size, each
// null until the engine has a reading.
export type Usage = { context: number | null; tokens: number | null; window: number | null }
// When a main-thread request last read or wrote the prompt cache.
export type Cache = { touchedAt: number | null }
// The time the deck last drew its countdown at.
export type Clock = { now: number }

// Where the deck draws: in the footer under the message box, or above it.
export type Place = 'below' | 'above'
// Whether the whole mod, and its theme, are on, and which theme: Jet Black
// (dark) or Paper White (light).
export type Switches = { mod: boolean; theme: boolean; look: 'dark' | 'light' }

declare module 'claude-code' {
  interface PluginState {
    deskit: { usage: Usage; cache: Cache; clock: Clock; place: Place; switches: Switches; templates: string[]; draft: string; popup: boolean; expanded: string[] }
  }
}
