import ts from 'typescript'

// Compare upstream with its merge base, never with the already localized UI.
// These are review hints, not a proof that each string is user-visible.
function literals(file, source) {
  const src = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const values = new Map()
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return
    if (
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      ts.isTemplateExpression(node)
    ) {
      const value = (
        ts.isTemplateExpression(node)
          ? node.head.text +
            node.templateSpans.map(s => '{}' + s.literal.text).join('')
          : node.text
      )
        .replace(/\s+/g, ' ')
        .trim()
      if (/[a-zA-Z]/.test(value) && !/^(?:https?:|\.\.?\/)/.test(value)) {
        const line =
          src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1
        const entries = values.get(value) ?? []
        entries.push(line)
        values.set(value, entries)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(src)
  return values
}

export function diffMessages(file, before, after, translations) {
  const old = literals(file, before)
  const current = literals(file, after)
  function difference(a, b) {
    const results = []
    for (const [text, lines] of a) {
      const unchanged = b.get(text)?.length ?? 0
      if (lines.length > unchanged) {
        results.push({
          text,
          lines,
          count: lines.length - unchanged,
          inCatalog: Object.hasOwn(translations, text),
        })
      }
    }
    return results
  }
  return {
    file,
    added: difference(current, old),
    removed: difference(old, current),
  }
}
