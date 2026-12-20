import { expect, test } from 'claude-code/testing'

import { BOX, BOX_LIGHT, LOOK, LOOK_LIGHT, ORANGE, ORANGE_LIGHT, jetBlack, paperWhite, remainderAfter, slashCommand, withTemplate } from '../hooks/register'

const BAND = {
  plugin: 'deskit',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80 },
} as const

let PLACE = 'above'

test('above the box, the deck shows the context fill and the cache, nothing else', async ($, on) => {
  PLACE = 'above'
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e) => {
    const key = (e as { key?: string }).key
    if (key === 'usage') return { value: { value: { context: 42, tokens: 84000, window: 200000 }, version: 1 } }
    if (key === 'place') return { value: { value: PLACE, version: 1 } }
    return { value: { value: undefined, version: 0 } }
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /^42%$/ }))?.text).toBe('42%')
  expect((await ui.find({ type: 'Text', text: /❄/ }))?.text).toBe('❄')
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('the terminal gets the engine band, not the deck', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})

test('outside the desktop app the mod stays out of the way', async ($, on) => {
  on('env.get', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  const started = await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(started).toEqual({ cwd: '/' })
})

test('Jet Black is black, with orange bubbles, and Desktop paints it', () => {
  expect(LOOK.style?.UserMessage).toEqual({ backgroundColor: ORANGE, color: '#FFFFFF', fontWeight: 'medium', radius: 22 })
  expect(BOX).not.toBe(ORANGE)
  expect(LOOK.colors?.inputs?.dark?.['border']).not.toBe(ORANGE)
  expect(LOOK.overrideColorScheme).toBe('dark')
  const unpainted = jetBlack.problems.filter(line => line.startsWith("Desktop won't paint"))
  expect(unpainted).toEqual([])
})

test('Paper White is light, with send-button orange bubbles in black text, and Desktop paints it', () => {
  expect(LOOK_LIGHT.style?.UserMessage).toEqual({ backgroundColor: '#D97757', color: '#000000', fontWeight: 'medium', radius: 22 })
  expect(LOOK_LIGHT.overrideColorScheme).toBe('light')
  expect(LOOK_LIGHT.colors?.inputs?.light?.['bg-user-message']).toBe(ORANGE_LIGHT)
  expect(BOX_LIGHT).toBe('#FFFFFF')
  expect(paperWhite.problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('replies are plain, with orange headings and tinted tool rows, in both themes', () => {
  expect(LOOK.style?.AssistantMessage).toEqual({ color: '#FFFFFF', fontWeight: 'regular', lineHeight: 24 })
  expect(LOOK.style?.ToolUse).toEqual({ backgroundColor: '#1F120B', color: '#E8A27F', radius: 10 })
  expect(LOOK_LIGHT.style?.ToolUse).toEqual({ backgroundColor: '#FBEDE5', color: '#A3501F', radius: 10 })
  expect(LOOK.style?.Heading).toEqual({ color: '#D97757', fontWeight: 'semibold' })
  expect(LOOK_LIGHT.style?.AssistantMessage).toEqual({ color: '#000000', fontWeight: 'regular', lineHeight: 24 })
  expect(LOOK_LIGHT.style?.Heading).toEqual({ color: '#A3501F', fontWeight: 'semibold' })
})

test('by default the deck draws under the message box, not above it', async ($, on) => {
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e) => {
    const key = (e as { key?: string }).key
    if (key === 'usage') return { value: { value: { context: 42, tokens: 84000, window: 200000 }, version: 1 } }
    return { value: { value: undefined, version: 0 } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const footer = await $.ui.mount({ plugin: 'deskit', component: 'SessionMode', props: { modes: [] }, surface: 'desktop' })
  expect((await footer.find({ type: 'Text', text: /^42%$/ }))?.text).toBe('42%')
  expect(await footer.find({ type: 'Text', text: /[▰▱⏳❄]/ })).toBeUndefined()
  expect((await footer.find({ type: 'Text', text: /^cold$/ }))?.text).toBe('cold')
  expect((await footer.find({ type: 'Text', text: /-/ }))?.text).toBe('\u00A0-\u00A0')
  expect(await footer.find({ type: 'Text', text: /context|cache/ })).toBeUndefined()
  await footer.unmount()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await band.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await band.unmount()
})

test('/deskit off hands the footer back to the app', async ($, on) => {
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e) => {
    const key = (e as { key?: string }).key
    if (key === 'switches') return { value: { value: { mod: false, theme: true }, version: 1 } }
    return { value: { value: undefined, version: 0 } }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const footer = await $.ui.mount({ plugin: 'deskit', component: 'SessionMode', props: { modes: [] }, surface: 'desktop' })
  expect((await footer.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await footer.unmount()
})

test('after a send, words dictated since stay in the box', () => {
  expect(remainderAfter('fix the bug', 'fix the bug')).toBe('')
  expect(remainderAfter('fix the bug', 'fix the bug and then')).toBe('and then')
  expect(remainderAfter('fix the bug', 'Fix the bug.')).toBe('Fix the bug.')
})

test('the send button sits in the deck under the box and sends the draft as your message', async ($, on) => {
  let box = 'fix the bug'
  const sent: string[] = []
  on('clock.now', () => ({ value: 1000 }))
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('prompt.fill', (_, e) => {
    box = (e as { text: string }).text
    return { isFilled: true, text: box, cursor: box.length }
  })
  on('prompt.submit', (_, e) => {
    const text = (e as { text: string }).text
    sent.push(text)
    return { text }
  })
  const footer = await $.ui.mount({ plugin: 'deskit', component: 'SessionMode', props: { modes: [] }, surface: 'desktop' })
  await footer.press({ key: 'send' })
  expect(sent).toEqual(['fix the bug'])
  expect(box).toBe('')
  await footer.unmount()
})

test('a template is added once, never blank', () => {
  expect(withTemplate([], ' /compact ')).toEqual(['/compact'])
  expect(withTemplate(['/compact'], '/compact')).toEqual(['/compact'])
  expect(withTemplate(['/compact'], '   ')).toEqual(['/compact'])
})

test('a click on a template sends it to Claude and leaves the message box alone', async ($, on) => {
  let box = 'old draft'
  const sent: string[] = []
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e) => {
    const key = (e as { key?: string }).key
    if (key === 'templates') return { value: { value: ['Review this diff for bugs', '/compact'], version: 1 } }
    if (key === 'popup') return { value: { value: true, version: 1 } }
    return { value: { value: undefined, version: 0 } }
  })
  on('prompt.fill', (_, e) => {
    box = (e as { text: string }).text
    return { isFilled: true, text: box, cursor: box.length }
  })
  on('prompt.submit', (_, e) => {
    const text = (e as { text: string }).text
    sent.push(text)
    return { text }
  })
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await band.find({ type: 'Text', text: /Review this diff/ }))?.text).toBe('Review this diff for bugs')
  await band.press({ key: 'use0' })
  expect(sent).toEqual(['Review this diff for bugs'])
  expect(box).toBe('old draft')
  await band.unmount()
})

test('a long template folds to one line and ▸ shows it whole', async ($, on) => {
  const long = 'Explain this code step by step. '.repeat(6).trim()
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e, next) => {
    const key = (e as { key?: string }).key
    if (key === 'templates') return { value: { value: ['short one', long], version: 1 } }
    if (key === 'popup') return { value: { value: true, version: 1 } }
    return next(e)
  })
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ key: 'more0' })).toBeUndefined()
  expect((await band.find({ type: 'Text', text: /…$/ }))?.text.endsWith('…')).toBe(true)
  await band.press({ key: 'more1' })
  expect((await band.find({ type: 'Text', text: long }))?.text).toBe(long)
  await band.unmount()
})

