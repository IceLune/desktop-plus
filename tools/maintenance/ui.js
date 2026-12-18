const api = window.maintenance
const $ = id => document.getElementById(id)
const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  branch:
    'M6 3v12 M6 15Q6 9 16 8 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M21 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  lang: 'M2 5h13 M8 2v3 M12 5Q10 15 3 18 M5 9l7 7 M12 21l5-12 5 12 M14 17h6',
  box: 'M12 2l10 5v10l-10 5-10-5V7z M2 7l10 5 10-5 M12 12v10 M7 4.5l10 5',
  terminal: 'M2 4h20v16H2z M6 9l3 3-3 3 M12 15h5',
  clock: 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M12 6v6l4 2',
  folder: 'M2 5h7l2 2h11v13H2z',
  repo: 'M5 19V5q0-2 2-2h12v18H7a2 2 0 0 1 0-4h12 M9 7h6',
  refresh: 'M20 9a9 9 0 1 0 0 7 M20 3v6h-6',
  alert: 'M12 3L2 20H22Z M12 9v4 M12 16v.2',
}
function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="' +
    icons[name] +
    '"/></svg>'
  )
}
document
  .querySelectorAll('[data-icon]')
  .forEach(e => (e.innerHTML = icon(e.dataset.icon)))
const art =
  '<svg class="art" viewBox="0 0 220 120" aria-hidden="true"><g fill="none" stroke-width="4"><path stroke="#bcc4fa" d="M0 86H220"/><path stroke="#7578e8" d="M44 86C86 86 65 32 107 32H210"/><path stroke="#9da0ef" stroke-dasharray="5 5" d="M126 32C170 32 150 86 192 86"/></g><g fill="#fff" stroke-width="4" stroke="#777aea"><circle cx="44" cy="86" r="7"/><circle cx="110" cy="32" r="7"/><circle cx="110" cy="86" r="7"/><circle cx="192" cy="86" r="7"/><circle cx="192" cy="32" r="7" fill="#777aea"/></g></svg>'
const esc = value =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const stamp = data =>
  data
    ? '报告时间 ' +
      new Date(data.time).toLocaleString('zh-CN', { hour12: false })
    : '暂无本地报告'
const labels = {
  check: '检查上游更新',
  sync: '同步上游',
  scan: '扫描汉化',
  test: '运行汉化测试',
  preview: '构建测试版本',
  draft: '创建发布草稿',
  verify: '复验已有草稿',
}
let page = 'overview',
  tab = 'files',
  state,
  busy = false,
  history = '',
  failedCheck = false
const btn = (action, primary = false, disabled = false) =>
  '<button data-run="' +
  action +
  '" class="' +
  (primary ? 'primary' : '') +
  '" ' +
  (busy || disabled ? 'disabled' : '') +
  '>' +
  labels[action] +
  '</button>'
const open = (key, label) =>
  '<button data-open="' + key + '">' + label + ' ↗</button>'
const goto = (key, label) =>
  '<button data-page="' + key + '">' + label + ' →</button>'
const group = (title, desc, actions) =>
  '<div class="block"><h2>' +
  esc(title) +
  '</h2><p>' +
  esc(desc) +
  '</p><div class="row">' +
  actions +
  '</div></div>'
const entry = (tag, title, note = '', style = '') =>
  '<div class="entry"><span class="tag ' +
  style +
  '">' +
  esc(tag) +
  '</span><div>' +
  esc(title) +
  (note ? '<small>' + esc(note) + '</small>' : '') +
  '</div></div>'
