import { atom, read, update } from 'claude-code'
import type { Color, EngineInterface, Register, RenderChildren, RenderInput, ThemeSetArgs, Timer } from 'claude-code'

import type { Cache, Clock, Place, Switches, Usage } from '../types'
import { makeColors } from './make-colors.js'

// deskit: the Claude Code desktop app's look and deck, and nothing anywhere
// else. In a session the desktop app did not start (the terminal, VS Code,
// mobile) every hook passes straight through and no timer runs.
//
// - Two themes, both with orange message bubbles: Jet Black (a pure black
//   page, a near-black message box) and Paper White (a soft white page, a
//   white message box).
// - The deck: the context window's fill and the prompt cache's warmth. It
//   draws in the footer under the message box, or, with /deskit-deck above,
//   as two outlined pills above it.
// - /deskit on|off pauses the whole mod; /deskit-theme dark|light|off picks
//   the theme or turns it off (on brings back the last one picked).
// - Under the box: ☰ opens the Templates pop-up above the message box (a click
//   sends a saved prompt to Claude, ▸ shows a long one whole), and ↑ sends
//   what the box holds.

const usageAtom = atom({ plugin: 'deskit', key: 'usage' } as const, { context: null, tokens: null, window: null } as Usage)
const cacheAtom = atom({ plugin: 'deskit', key: 'cache' } as const, { touchedAt: null } as Cache)
const clockAtom = atom({ plugin: 'deskit', key: 'clock' } as const, { now: 0 } as Clock)
const placeAtom = atom({ plugin: 'deskit', key: 'place' } as const, 'below' as Place)
const PLACE_KEY = 'place'
const switchesAtom = atom({ plugin: 'deskit', key: 'switches' } as const, { mod: true, theme: true, look: 'dark' } as Switches)
const SWITCHES_KEY = 'switches'
// Saved prompts, newest last, and what the panel's field holds.
const templatesAtom = atom({ plugin: 'deskit', key: 'templates' } as const, [] as string[])
const draftAtom = atom({ plugin: 'deskit', key: 'draft' } as const, '')
const TEMPLATES_KEY = 'templates'
// Whether the Templates pop-up above the message box is open.
const popupAtom = atom({ plugin: 'deskit', key: 'popup' } as const, false)
// The long templates shown whole in the pop-up.
const expandedAtom = atom({ plugin: 'deskit', key: 'expanded' } as const, [] as string[])
// Whether the app has drawn the mode labels' place this session: it does only
// while a mode (focus and the like) is on. Until it does, the deck takes the hint
// line; the hint line's next redraw (the deck's clock ticks) gives it up.
let hasModeSpot = false
// The side panel an earlier version opened, closed at start if still up.
const OLD_PANE = 'deskit-templates'

// ---- Theme -----------------------------------------------------------------

// Jet Black's bubbles: a darker orange than the send button's, with white text.
export const ORANGE = '#A3501F'
// The message box: near black, a step off the page's pure black.
export const BOX = '#0C0C0C'
// Paper White: the page a soft white, the message box pure white.
export const PAGE_LIGHT = '#F7F7F7'
// Paper White's bubbles: the send button's own orange, with black text (white
// on it is too faint for the app, which then drops the colour).
export const ORANGE_LIGHT = '#D97757'
export const INK_LIGHT = '#000000'
export const BOX_LIGHT = '#FFFFFF'
// The ↑ (send) and ☰ (templates) buttons and the deck's dash: white on Jet
// Black (and with the theme off, as before), black on Paper White.
let buttonColor = '#FFFFFF'

export const jetBlack = makeColors({
  label: 'Jet Black',
  id: 'deskit-jet-black',
  only: 'dark',
  roles: { accent: '#00e5ff', danger: '#ff4d6d', success: '#3ddc97', warning: '#ffc23d', pro: '#b18cff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#000000',
        // The page, sidebar and panels stay black. The message box draws on
        // the raised surface, which menus and popovers share.
        'surface-1': '#000000',
        'surface-2': '#000000',
        'surface-3': BOX,
        'text-primary': '#ffffff',
        'text-secondary': '#d4d4d4',
        'text-muted': '#a3a3a3',
      },
    },
  },
})

