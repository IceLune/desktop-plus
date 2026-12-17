import { getLanguage } from './index'
import chinese from './zh-CN.json'

const attributes = [
  'title',
  'aria-label',
  'aria-description',
  'placeholder',
  'alt',
]
const screens = [
  'preferences',
  'repository-settings',
  'welcome',
  'history',
  'repository',
]
const controls = [
  'button',
  'label',
  'option',
  'a',
  'h1',
  'h2',
  'h3',
  'p',
  'summary',
  '[role="tooltip"]',
  '[role="button"]',
  '[role="alert"]',
  '[role="menuitem"]',
  '[role="tab"]',
]
const controlSelector = controls.join(',')
const ignore = [
  'code',
  'pre',
  'textarea',
  '[contenteditable]',
  '[hidden]',
  '[aria-hidden="true"]',
  '.config-origin-card',
  '.commit-summary',
  '.commit-description',
  '.commit-list-item',
  '.diff',
  '.CodeMirror',
  '.file-path',
  '.branch-name',
  '.repository-name',
  '.user-name',
  '.email',
  '.avatar',
  '.markdown-body',
  '[role="grid"]',
].join(',')
const names = new Set([
  'Git',
  'GitHub',
  'GitHub.com',
  'GitHub Enterprise',
  'Git LFS',
  'GitHub Copilot',
  'Desktop Plus',
  'Desktop Plus Preview',
  'Copilot',
  'Command Prompt',
  'Visual Studio Code',
  'OpenAI',
  'Azure',
  'Anthropic',
  'Bitbucket',
  'GitLab',
  'Gitea',
  'English',
  'Windows',
  'macOS',
  'Linux',
  'README.md',
  'origin',
  'upstream',
  'main',
])

interface IFinding {
  readonly screen: string
  readonly component: string
  readonly field: string
  readonly text: string
  readonly source: string
}

/** Development only. Never store DOM nodes, actual user values, IDs or URLs. */
export function observeTranslations(
  doc: Document,
  literals: ReadonlyMap<string, string>
) {
  const findings = new Map<string, IFinding>()
  const translated = new Set<string>(Object.values(chinese))
  function inspect(element: Element, field: string, raw: string) {
    if (findings.size >= 200 || raw.length > 400 || !/[a-zA-Z]{3}/.test(raw)) {
      return
    }
    if (element.closest(ignore)) {
      return
    }
    const control = element.closest(controlSelector)
    if (field === 'text' && !control) {
      return
    }
    const label = raw.trim().replace(/\s+/g, ' ')
    if (
      translated.has(label) ||
      names.has(label) ||
      /[\\/@]|\b(?:git|gh)\s+[a-z-]+\b/.test(label)
    ) {
      return
    }
    // A translated label can have a hard-coded English suffix.
    const suffix = label.replace(/^.*[\u3400-\u9fff。！？：]/u, '').trim()
    const match = literals.has(label) ? label : suffix
    if (names.has(match) || translated.has(match)) {
      return
    }
    const source = literals.get(match)
    // Unrecognized prose may come from a repository or account. Keep only
    // its UI location, never the content or a reversible identifier.
    if (!source && !/\b[A-Za-z]{2,}(?: [A-Za-z]{2,}){3,}\b/.test(label)) {
      return
    }
    const screen =
      screens.find(id => element.closest('#' + id)) ??
      (element.closest('dialog,[role="dialog"]') ? 'dialog' : 'app')
    const component =
      controls.find(selector => control?.matches(selector)) ??
      (element.matches('input') ? 'input' : 'element')
    const finding = {
      screen,
      component,
      field,
      text: source ? match : '[redacted]',
      source: source ?? '',
    }
    findings.set(JSON.stringify(finding), finding)
  }

  function check(node: Node) {
    if (node.nodeType === 3 && node.parentElement) {
      inspect(node.parentElement, 'text', node.nodeValue ?? '')
    } else if (node.nodeType === 1) {
      const element = node as Element
      for (const attr of attributes) {
        const value = element.getAttribute(attr)
        if (value) {
          inspect(element, attr, value)
        }
      }
    }
  }
  function scan(root: Node) {
    if (
      !root?.isConnected ||
      getLanguage() !== 'zh-CN' ||
      findings.size >= 200
    ) {
      return
    }
    if (root.nodeType === 1 && (root as Element).closest(ignore)) {
      return
    }
    check(root)
    const filter = doc.defaultView!.NodeFilter
    const walker = doc.createTreeWalker(
      root,
      filter.SHOW_ELEMENT | filter.SHOW_TEXT,
      {
        acceptNode: node =>
          node.nodeType === 1 && (node as Element).matches(ignore)
            ? filter.FILTER_REJECT
            : filter.FILTER_ACCEPT,
      }
    )
    while (walker.nextNode()) {
      check(walker.currentNode)
    }
  }
  let refresh: ReturnType<typeof setTimeout> | undefined
  const observer = new doc.defaultView!.MutationObserver(records => {
    // Switching language rerenders the app on the next frame. Avoid
    // reporting the old English controls while React is replacing them.
    if (
      records.some(
        r => r.attributeName === 'lang' && r.target === doc.documentElement
      )
    ) {
      clearTimeout(refresh)
      refresh = setTimeout(() => {
        refresh = undefined
        scan(doc.body)
      }, 80)
      return
    }
    if (getLanguage() !== 'zh-CN' || refresh !== undefined) {
      return
    }
    for (const record of records) {
      if (record.type === 'childList') {
        record.addedNodes.forEach(scan)
      } else if (record.target.isConnected) {
        check(record.target)
      }
    }
  })
  observer.observe(doc.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: [...attributes, 'lang'],
  })
  scan(doc.body)
  return {
    report: () => Array.from(findings.values()),
    clear: () => findings.clear(),
    stop: () => {
      clearTimeout(refresh)
      observer.disconnect()
    },
  }
}
