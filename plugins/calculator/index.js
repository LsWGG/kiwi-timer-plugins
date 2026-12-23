/**
 * Kiwi 组件插件：计算器。
 *
 * - 支持四则运算、括号、幂、百分号与常见函数（sqrt / abs / round / floor /
 *   ceil / ln / log / sin / cos / tan），也接受 π、√ 写法；
 * - 使用自研递归下降解析器，不调用 eval / Function，输入长度与嵌套深度都有限制；
 * - 输入时实时预览结果，按 Enter 或「=」写入计算历史；
 * - 历史保存在 props.history 中（最多 40 条），点击公式回填输入框，
 *   点击结果直接填入输入框；置顶浮窗使用同一套组件与 props。
 */
const MAX_EXPRESSION = 200
const MAX_RESULT = 40
const MAX_HISTORY = 40
const MAX_PARSE_DEPTH = 32

const FUNCTIONS = {
  sqrt: (value) => {
    if (value < 0) throw new Error('负数不能开平方')
    return Math.sqrt(value)
  },
  abs: Math.abs,
  round: Math.round,
  floor: Math.floor,
  ceil: Math.ceil,
  ln: (value) => {
    if (value <= 0) throw new Error('对数参数必须大于 0')
    return Math.log(value)
  },
  log: (value) => {
    if (value <= 0) throw new Error('对数参数必须大于 0')
    return Math.log10(value)
  },
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
}

function text(value, max) {
  return String(value ?? '').slice(0, max)
}

function newId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function isDigit(ch) {
  return ch >= '0' && ch <= '9'
}

function isLetter(ch) {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')
}

/** 把常见全角字符与计算器符号统一成 ASCII，方便后续分词。 */
function normalizeExpression(raw) {
  return String(raw ?? '')
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[×✕✖]/g, '*')
    .replace(/[÷／]/g, '/')
    .replace(/[−–—－]/g, '-')
    .replace(/[＋]/g, '+')
    .replace(/[＊]/g, '*')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[％]/g, '%')
    .replace(/[＾]/g, '^')
    .replace(/[．]/g, '.')
    .replace(/[，,]/g, '')
    .replace(/π/g, 'pi')
    .replace(/\s+/g, '')
}

function tokenize(source) {
  const tokens = []
  let index = 0
  while (index < source.length) {
    const ch = source[index]
    if (isDigit(ch) || (ch === '.' && isDigit(source[index + 1]))) {
      const start = index
      let seenDot = false
      while (index < source.length) {
        const current = source[index]
        if (isDigit(current)) {
          index += 1
          continue
        }
        if (current === '.' && !seenDot) {
          seenDot = true
          index += 1
          continue
        }
        break
      }
      if (index < source.length && (source[index] === 'e' || source[index] === 'E')) {
        let cursor = index + 1
        if (source[cursor] === '+' || source[cursor] === '-') cursor += 1
        if (isDigit(source[cursor])) {
          index = cursor + 1
          while (index < source.length && isDigit(source[index])) index += 1
        }
      }
      const raw = source.slice(start, index)
      const value = Number(raw)
      if (!Number.isFinite(value)) throw new Error('数字超出可计算范围')
      tokens.push({ type: 'number', value })
      continue
    }
    if (isLetter(ch)) {
      const start = index
      while (index < source.length && isLetter(source[index])) index += 1
      tokens.push({ type: 'name', value: source.slice(start, index).toLowerCase() })
      continue
    }
    if (ch === '√') {
      tokens.push({ type: 'sqrt' })
      index += 1
      continue
    }
    if ('+-*/^%()'.includes(ch)) {
      tokens.push({ type: ch })
      index += 1
      continue
    }
    throw new Error(`不支持的字符「${ch}」`)
  }
  tokens.push({ type: 'eof' })
  return tokens
}