export const paperWhite = makeColors({
  label: 'Paper White',
  id: 'deskit-paper-white',
  only: 'light',
  light: {
    gray: {
      anchors: {
        // The page and sidebar a soft white; the message box, menus and
        // panels pure white.
        'surface-0': PAGE_LIGHT,
        'surface-1': PAGE_LIGHT,
        'surface-2': BOX_LIGHT,
        'surface-3': BOX_LIGHT,
        'text-primary': '#111111',
        'text-secondary': '#3d3d3d',
        'text-muted': '#6b6b6b',
      },
    },
  },
})

// Claude's replies: plain text with no box, so the bubbles stay the only
// coloured blocks, and headings in an orange. Tool-call rows get a faint
// orange tint, so Claude's work stands apart from its answers.
type Reply = { ink: string; heading: string; toolBg: string; toolInk: string }

// Your message bubbles: their own colour, and a style rule as well, in case
// the app reads one and not the other.
function withBubbles(made: ReturnType<typeof makeColors>, mode: 'dark' | 'light', bg: string, ink: string, weight: 'regular' | 'medium', reply: Reply): ThemeSetArgs {
  return {
    colors: {
      ...made.theme,
      inputs: {
        ...made.theme.inputs,
        [mode]: {
          ...(made.theme.inputs?.[mode] ?? {}),
          'bg-user-message': bg,
          'text-user-message': ink,
        },
      },
    } as ThemeSetArgs['colors'],
    overrideColorScheme: mode,
    style: {
      UserMessage: { backgroundColor: bg, color: ink, fontWeight: weight, radius: 22 },
      AssistantMessage: { color: reply.ink, fontWeight: 'regular', lineHeight: 24 },
      Heading: { color: reply.heading, fontWeight: 'semibold' },
      ToolUse: { backgroundColor: reply.toolBg, color: reply.toolInk, radius: 10 },
    },
  }
}

// Replies: pure white on black, pure black on white; headings in the other
// theme's orange, each readable on its page. Tool rows: a dark orange wash
// with light orange words on black (8.6:1), a pale orange wash with dark
// orange words on white (4.9:1).
export const REPLY_DARK: Reply = { ink: '#FFFFFF', heading: '#D97757', toolBg: '#1F120B', toolInk: '#E8A27F' }
export const REPLY_LIGHT: Reply = { ink: '#000000', heading: '#A3501F', toolBg: '#FBEDE5', toolInk: '#A3501F' }

export const LOOK: ThemeSetArgs = withBubbles(jetBlack, 'dark', ORANGE, '#FFFFFF', 'medium', REPLY_DARK)
export const LOOK_LIGHT: ThemeSetArgs = withBubbles(paperWhite, 'light', ORANGE_LIGHT, INK_LIGHT, 'medium', REPLY_LIGHT)
const LOOKS = { dark: { made: jetBlack, set: LOOK, name: 'Jet Black' }, light: { made: paperWhite, set: LOOK_LIGHT, name: 'Paper White' } }

// Sets the look while the mod and its theme are on, else clears it; says so
// in a toast when the app does not draw it.
let isLookSet = false
async function setLook($: EngineInterface): Promise<void> {
  isLookSet = true
  const { mod, theme, look } = await read($, switchesAtom)
  buttonColor = mod && theme && look === 'light' ? '#000000' : '#FFFFFF'
  if (!mod || !theme) {
    await $.theme.clear()
    return
  }
  const chosen = LOOKS[look]
  const unpainted = chosen.made.problems.find(line => line.startsWith("Desktop won't paint"))
  if (unpainted !== undefined) $.ui.toast(`deskit: ${unpainted}`)
  const set = await $.theme.set(chosen.set)
  if (!set.isDrawn) $.ui.toast(`deskit: theme not drawn: ${set.reason}`)
}

// The plugins deskit replaces: rows they still draw in a session that loaded
// them before they were turned off are left out.
const REPLACED = new Set(['statusdeck', 'theme-pack'])