const empty = text => '<div class="empty">' + esc(text) + '</div>'
function panel(title, note, body, actions = '') {
  return (
    '<section class="panel"><div class="heading row spread"><div><h2>' +
    esc(title) +
    '</h2><p>' +
    esc(note) +
    '</p></div>' +
    actions +
    '</div>' +
    body +
    '</section>'
  )
}
function stat(name, count, key, glyph, warn = false) {
  return (
    '<button class="stat" data-tab="' +
    key +
    '"><span>' +
    name +
    icon(glyph) +
    '</span><b class="' +
    (count && warn ? 'warn' : '') +
    '">' +
    (count ?? '—') +
    '</b></button>'
  )
}
function upstream() {
  const { up, current, changes, merge, branch } = state
  const ready = current && !failedCheck
  const files = up?.files ?? [],
    conflicts = up?.conflicts ?? []
  const added = [],
    removed = []
  for (const item of up?.messages ?? []) {
    for (const [key, rows] of [
      ['added', added],
      ['removed', removed],
    ]) {
      for (const s of item[key])
        rows.push({ ...s, where: item.file + ' · 行 ' + s.lines.join(', ') })
    }
  }
  const missing = added.filter(x => !x.inCatalog).length
  const blocked =
    busy ||
    !ready ||
    !up.incoming ||
    conflicts.length ||
    changes.length ||
    merge
  const title =
    branch !== 'custom'
      ? '请切换到 custom 分支'
      : merge
      ? '合并待处理'
      : failedCheck
      ? '请重新检查上游'
      : !ready
      ? '等待检查上游'
      : conflicts.length
      ? '检测到合并冲突'
      : up.incoming
      ? '有 ' + up.incoming + ' 个待同步提交'
      : '上次检查时已是最新'
  const note = merge
    ? '请检查合并结果，再决定提交或放弃。'
    : !ready
    ? '检查只会获取上游信息，旧报告仅供参考。'
    : 'desktop-plus / main　·　' + stamp(up)
  let html =
    '<section class="hero">' +
    art +
    '<h2>' +
    esc(title) +
    '</h2><p>' +
    esc(note) +
    '</p><div class="row">' +
    btn('check', true, branch !== 'custom') +
    btn('sync', false, blocked) +
    (state.compare && up.incoming ? open('compare', 'GitHub 差异') : '') +
    '</div></section>'
  html +=
    '<div class="stats">' +
    stat('变更文件', ready ? files.length : null, 'files', 'branch') +
    stat(
      '冲突文件',
      ready ? conflicts.length : null,
      'conflicts',
      'alert',
      true
    ) +
    stat('词库未收录', ready ? missing : null, 'added', 'lang', true) +
    '</div>'
  if (page === 'overview') {
    const dirty = changes.length
    const scan = state.scan
    const total = scan
      ? scan.issues.length + scan.unused.length + scan.candidates.length
      : null
    html += panel(
      '本地工作区',
      merge
        ? '合并尚未提交，请先核对差异和汉化报告。'
        : dirty
        ? '有 ' + dirty + ' 项改动，提交或使用 stash 保存后才能同步。'
        : '当前没有未提交的改动。',
      changes
        .map(c =>
          entry(
            { '??': '新增', M: '修改', A: '添加', D: '删除', UU: '冲突' }[
              c.code.trim()
            ] ?? c.code.trim(),
            c.file
          )
        )
        .join(''),
      goto('up', '上游报告')
    )
    html += panel(
      '汉化完整性',
      scan
        ? scan.keys + ' 条词库记录 · ' + total + ' 项待检查 · ' + stamp(scan)
        : stamp(scan),
      '',
      '<div class="row">' + btn('scan') + goto('scan', '查看报告') + '</div>'
    )
    return html
  }
  const tabs = {
    files: ['变更文件', files],
    conflicts: ['冲突文件', conflicts],
    added: ['新增文案', added],
    removed: ['移除文案', removed],
  }
  let body =
    '<div class="tabs">' +
    Object.entries(tabs)
      .map(
        ([key, [label, rows]]) =>
          '<button class="' +
          (key === tab ? 'active' : '') +
          '" data-tab="' +
          key +
          '">' +
          label +
          ' ' +
          rows.length +
          '</button>'
      )
      .join('') +
    '</div>'
  const [label, rows] = tabs[tab]
  body +=
    rows
      .map(s =>
        typeof s === 'string'
          ? entry(tab === 'files' ? '变更' : '冲突', s)
          : entry(
              tab === 'removed' ? '移除' : s.inCatalog ? '已收录' : '待复核',
              s.text,
              s.where,
              s.inCatalog ? 'ok' : 'warn'
            )
      )
      .join('') || empty(up ? '没有' + label : '请先检查上游更新')
  return (
    html +
    panel(
      '差异报告',
      stamp(up) + ' · 英文候选可能包含日志和内部标识。',
      body,
      open('daily', '每日检查')
    )
  )
}
function scan() {
  const r = state.scan
  let items = ''
  if (r)
    items =
      r.issues.map(t => entry('错误', t, '', 'warn')).join('') +
      r.candidates
        .map(c => entry('候选', c.text, c.location, 'warn'))
        .join('') +
      r.unused.map(t => entry('未使用', t)).join('')
  return (
    '<section class="panel">' +
    group(
      '全量汉化检查',
      '扫描当前工作区内的翻译调用、未使用词条和疑似漏译文案。',
      btn('scan', true) + btn('test') + goto('log', '查看运行记录')
    ) +
    '</section>' +
    panel(
      '本地扫描报告',
      stamp(r) +
        (r
          ? ' · ' +
            r.files +
            ' 个文件 · ' +
            r.calls +
            ' 处调用 · ' +
            r.keys +
            ' 条词库记录'
          : ''),
      items || empty(r ? '上次扫描未发现问题' : '请先扫描汉化')
    )
  )
}
function release() {
  return (
    '<section class="panel">' +
    group(
      '本地测试版本',
      '使用当前工作区生成独立 Preview，覆盖 dist/preview，不安装、不上传。',
      btn('preview', true) + open('preview', '打开输出目录')
    ) +
    group(
      'GitHub 发布草稿',
      '远端 custom 工作流会检查版本号、构建安装包并测试升级。不会修改本地版本号或自动公开。' +
        (state.cli
          ? '需要 GitHub CLI 已登录并拥有工作流权限。'
          : '未检测到 GitHub CLI。请在 GitHub 点击 Run workflow，选择 custom 分支和对应任务。'),
      (state.cli ? btn('draft', true) + btn('verify') : '') +
        open('draft', '打开 Windows 工作流') +
        open('releases', '发行版本')
    ) +
    group(
      '本地源码版本  ' + state.version,
      '本地未推送的改动不会进入远端草稿。',
      goto('log', '查看运行记录')
    ) +
    '</section>'
  )
}
function render() {
  if (!state) return
  document.querySelectorAll('nav button').forEach(b => {
    b.classList.toggle('active', b.dataset.page === page)
    if (b.dataset.page === page) $('title').textContent = b.textContent
  })
  $('branch').textContent = state.branch || '分离 HEAD'
  $('head').textContent = state.head.slice(0, 8)
  $('refresh').disabled = busy
  $('content').innerHTML =
    page === 'release'
      ? release()
      : page === 'scan'
      ? scan()
      : page === 'log'
      ? panel(
          '本次会话',
          '关闭窗口后清空运行记录。',
          '<pre id="log">' + esc(history || '暂无运行记录') + '</pre>'
        )
      : upstream()
  if ($('log')) $('log').scrollTop = $('log').scrollHeight
}
function notice(text, style = '') {
  $('notice').hidden = !text
  $('notice').className = style
  $('notice').textContent = text
}
function log(text) {
  history = (history + text).slice(-64000)
  if ($('log')) {
    $('log').textContent = history
    $('log').scrollTop = $('log').scrollHeight
  }
}
api.output(log)
async function refresh() {
  state = await api.snapshot()
  render()
}
async function run(action) {
  if (busy) return
  busy = true
  render()
  notice(labels[action] + '中… 可在运行记录查看进度。', 'busy')
  log('\n[' + new Date().toLocaleTimeString() + '] ' + labels[action] + '\n')
  try {
    const previousTime = state.up?.time
    const code = await api.execute(action)
    if (action === 'check' || action === 'sync') {
      state = await api.snapshot()
      if (code !== null)
        failedCheck = code !== 0 && state.up?.time === previousTime
    }
    const result =
      code === null
        ? '操作已取消'
        : code !== 0
        ? labels[action] + '未通过，请查看报告和运行记录。'
        : action === 'sync'
        ? '同步结束，请检查工作区。尚未提交或推送。'
        : action === 'draft' || action === 'verify'
        ? '已请求' + labels[action] + '，请在 GitHub 查看运行进度。'
        : labels[action] + '完成'
    log(result + '\n')
    notice(result, code ? 'error' : '')
    if (action === 'scan') page = 'scan'
    if ((action === 'check' || action === 'sync') && code) {
      if (failedCheck) page = 'log'
      else if (state.up?.conflicts.length) {
        page = 'up'
        tab = 'conflicts'
      } else if (state.merge) page = 'scan'
    }
  } finally {
    busy = false
    await refresh()
  }
}
function fail(e) {
  notice(e.message, 'error')
  log(e.message + '\n')
}
document.addEventListener('click', async event => {
  const el = event.target.closest('button')
  if (!el) return
  const d = el.dataset
  try {
    if (d.page || d.tab) {
      page = d.page || 'up'
      tab = d.tab || 'files'
      render()
      document.querySelector('main').scrollTop = 0
    }
    if (d.open) {
      const error = await api.open(d.open)
      if (error) notice(error, 'error')
    }
    if (d.run) await run(d.run)
    if (el.id === 'refresh') {
      notice('')
      await refresh()
    }
  } catch (e) {
    fail(e)
  }
})
window.addEventListener('focus', () => {
  if (!busy) refresh().catch(fail)
})
refresh().catch(fail)