function parseTokens(tokens) {
  let position = 0
  let depth = 0

  function peek() {
    return tokens[position]
  }

  function next() {
    const token = tokens[position]
    position += 1
    return token
  }

  function expect(type, message) {
    const token = peek()
    if (!token || token.type !== type) throw new Error(message || '公式格式有误')
    position += 1
    return token
  }

  function enter() {
    depth += 1
    if (depth > MAX_PARSE_DEPTH) throw new Error('公式嵌套太深')
  }

  function leave() {
    depth -= 1
  }

  function parseExpression() {
    let value = parseTerm()
    while (peek().type === '+' || peek().type === '-') {
      const operator = next().type
      const right = parseTerm()
      value = operator === '+' ? value + right : value - right
    }
    return value
  }

  function parseTerm() {
    let value = parseUnary()
    while (peek().type === '*' || peek().type === '/') {
      const operator = next().type
      const right = parseUnary()
      if (operator === '/') {
        if (right === 0) throw new Error('不能除以 0')
        value /= right
      } else {
        value *= right
      }
    }
    return value
  }

  function parseUnary() {
    const token = peek()
    if (token.type === '+') {
      next()
      return parseUnary()
    }
    if (token.type === '-') {
      next()
      return -parseUnary()
    }
    if (token.type === 'sqrt') {
      next()
      const value = parseUnary()
      if (value < 0) throw new Error('负数不能开平方')
      return Math.sqrt(value)
    }
    return parsePower()
  }

  function parsePower() {
    let value = parsePostfix()
    if (peek().type === '^') {
      next()
      value = Math.pow(value, parseUnary())
    }
    return value
  }

  function parsePostfix() {
    let value = parsePrimary()
    while (peek().type === '%') {
      next()
      value /= 100
    }
    return value
  }

  function parsePrimary() {
    const token = next()
    if (token.type === 'number') return token.value
    if (token.type === '(') {
      enter()
      const value = parseExpression()
      expect(')', '缺少右括号')
      leave()
      return value
    }
    if (token.type === 'name') {
      const name = token.value
      if (name === 'pi') return Math.PI
      if (name === 'e') return Math.E
      if (Object.prototype.hasOwnProperty.call(FUNCTIONS, name)) {
        expect('(', '函数后面需要括号')
        enter()
        const argument = parseExpression()
        expect(')', '缺少右括号')
        leave()
        return FUNCTIONS[name](argument)
      }
      throw new Error(`不支持的名称「${name}」`)
    }
    if (token.type === 'sqrt') {
      const value = parseUnary()
      if (value < 0) throw new Error('负数不能开平方')
      return Math.sqrt(value)
    }
    throw new Error('公式不完整')
  }

  const result = parseExpression()
  if (peek().type !== 'eof') throw new Error('公式格式有误')
  return result
}

function evaluateFormula(raw) {
  const original = String(raw ?? '')
  if (original.length > MAX_EXPRESSION) {
    throw new Error(`公式不能超过 ${MAX_EXPRESSION} 个字符`)
  }
  const source = normalizeExpression(original)
  if (!source) throw new Error('请输入公式')
  return parseTokens(tokenize(source))
}

/** 保留 12 位有效数字，避免 0.1 + 0.2 这类浮点尾巴。 */
function formatNumber(value) {
  if (Number.isNaN(value)) throw new Error('结果不是实数')
  if (!Number.isFinite(value)) throw new Error('结果超出可计算范围')
  if (value === 0 || Object.is(value, -0)) return '0'
  const absolute = Math.abs(value)
  if (absolute >= 1e15 || absolute < 1e-9) {
    return value
      .toExponential(8)
      .replace(/\.?0+e/, 'e')
      .replace('e+', 'e')
  }
  return String(Number(value.toPrecision(12)))
}

function formatTime(timestamp) {
  const value = Number(timestamp)
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (number) => String(number).padStart(2, '0')
  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return sameDay ? clock : `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock}`
}