// ---- Deck ------------------------------------------------------------------

// The warm cache's time, by the sixth of its lifetime left: green down to red.
const CACHE_BANDS: Color[] = ['error', 'diffRemoved', 'claude', 'warning', 'diffAdded', 'success']
const COLD: Color = 'error'
// The context gauge's colour by the tenth of the window filled.
const CONTEXT_BANDS: Color[] = [
  'suggestion',
  'success',
  'diffAdded',
  'diffAddedWord',
  'warning',
  'claudeShimmer',
  'claude',
  'diffRemoved',
  'diffRemovedWord',
  'error',
]
// From here a toast suggests /compact, once per crossing.
const CONTEXT_WARN = 85
const GAUGE_WIDTH = 1.9
const GAUGE_HEIGHT = 0.8
const GAP = 1
// A space the footer keeps at a Text's edge: it ignores a Box's gap.
const SPACE = '\u00A0'

const POLL_MS = 1000
const COUNT_MS = 3000
const IDLE_CLOCK_MS = 30000

let poll: Timer | undefined
let ttlMs = 3600000
let isCounted = false
let lastCountAt = 0
let lastModel = ''
let isContextWarned = false

// Whether this process is a session the desktop app started.
let isDesktop: boolean | undefined
async function onDesktop($: EngineInterface): Promise<boolean> {
  if (isDesktop === undefined) isDesktop = (await $.env.get('CLAUDE_CODE_ENTRYPOINT')) === 'claude-desktop'
  return isDesktop
}

async function safely(work: () => Promise<unknown>): Promise<void> {
  try {
    await work()
  } catch {
    // The next poll tries again.
  }
}

const tenth = (percent: number) => Math.max(0, Math.min(9, Math.floor(percent / 10)))
const contextColor = (percent: number): Color => CONTEXT_BANDS[tenth(percent)] ?? 'error'

function cacheColor(remaining: number): Color {
  const band = Math.min(CACHE_BANDS.length - 1, Math.floor((remaining / ttlMs) * CACHE_BANDS.length))
  return CACHE_BANDS[Math.max(0, band)] ?? 'error'
}

// Minutes while there is room to spare, m:ss for the last five.
export function warmth(ms: number): string {
  if (ms >= 300000) return `${Math.ceil(ms / 60000)}m`
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n))

// "claude-opus-5-5[1m]" and "claude-opus-5-5-20261001" name one model.
function baseModel(id: string): string {
  return id
    .toLowerCase()
    .replace(/\[.*?\]/g, '')
    .replace(/-\d{8}$/, '')
    .trim()
}

async function warnContext($: EngineInterface): Promise<void> {
  const { context } = await read($, usageAtom)
  const isOver = context !== null && context >= CONTEXT_WARN
  if (isOver && !isContextWarned) $.ui.toast(`Context ${Math.round(context)}% full: run /compact to free it`)
  isContextWarned = isOver
}

// The engine's own figure, until a local count has worked.
async function takeUsage($: EngineInterface, context: { percent?: number; tokens?: number; window?: number } | undefined): Promise<void> {
  if (isCounted || context === undefined) return
  const prev = await read($, usageAtom)
  const next = {
    context: context.percent ?? prev.context,
    tokens: context.tokens ?? prev.tokens,
    window: context.window ?? prev.window,
  }
  if (JSON.stringify(next) === JSON.stringify(prev)) return
  await update($, usageAtom, () => next)
  await warnContext($)
}

// The window counted locally, as /context counts it (no request sent).
async function recountContext($: EngineInterface): Promise<void> {
  lastCountAt = await $.clock.now()
  const { context } = await $.session.usage({ breakdown: 'summary' })
  const b = context.breakdown
  const max = b?.rawMaxTokens ?? context.window
  const percent =
    b === undefined ? null : typeof b.percentage === 'number' ? b.percentage : max > 0 ? Math.round((b.totalTokens / max) * 100) : null
  isCounted = percent !== null
  if (percent === null || b === undefined) return
  const tokens = b.totalTokens
  const held = await read($, usageAtom)
  if (held.context === percent && held.tokens === tokens && held.window === max) return
  await update($, usageAtom, () => ({ context: percent, tokens, window: max }))
  await warnContext($)
}

