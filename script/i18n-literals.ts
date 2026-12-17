import * as Path from 'path'
import ts from 'typescript'

/** Only public UI literals can be included verbatim in runtime reports. */
export function getUILiterals() {
  const ui = Path.resolve(__dirname, '../app/src/ui')
  const entries = new Map<string, string>()
  for (const file of ts.sys.readDirectory(ui, ['.tsx', '.ts'])) {
    const text = ts.sys.readFile(file)
    if (!text || file.endsWith('.generated.ts')) {
      continue
    }
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest)
    const relative = Path.relative(ui, file).replace(/\\/g, '/')
    function visit(node: ts.Node) {
      if (
        ts.isStringLiteralLike(node) ||
        ts.isJsxText(node) ||
        ts.isTemplateLiteralToken(node)
      ) {
        const label = node.text.trim().replace(/\s+/g, ' ')
        if (
          label.length <= 180 &&
          /[A-Za-z]{3}/.test(label) &&
          !/[\\/{}@]/.test(label) &&
          !entries.has(label)
        ) {
          const line =
            source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
          entries.set(label, `${relative}:${line}`)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  return Array.from(entries)
}