function normalizeHistory(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const result = []
  for (const item of raw) {
    if (!item || typeof item.expression !== 'string') continue
    const expression = text(item.expression, MAX_EXPRESSION).trim()
    if (!expression || seen.has(expression)) continue
    seen.add(expression)
    result.push({
      id: text(item.id, 64) || `h${result.length}`,
      expression,
      result: text(item.result, MAX_RESULT),
      at: Number(item.at) || 0,
    })
    if (result.length >= MAX_HISTORY) break
  }
  return result
}

export function setup(host) {
  const { defineComponent, h, ref, computed, watch, nextTick, onBeforeUnmount } = host.vue

  const CalculatorBlock = defineComponent({
    name: 'KiwiCalculatorBlock',
    props: {
      blockProps: { type: Object, default: () => ({}) },
      readonly: { type: Boolean, default: false },
      selected: { type: Boolean, default: false },
      updateProps: { type: Function, default: null },
      deleteBlock: { type: Function, default: null },
    },
    setup(props) {
      const draft = ref(text(props.blockProps?.expression, MAX_EXPRESSION))
      const history = ref(normalizeHistory(props.blockProps?.history))
      const historyOpen = ref(true)
      const error = ref('')
      const justEvaluated = ref(false)
      const lastResult = ref('')
      const cursor = ref(draft.value.length)
      const clearArmed = ref(false)
      const focused = ref(false)
      const inputEl = ref(null)

      let persistTimer = 0
      let clearTimer = 0

      watch(
        () => props.blockProps?.history,
        (value) => {
          history.value = normalizeHistory(value)
        },
        { deep: true },
      )

      watch(
        () => props.blockProps?.expression,
        (value) => {
          if (focused.value) return
          const next = text(value, MAX_EXPRESSION)
          if (next !== draft.value) draft.value = next
        },
      )

      const preview = computed(() => {
        const source = draft.value.trim()
        if (!source) return ''
        try {
          return formatNumber(evaluateFormula(source))
        } catch {
          return ''
        }
      })

      function commit(patch) {
        if (props.readonly || typeof props.updateProps !== 'function') return
        props.updateProps(patch)
      }

      function flushExpression() {
        if (persistTimer) {
          window.clearTimeout(persistTimer)
          persistTimer = 0
        }
        const value = text(draft.value, MAX_EXPRESSION)
        if (value !== text(props.blockProps?.expression, MAX_EXPRESSION)) {
          commit({ expression: value })
        }
      }

      function schedulePersist() {
        if (props.readonly) return
        if (persistTimer) window.clearTimeout(persistTimer)
        persistTimer = window.setTimeout(() => {
          persistTimer = 0
          flushExpression()
        }, 500)
      }

      function addHistory(expression, result) {
        const record = {
          id: newId(),
          expression: text(expression, MAX_EXPRESSION),
          result: text(result, MAX_RESULT),
          at: Date.now(),
        }
        const next = [
          record,
          ...history.value.filter((item) => item.expression !== record.expression),
        ].slice(0, MAX_HISTORY)
        history.value = next
        commit({ expression: record.expression, history: next })
      }

      function evaluate() {
        if (props.readonly) return
        const expression = draft.value.trim()
        if (!expression) {
          error.value = ''
          return
        }
        try {
          const result = formatNumber(evaluateFormula(expression))
          error.value = ''
          lastResult.value = result
          justEvaluated.value = true
          addHistory(expression, result)
          if (persistTimer) {
            window.clearTimeout(persistTimer)
            persistTimer = 0
          }
        } catch (e) {
          error.value = e && e.message ? e.message : '表达式有误'
          justEvaluated.value = false
        }
      }

      function rememberCursor() {
        const element = inputEl.value
        if (!element || typeof element.selectionStart !== 'number') return
        cursor.value = element.selectionStart
      }

      function focusAt(position) {
        nextTick(() => {
          const element = inputEl.value
          if (!element) return
          element.focus()
          try {
            element.setSelectionRange(position, position)
          } catch {
            /* 某些宿主输入框不提供选区 API。 */
          }
        })
      }

      function insertSnippet(snippet, caretOffset = snippet.length) {
        if (props.readonly) return
        const element = inputEl.value
        let start =
          element && typeof element.selectionStart === 'number'
            ? element.selectionStart
            : cursor.value
        let end =
          element && typeof element.selectionEnd === 'number' ? element.selectionEnd : start
        if (!Number.isFinite(start) || start < 0 || start > draft.value.length) {
          start = draft.value.length
        }
        if (!Number.isFinite(end) || end < start || end > draft.value.length) end = start

        let base = draft.value
        if (justEvaluated.value) {
          const operator = snippet.length === 1 && /[+\-*/^%]/.test(snippet)
          base = operator ? lastResult.value || '0' : ''
          start = base.length
          end = base.length
        }
        const next = base.slice(0, start) + snippet + base.slice(end)
        draft.value = text(next, MAX_EXPRESSION)
        const position = Math.min(draft.value.length, start + caretOffset)
        cursor.value = position
        error.value = ''
        justEvaluated.value = false
        schedulePersist()
        focusAt(position)
      }

      function backspace() {
        if (props.readonly) return
        const element = inputEl.value
        let start =
          element && typeof element.selectionStart === 'number'
            ? element.selectionStart
            : cursor.value
        let end =
          element && typeof element.selectionEnd === 'number' ? element.selectionEnd : start
        if (!Number.isFinite(start) || start < 0 || start > draft.value.length) {
          start = draft.value.length
        }
        if (!Number.isFinite(end) || end < start || end > draft.value.length) end = start
        if (start === end) {
          if (start === 0) return
          start -= 1
        }
        draft.value = draft.value.slice(0, start) + draft.value.slice(end)
        cursor.value = start
        error.value = ''
        justEvaluated.value = false
        lastResult.value = ''
        schedulePersist()
        focusAt(start)
      }

      function clearAll() {
        if (props.readonly) return
        draft.value = ''
        error.value = ''
        justEvaluated.value = false
        lastResult.value = ''
        cursor.value = 0
        flushExpression()
        focusAt(0)
      }

      function clearHistory() {
        if (props.readonly) return
        if (!clearArmed.value) {
          clearArmed.value = true
          if (clearTimer) window.clearTimeout(clearTimer)
          clearTimer = window.setTimeout(() => {
            clearArmed.value = false
            clearTimer = 0
          }, 3000)
          return
        }
        if (clearTimer) {
          window.clearTimeout(clearTimer)
          clearTimer = 0
        }
        clearArmed.value = false
        history.value = []
        commit({ history: [] })
      }

      function applyHistory(item, part) {
        if (props.readonly) return
        const value = part === 'result' ? item.result : item.expression
        draft.value = text(value, MAX_EXPRESSION)
        error.value = ''
        justEvaluated.value = false
        lastResult.value = ''
        cursor.value = draft.value.length
        flushExpression()
        focusAt(draft.value.length)
      }

      function onInput(event) {
        draft.value = text(event.target.value, MAX_EXPRESSION)
        error.value = ''
        justEvaluated.value = false
        lastResult.value = ''
        rememberCursor()
        schedulePersist()
      }

      function onKeydown(event) {
        if (event.key === 'Enter') {
          event.preventDefault()
          evaluate()
        }
      }

      function onBlur() {
        focused.value = false
        flushExpression()
      }

      function onFocus() {
        focused.value = true
        rememberCursor()
      }

      onBeforeUnmount(() => {
        if (persistTimer) window.clearTimeout(persistTimer)
        if (clearTimer) window.clearTimeout(clearTimer)
        persistTimer = 0
        clearTimer = 0
      })

      const KEYS = [
        { label: 'C', kind: 'clear', title: '清空输入', run: clearAll },
        { label: '(', kind: 'function', title: '括号', run: () => insertSnippet('()', 1) },
        { label: ')', kind: 'function', title: '右括号', run: () => insertSnippet(')') },
        { label: '⌫', kind: 'function', title: '退格', run: backspace },
        { label: '7', kind: 'digit', run: () => insertSnippet('7') },
        { label: '8', kind: 'digit', run: () => insertSnippet('8') },
        { label: '9', kind: 'digit', run: () => insertSnippet('9') },
        { label: '÷', kind: 'operator', title: '除', run: () => insertSnippet('/') },
        { label: '4', kind: 'digit', run: () => insertSnippet('4') },
        { label: '5', kind: 'digit', run: () => insertSnippet('5') },
        { label: '6', kind: 'digit', run: () => insertSnippet('6') },
        { label: '×', kind: 'operator', title: '乘', run: () => insertSnippet('*') },
        { label: '1', kind: 'digit', run: () => insertSnippet('1') },
        { label: '2', kind: 'digit', run: () => insertSnippet('2') },
        { label: '3', kind: 'digit', run: () => insertSnippet('3') },
        { label: '−', kind: 'operator', title: '减', run: () => insertSnippet('-') },
        { label: '0', kind: 'digit', run: () => insertSnippet('0') },
        { label: '.', kind: 'digit', title: '小数点', run: () => insertSnippet('.') },
        { label: '%', kind: 'operator', title: '百分号', run: () => insertSnippet('%') },
        { label: '+', kind: 'operator', title: '加', run: () => insertSnippet('+') },
        { label: '^', kind: 'function', title: '幂', run: () => insertSnippet('^') },
        { label: '√', kind: 'function', title: '平方根', run: () => insertSnippet('sqrt()', 5) },
        { label: 'π', kind: 'function', title: '圆周率', run: () => insertSnippet('pi') },
        { label: '=', kind: 'equals', title: '计算', run: evaluate },
      ]

      function renderHead() {
        const count = history.value.length
        return h('div', { class: 'kiwi-calculator__head' }, [
          h('span', { class: 'kiwi-calculator__badge' }, '计算器'),
          h(
            'span',
            { class: 'kiwi-calculator__count' },
            count ? `${count} 条记录` : '四则 · 括号 · 函数',
          ),
          h(
            'button',
            {
              type: 'button',
              class: ['kiwi-calculator__toggle', historyOpen.value ? 'is-open' : ''],
              title: historyOpen.value ? '收起计算历史' : '展开计算历史',
              'aria-expanded': historyOpen.value ? 'true' : 'false',
              onClick: () => {
                historyOpen.value = !historyOpen.value
              },
            },
            historyOpen.value ? '收起历史' : `历史${count ? ` ${count}` : ''}`,
          ),
          props.selected && typeof props.deleteBlock === 'function'
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'kiwi-calculator__remove',
                  title: '删除区块',
                  onClick: () => props.deleteBlock(),
                },
                '×',
              )
            : null,
        ])
      }

      function renderScreen() {
        const display = props.readonly
          ? h(
              'div',
              {
                class: 'kiwi-calculator__display is-static',
                title: draft.value || '0',
              },
              draft.value || '0',
            )
          : h('input', {
              ref: inputEl,
              class: 'kiwi-calculator__display',
              value: draft.value,
              placeholder: '例如 12+3*4 或 sqrt(81)',
              inputmode: 'text',
              spellcheck: 'false',
              autocomplete: 'off',
              autocapitalize: 'off',
              'aria-label': '计算公式',
              onInput,
              onKeydown,
              onKeyUp: rememberCursor,
              onClick: rememberCursor,
              onSelect: rememberCursor,
              onFocus,
              onBlur,
            })

        let status
        if (error.value) {
          status = h(
            'div',
            {
              class: 'kiwi-calculator__status is-error',
              role: 'status',
              'aria-live': 'polite',
            },
            error.value,
          )
        } else if (preview.value) {
          status = h(
            'div',
            {
              class: [
                'kiwi-calculator__status',
                justEvaluated.value ? 'is-evaluated' : '',
              ],
              role: 'status',
              'aria-live': 'polite',
            },
            `= ${preview.value}`,
          )
        } else {
          status = h(
            'div',
            { class: 'kiwi-calculator__status is-hint' },
            props.readonly ? '' : '按 Enter 或 = 计算',
          )
        }

        return h('div', { class: 'kiwi-calculator__screen' }, [display, status])
      }

      function renderKeys() {
        if (props.readonly) return null
        return h(
          'div',
          { class: 'kiwi-calculator__keys' },
          KEYS.map((key) =>
            h(
              'button',
              {
                key: key.label,
                type: 'button',
                class: ['kiwi-calculator__key', `is-${key.kind}`],
                title: key.title || key.label,
                'aria-label': key.title || key.label,
                onClick: key.run,
              },
              key.label,
            ),
          ),
        )
      }

      function renderHistoryItem(item) {
        const expression = h(
          props.readonly ? 'span' : 'button',
          {
            ...(props.readonly ? {} : { type: 'button' }),
            class: 'kiwi-calculator__history-expression',
            title: props.readonly ? item.expression : '回填公式到输入框',
            ...(props.readonly
              ? {}
              : { onClick: () => applyHistory(item, 'expression') }),
          },
          item.expression,
        )
        const result = h(
          props.readonly ? 'span' : 'button',
          {
            ...(props.readonly ? {} : { type: 'button' }),
            class: 'kiwi-calculator__history-result',
            title: props.readonly ? `= ${item.result}` : '把结果填入输入框',
            ...(props.readonly ? {} : { onClick: () => applyHistory(item, 'result') }),
          },
          `= ${item.result}`,
        )
        return h(
          'li',
          {
            key: item.id,
            class: ['kiwi-calculator__history-row', props.readonly ? 'is-static' : ''],
          },
          [
            expression,
            result,
            h('span', { class: 'kiwi-calculator__history-time' }, formatTime(item.at)),
          ],
        )
      }

      function renderHistory() {
        if (!historyOpen.value) return null
        const items = history.value
        return h('div', { class: 'kiwi-calculator__history' }, [
          h('div', { class: 'kiwi-calculator__history-head' }, [
            h(
              'span',
              { class: 'kiwi-calculator__history-title' },
              items.length ? `计算历史 · ${items.length}` : '计算历史',
            ),
            !props.readonly && items.length
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: [
                      'kiwi-calculator__clear-history',
                      clearArmed.value ? 'is-armed' : '',
                    ],
                    title: clearArmed.value ? '再次点击确认清空' : '清空计算历史',
                    onClick: clearHistory,
                  },
                  clearArmed.value ? '确认清空' : '清空',
                )
              : null,
          ]),
          items.length
            ? h(
                'ul',
                { class: 'kiwi-calculator__history-list' },
                items.map((item) => renderHistoryItem(item)),
              )
            : h(
                'p',
                { class: 'kiwi-calculator__history-empty' },
                '还没有计算记录',
              ),
          !props.readonly && items.length
            ? h(
                'p',
                { class: 'kiwi-calculator__history-hint' },
                '点击公式回填输入框，点击结果直接填入',
              )
            : null,
        ])
      }

      return function render() {
        return h(
          'div',
          {
            class: [
              'kiwi-calculator',
              props.readonly ? 'is-readonly' : '',
              props.selected ? 'is-selected' : '',
              historyOpen.value ? 'is-history-open' : '',
            ],
          },
          [renderHead(), renderScreen(), renderKeys(), renderHistory()],
        )
      }
    },
  })

  return {
    blocks: {
      calculator: {
        component: CalculatorBlock,
        defaultProps: {
          expression: '',
          history: [],
        },
      },
    },
  }
}