// Each model has a cache of its own: a switch starts cold.
async function followModel($: EngineInterface): Promise<void> {
  const model = baseModel(await $.session.model())
  if (model === '') return
  if (lastModel !== '' && model !== lastModel) await update($, cacheAtom, () => ({ touchedAt: null }))
  lastModel = model
}

async function stampCache($: EngineInterface, at?: number): Promise<void> {
  const now = at ?? (await $.clock.now())
  await update($, cacheAtom, () => ({ touchedAt: now }))
}

async function pulse($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  const { touchedAt } = await read($, cacheAtom)
  const clock = await read($, clockAtom)
  const isWarm = touchedAt !== null && touchedAt + ttlMs > now
  const isJustCold = touchedAt !== null && !isWarm && clock.now < touchedAt + ttlMs
  // Every second while the cache counts down, else rarely.
  if (isWarm || isJustCold || now - clock.now >= IDLE_CLOCK_MS) await update($, clockAtom, () => ({ now }))
  await safely(() => followModel($))
  await safely(async () => takeUsage($, (await $.session.usage()).context))
  if (now - lastCountAt >= COUNT_MS) await safely(() => recountContext($))
}

// ---- Send ------------------------------------------------------------------

// The draft minus what was sent: what dictation typed since the read, after
// the sent text, stays in the box. A draft that no longer starts with what
// was sent (dictation rewrote it) is left as it is, so no words are lost.
export function remainderAfter(sent: string, now: string): string {
  return now.startsWith(sent) ? now.slice(sent.length).replace(/^\s+/, '') : now
}

// The Send button: what is in the message box goes to Claude as your own
// message, and leaves the box. The app's dictation is not touched, so a
// recording you started keeps going and types on into the emptied box.
async function sendDraft($: EngineInterface): Promise<void> {
  const { text } = await $.prompt.read()
  const sent = text.trim()
  if (sent === '') {
    $.ui.toast('deskit: the message box is empty')
    return
  }
  const now = await $.prompt.read()
  const filled = await $.prompt.fill({ text: remainderAfter(text, now.text), mode: 'replace' })
  if (!filled.isFilled && filled.refusal === 'no_composer') {
    $.ui.toast("deskit: this app's message box can't be read by a mod")
    return
  }
  await $.prompt.submit({ text: sent, asUser: true, consent: 'Pressed the deskit Send button' })
}

// ---- Templates -------------------------------------------------------------

async function saveTemplates($: EngineInterface, list: string[]): Promise<void> {
  await update($, templatesAtom, () => list)
  await $.store.set(TEMPLATES_KEY, list)
}

// A new template goes last; a blank one or one already saved is not added.
export function withTemplate(list: readonly string[], text: string): string[] {
  const t = text.trim()
  return t === '' || list.includes(t) ? [...list] : [...list, t]
}

async function togglePopup($: EngineInterface, open?: boolean): Promise<void> {
  await update($, popupAtom, was => open ?? !was)
}

// "/review the diff" → { command: 'review', args: 'the diff' }; anything not
// starting with a slash is a plain message.
export function slashCommand(text: string): { command: string; args: string } | undefined {
  const m = /^\/(\S+)\s*([\s\S]*)$/.exec(text.trim())
  return m === null ? undefined : { command: m[1] ?? '', args: (m[2] ?? '').trim() }
}

// A click puts the template in the message box, in place of what was there,
// and closes the pop-up. Nothing is sent or run: you send it yourself.
async function useTemplate($: EngineInterface, text: string): Promise<void> {
  let filled
  try {
    filled = await $.prompt.fill({ text, mode: 'replace' })
  } catch (err) {
    $.ui.toast(`deskit: the template wasn't placed: ${err instanceof Error ? err.message : String(err)}`)
    return
  }
  if (!filled.isFilled) {
    $.ui.toast("deskit: the template wasn't placed in the message box")
    return
  }
  await safely(() => togglePopup($, false))
}