test('a slash-command template runs as the command', () => {
  expect(slashCommand('/compact')).toEqual({ command: 'compact', args: '' })
  expect(slashCommand('  /review the diff  ')).toEqual({ command: 'review', args: 'the diff' })
  expect(slashCommand('Review this diff')).toBeUndefined()
})

test('clicking a slash template runs it, not a message', async ($, on) => {
  const ran: string[] = []
  const sent: string[] = []
  on('clock.now', () => ({ value: 1000 }))
  on('state.get', (_, e, next) => {
    const key = (e as { key?: string }).key
    if (key === 'templates') return { value: { value: ['/compact keep the plan'], version: 1 } }
    if (key === 'popup') return { value: { value: true, version: 1 } }
    return next(e)
  })
  on('command.run', (_, e) => {
    const x = e as { command: string; args: string }
    ran.push(`${x.command}|${x.args}`)
    return { text: 'ok' }
  })
  on('prompt.submit', (_, e) => {
    const text = (e as { text: string }).text
    sent.push(text)
    return { text }
  })
  const order: string[] = []
  on('session.append', (_, e, next) => {
    const m = (e as { message: { type: string; content: { text: string }[] } }).message
    order.push(`notice:${m.content[0]?.text}`)
    return next(e)
  })
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await band.press({ key: 'use0' })
  expect(order).toEqual(['notice:/compact keep the plan'])
  expect(ran).toEqual(['compact|keep the plan'])
  expect(sent).toEqual([])
  await band.unmount()
})
