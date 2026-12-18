const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { links, jobs, snapshot, syncBlock, run } = require('./core.cjs')
const root = path.resolve(__dirname, '../..')
const index = path.join(__dirname, 'index.html')
const icon = path.join(root, 'app/static/logos/custom/icon-logo.ico')
app.setPath(
  'userData',
  path.join(app.getPath('appData'), 'Desktop Plus Maintenance')
)
let win
let busy = false
function handle(channel, fn) {
  ipcMain.handle(channel, (event, arg) => {
    if (
      event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame ||
      event.senderFrame.url !== pathToFileURL(index).href
    )
      throw new Error('非法请求')
    return fn(arg)
  })
}
async function confirm(message, detail, button) {
  const { response } = await dialog.showMessageBox(win, {
    type: 'question',
    buttons: ['取消', button],
    defaultId: 0,
    cancelId: 0,
    message,
    detail,
  })
  return response === 1
}
const prompts = {
  sync: [
    '同步上游到本地 custom？',
    '会重新预检并合并到工作区，随后扫描汉化。不会提交或推送。',
    '同步上游',
  ],
  preview: [
    '构建本地 Preview？',
    '会重新生成 out 和 dist/preview，覆盖旧的预览构建。不会安装或发布。',
    '开始构建',
  ],
  verify: [
    '复验已有草稿？',
    '在 GitHub 的临时 Windows 环境中下载并验证远端 custom 当前版本的草稿，不创建或发布版本。',
    '复验草稿',
  ],
  draft: [
    '触发 GitHub 草稿工作流？',
    '使用 IceLune/desktop-plus 远端 custom 当前版本，运行 Windows 构建与升级验证。不会上传本地改动或公开发布。',
    '创建草稿',
  ],
}
async function execute(action) {
  if (!Object.hasOwn(jobs, action) || busy)
    throw new Error('操作不可用或已有任务正在运行。')
  busy = true
  try {
    const state = await snapshot(root)
    if (action === 'sync') {
      const reason = syncBlock(state)
      if (reason) throw new Error(reason)
    }
    if ((action === 'draft' || action === 'verify') && !state.cli)
      throw new Error('请通过 GitHub Actions 手动运行草稿工作流。')
    if (Object.hasOwn(prompts, action) && !(await confirm(...prompts[action])))
      return null
    if (action === 'draft' || action === 'verify') {
      const { promisify } = require('node:util')
      const { execFile } = require('node:child_process')
      try {
        await promisify(execFile)(
          jobs[action][0],
          ['auth', 'status', '--active', '--hostname', 'github.com'],
          { windowsHide: true, timeout: 20000 }
        )
      } catch {
        throw new Error(
          '无法确认 GitHub CLI 登录状态。请检查网络或运行 gh auth login，也可以打开 GitHub 工作流页面。'
        )
      }
    }
    const code = await run(root, action, text =>
      win.webContents.send('output', text)
    )
    return code
  } finally {
    busy = false
  }
}
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.show()
      win.focus()
    }
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    win = new BrowserWindow({
      width: 1150,
      height: 780,
      minWidth: 920,
      minHeight: 680,
      icon,
      title: 'Desktop Plus 维护中心',
      backgroundColor: '#f6f8fc',
      show: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    })
    win.removeMenu()
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', e => e.preventDefault())
    win.on('close', e => {
      if (busy) {
        e.preventDefault()
        dialog.showMessageBox(win, {
          message: '任务正在运行，请等待完成后再关闭。',
        })
      }
    })
    handle('snapshot', () => snapshot(root))
    handle('execute', execute)
    handle('open', async key => {
      if (key === 'preview')
        return shell.openPath(path.join(root, 'dist/preview'))
      if (key === 'root') return shell.openPath(root)
      const url =
        key === 'compare'
          ? (await snapshot(root)).compare
          : Object.hasOwn(links, key)
          ? links[key]
          : null
      if (url) return shell.openExternal(url)
    })
    win.once('ready-to-show', () => win.show())
    win.loadFile(index)
  })
}