async function toggleExpanded($: EngineInterface, text: string): Promise<void> {
  await update($, expandedAtom, was => (was.includes(text) ? was.filter(t => t !== text) : [...was, text]))
}

// The Templates pop-up, drawn in the band above the message box: a field to
// add one, then each template: a click puts it in the message box, ▸ shows a long one whole
// (▾ folds it back), ✕ removes it.
async function templatesView($: EngineInterface, e: RenderInput<'AbovePrompt', 'desktop'>) {
  const { Box, Button, Input, Text } = $.ui.resolve(e)
  const columns = e.props.bodyColumns
    const list = await read($, templatesAtom)
    const draft = await read($, draftAtom)
    const expanded = await read($, expandedAtom)
    const width = Math.max(20, Math.min(columns, 90) - 10)
    const fit = (text: string) => {
      const line = text.replace(/\s+/g, ' ')
      return line.length <= width ? line : `${line.slice(0, width - 1)}…`
    }
    const isLong = (text: string) => text.includes('\n') || text.replace(/\s+/g, ' ').length > width
    return (
      <Box key="templates" flexDirection="column" paddingX={1} rowGap={1} width="100%">
        <Box key="head" flexDirection="row" justifyContent="space-between">
          <Text key="title" bold>
            Templates
          </Text>
          <Button key="close" plain onPress={() => void togglePopup($, false)}>
            <Text key="x" dimColor>
              ✕ close
            </Text>
          </Button>
        </Box>
        <Input
          key="new"
          placeholder="A prompt or /command to save"
          rows={3}
          value={draft}
          submitLabel="Add"
          onInput={value => void update($, draftAtom, () => value)}
          onSubmit={value => {
            void (async () => {
              await saveTemplates($, withTemplate(await read($, templatesAtom), value))
              await update($, draftAtom, () => '')
            })()
          }}
        />
        {list.length === 0 ? (
          <Text key="empty" dimColor>
            No templates yet. Add one above; a click sends it to Claude.
          </Text>
        ) : (
          <Box key="list" flexDirection="column" rowGap={1}>
            {list.map((text, i) => {
              const isOpen = expanded.includes(text)
              return (
              // Every template starts at the left edge; ▸ (when it is long)
              // and ✕ sit together at the right.
              <Box key={`t${i}`} flexDirection="row" alignItems="flex-start" columnGap={1} width="100%">
                <Box key={`left${i}`} flexDirection="row" flexGrow={1} flexShrink={1} justifyContent="flex-start">
                  <Button key={`use${i}`} plain onPress={() => void useTemplate($, text)}>
                    <Text key="text">{isOpen ? text : fit(text)}</Text>
                  </Button>
                </Box>
                {isLong(text) && (
                  <Button key={`more${i}`} plain onPress={() => void safely(() => toggleExpanded($, text))}>
                    <Text key="fold" dimColor>
                      {isOpen ? '▾' : '▸'}
                    </Text>
                  </Button>
                )}
                <Button
                  key={`del${i}`}
                  plain
                  onPress={() => void safely(async () => saveTemplates($, (await read($, templatesAtom)).filter(t => t !== text)))}
                >
                  <Text key="x" dimColor>
                    ✕
                  </Text>
                </Button>
              </Box>
              )
            })}
          </Box>
        )}
      </Box>
    )
}

// The footer deck: the label the app had there (mode labels or the hint), ↑ and
// ☰, then the context's percentage and the cache's time, told apart by colour alone.
async function footerDeck($: EngineInterface, e: RenderInput<'SessionMode' | 'PromptHint', 'desktop'>, modes: string) {
  const { Box, Button, Text } = $.ui.resolve(e)
  const usage = await read($, usageAtom)
  const cache = await read($, cacheAtom)
  const clock = await read($, clockAtom)
  const now = clock.now > 0 ? clock.now : await $.clock.now()
  const remaining = cache.touchedAt === null ? 0 : cache.touchedAt + ttlMs - now
  const isWarm = remaining > 0
  const ctxColor = usage.context === null ? undefined : contextColor(usage.context)
  return (
    <Box key="deskit-footer" flexDirection="row" columnGap={2} alignItems="center" flexShrink={0}>
      {modes !== '' && (
        <Text key="modes" dimColor>
          {modes}
        </Text>
      )}
      {/* The app draws this row's buttons first, ahead of its words, wherever
          they stand: so both sit at the left, ↑ then ☰. Each holds its glyph
          alone, so it sits centred in the app's box. */}
      <Button key="send" plain onPress={() => void safely(() => sendDraft($))}>
        <Text key="arrow" color={buttonColor} bold>
          ↑
        </Text>
      </Button>
      <Button key="templates" plain onPress={() => void safely(() => togglePopup($))}>
        <Text key="menu" color={buttonColor} bold size="heading">
          ☰
        </Text>
      </Button>
      <Text key="gap-send" dimColor>
        {`${SPACE}${SPACE}`}
      </Text>
      <Box key="readings" flexDirection="row" flexShrink={0}>
        <Text key="percent" color={ctxColor} bold>
          {usage.context === null ? '–' : `${Math.round(usage.context)}%`}
        </Text>
        <Text key="dash" color={buttonColor}>
          {`${SPACE}-${SPACE}`}
        </Text>
        <Text key="time" color={isWarm ? cacheColor(remaining) : COLD} bold={isWarm}>
          {isWarm ? warmth(remaining) : 'cold'}
        </Text>
      </Box>
    </Box>
  )
}

export const register: Register = (on, options) => {
  ttlMs = (options as Record<string, unknown>)['cacheTtl'] === '5m' ? 300000 : 3600000

  on('session.start', async ($, e, next) => {
    if (!(await onDesktop($))) return next(e)
    await safely(async () => {
      const held = (await $.store.get(SWITCHES_KEY)) as Partial<Switches> | undefined
      await update($, switchesAtom, () => ({ mod: held?.mod !== false, theme: held?.theme !== false, look: held?.look === 'light' ? 'light' : 'dark' }))
    })
    await safely(() => setLook($))
    await safely(() =>
      $.command.register({ name: 'deskit', description: 'Turn the deskit mod (theme and deck) on or off', argumentHint: '[on | off]' }),
    )
    await safely(() =>
      $.command.register({ name: 'deskit-theme', description: 'Pick the deskit theme: dark (Jet Black), light (Paper White), or off', argumentHint: '[dark | light | on | off]' }),
    )
    await safely(() => $.ui.close({ id: OLD_PANE }))
    await safely(async () => {
      const held = (await $.store.get(TEMPLATES_KEY)) as unknown
      const list = Array.isArray(held) ? held.filter((t): t is string => typeof t === 'string') : []
      await update($, templatesAtom, () => list)
    })
    await safely(() =>
      $.command.register({ name: 'deskit-templates', description: 'Open or close your saved prompt templates' }),
    )
    await safely(() =>
      $.command.register({ name: 'deskit-deck', description: 'Show the deskit deck below or above the message box', argumentHint: '[below | above]' }),
    )
    await safely(async () => {
      const held = (await $.store.get(PLACE_KEY)) as Place | undefined
      if (held === 'above' || held === 'below') await update($, placeAtom, () => held)
    })
    poll?.cancel()
    poll = $.clock.every(POLL_MS, () => void safely(() => pulse($)))
    await safely(async () => {
      const now = await $.clock.now()
      await update($, clockAtom, () => ({ now }))
    })
    await safely(() => followModel($))
    await safely(() => recountContext($))
    return next(e)
  })

  // The window's fill moves after each main-thread response: a request over
  // the cached prefix, so the cache was just refreshed.
  on('session.measure', async ($, e, next) => {
    if (!(await onDesktop($))) return next(e)
    await safely(() => takeUsage($, e.context))
    if (e.changed.includes('context') && (e.context.tokens ?? 0) > 0) {
      await safely(() => stampCache($))
      await safely(() => recountContext($))
    }
    return next(e)
  })

  // A /clear starts an empty window with nothing cached.
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear' && (await onDesktop($))) {
      await safely(async () => {
        await update($, cacheAtom, () => ({ touchedAt: null }))
        await update($, usageAtom, u => ({ ...u, context: null, tokens: null }))
      })
      lastCountAt = 0
    }
    return next(e)
  })

  // The summarizer's request reads the cached prefix the next one reuses.
  on('session.compact', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId === undefined && done.skip === undefined && e.trigger !== 'precompute' && (await onDesktop($))) {
      await safely(() => stampCache($))
      await safely(() => recountContext($))
    }
    return done
  }).catch(($, e, next) => next(e))

  // Each main-thread request that reads or writes the cache stamps it.
  on('turn.step', async function* ($, e, next) {
    const isMain = e.agentId === undefined && (await onDesktop($))
    const startedAt = await $.clock.now()
    let isStamped = false
    const stamp = async (usage: { cache_read_input_tokens: number; cache_creation_input_tokens: number } | null) => {
      if (!isMain || isStamped || usage === null) return
      if (usage.cache_read_input_tokens + usage.cache_creation_input_tokens <= 0) return
      isStamped = true
      await safely(() => stampCache($, startedAt))
    }
    const stream = next(e)
    let step = await stream.next()
    while (step.done !== true) {
      const chunk = step.value
      if (chunk.kind === 'stop') await stamp(chunk.usage)
      yield chunk
      step = await stream.next()
    }
    const result = step.value
    if (result !== undefined) await stamp(result.usage)
    return result
  })

  // On, off, or with nothing after it, the other of the two.
  const toggle = (arg: string, current: boolean) => (arg === 'on' ? true : arg === 'off' ? false : !current)

  on('command.run', { command: 'deskit' }, async ($, e) => {
    const mod = toggle(e.args.trim().toLowerCase(), (await read($, switchesAtom)).mod)
    await update($, switchesAtom, s => ({ ...s, mod }))
    await $.store.set(SWITCHES_KEY, await read($, switchesAtom))
    await safely(() => setLook($))
    return { text: mod ? 'deskit on.' : 'deskit off: default theme and footer until /deskit on.' }
  })

  on('command.run', { command: 'deskit-theme' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const held = await read($, switchesAtom)
    const look = arg === 'light' || arg === 'white' ? 'light' : arg === 'dark' || arg === 'black' ? 'dark' : held.look
    const theme = arg === 'light' || arg === 'white' || arg === 'dark' || arg === 'black' ? true : toggle(arg, held.theme)
    await update($, switchesAtom, s => ({ ...s, theme, look }))
    await $.store.set(SWITCHES_KEY, await read($, switchesAtom))
    await safely(() => setLook($))
    const { mod } = await read($, switchesAtom)
    if (!theme) return { text: 'deskit theme off: the app\'s own theme until /deskit-theme dark or light.' }
    return { text: `${LOOKS[look].name} theme on.${!mod ? ' deskit is off: /deskit on to see it.' : ''}` }
  })

  on('command.run', { command: 'deskit-deck' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const current = await read($, placeAtom)
    const want: Place = arg === 'above' || arg === 'below' ? arg : current === 'below' ? 'above' : 'below'
    await update($, placeAtom, () => want)
    await $.store.set(PLACE_KEY, want)
    return { text: `deskit deck: ${want} the message box.` }
  })

  // The deck under the message box, at the footer's right with the mode labels,
  // beside the model and effort. The app draws that place only while a mode is on.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (!isLookSet && e.surface === 'desktop') void safely(() => setLook($))
    if (e.surface !== 'desktop') return next(e)
    hasModeSpot = true
    if (!(await read($, switchesAtom)).mod || (await read($, placeAtom)) !== 'below') return next(e)
    return footerDeck($, e, e.props.modes.join(' & '))
  })

  // With no mode on, the mode labels' place isn't drawn, so the deck takes the
  // hint line under the message box instead.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || hasModeSpot) return next(e)
    if (!(await read($, switchesAtom)).mod || (await read($, placeAtom)) !== 'below') return next(e)
    return footerDeck($, e, e.props.hint.trim())
  })

  on('command.run', { command: 'deskit-templates' }, async $ => {
    await togglePopup($)
    return { text: (await read($, popupAtom)) ? 'Templates open above the message box.' : 'Templates closed.' }
  })

  // statusdeck's old deck, where it still runs, leaves the band to deskit's.
  on('ui.render', { component: 'AbovePromptList' }, async ($, e, next) => {
    if (e.surface !== 'desktop') return next(e)
    return next({ ...e, props: { ...e.props, rows: e.props.rows.filter(row => !REPLACED.has(row.plugin)) } })
  })

  // The deck: context and cache pills at the right, on the app's band.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey) return next(e)
    // Loaded mid-session, the look is set at the first draw, after any other
    // mod's set at session start, so deskit's is the one that stands.
    if (!isLookSet) void safely(() => setLook($))
    if (!(await read($, switchesAtom)).mod) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const popup = (await read($, popupAtom)) ? await templatesView($, e) : null
    const send = (
      <Button key="send" plain onPress={() => void safely(() => sendDraft($))}>
        <Text key="arrow" color={buttonColor} bold>
          ↑
        </Text>
      </Button>
    )
    if ((await read($, placeAtom)) !== 'above') return popup ?? next(e)
    const menu = (
      <Button key="templates" plain onPress={() => void safely(() => togglePopup($))}>
        <Text key="menu" color={buttonColor} bold>
          ☰
        </Text>
      </Button>
    )
    const usage = await read($, usageAtom)
    const cache = await read($, cacheAtom)
    const clock = await read($, clockAtom)
    const now = clock.now > 0 ? clock.now : await $.clock.now()

    const remaining = cache.touchedAt === null ? 0 : cache.touchedAt + ttlMs - now
    const isWarm = remaining > 0
    const percentText = usage.context === null ? '–' : `${Math.round(usage.context)}%`
    const ctxColor = usage.context === null ? undefined : contextColor(usage.context)

    // An outline and no fill; words kept for hover show in place.
    const pill = (key: string, children: RenderChildren[], hover: { before?: string; after?: string } = {}) => {
      const scope = `deskit-${key}`
      const hidden = (side: string, words: string | undefined) =>
        words !== undefined &&
        words !== '' && (
          <Box key={`${key}-${side}`} display="none" hover={{ scope, display: 'flex' }}>
            <Text key="words" dimColor>
              {words}
            </Text>
          </Box>
        )
      return (
        <Box key={key} borderStyle="single" paddingX={1} paddingY={0} flexDirection="row" columnGap={1} flexShrink={0} hover={{ scope }}>
          {hidden('before', hover.before)}
          {children}
          {hidden('after', hover.after)}
        </Box>
      )
    }

    return (
      <Box key="above" flexDirection="column" rowGap={1} width="100%">
        {popup}
      <Box key="deck" flexDirection="row" justifyContent="flex-end" alignItems="center" columnGap={GAP} width="100%">
        {pill(
          'ctx',
          [
            <Box
              key="gauge"
              borderStyle="round"
              borderColor={ctxColor}
              width={GAUGE_WIDTH}
              height={GAUGE_HEIGHT}
              padding={0}
              overflow="hidden"
              flexDirection="column"
              justifyContent="flex-end"
              alignSelf="center"
              flexShrink={0}
            >
              {usage.context !== null && usage.context >= 1 && (
                <Box key="fill" width="100%" height={`${(tenth(usage.context) + 1) * 10}%`} backgroundColor={ctxColor} />
              )}
            </Box>,
            <Text key="percent" color={ctxColor} bold>
              {percentText}
            </Text>,
          ],
          {
            before: 'context',
            after: usage.tokens === null || usage.window === null ? '' : `${compact(usage.tokens)} / ${compact(usage.window)}`,
          },
        )}
        {pill(
          'cache',
          [
            <Text key="time" color={isWarm ? cacheColor(remaining) : COLD} bold={isWarm}>
              {isWarm ? warmth(remaining) : '❄'}
            </Text>,
          ],
          isWarm ? { before: 'cache warm' } : { before: 'cache', after: 'cold' },
        )}
        {menu}
        {send}
      </Box>
      </Box>
    )
  })
}
