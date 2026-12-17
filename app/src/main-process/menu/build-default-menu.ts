import { tr } from '../../lib/i18n'
import { Menu, shell, BrowserWindow } from 'electron'
import { ensureItemIds } from './ensure-item-ids'
import { MenuEvent } from './menu-event'
import { truncateWithEllipsis } from '../../lib/truncate-with-ellipsis'
import { getLogDirectoryPath } from '../../lib/logging/get-log-path'
import { UNSAFE_openDirectory } from '../shell'
import { MenuLabelsEvent } from '../../models/menu-labels'
import { RepoType } from '../../models/github-repository'
import * as ipcWebContents from '../ipc-webcontents'
import { mkdir } from 'fs/promises'
import { buildTestMenu } from './build-test-menu'
import { assertNever } from '../../lib/fatal-error'
import { getForgejoName } from '../../lib/forgejo-name'

const createPullRequestLabel = () =>
  __DARWIN__ ? tr('Create Pull Request') : tr('Create &pull request')
const defaultBranchNameValue = () =>
  __DARWIN__ ? tr('Default Branch') : tr('default branch')
const confirmRepositoryRemovalLabel = () =>
  __DARWIN__ ? tr('Remove…') : tr('&Remove…')
const repositoryRemovalLabel = () => (__DARWIN__ ? tr('Remove') : tr('&Remove'))
const confirmStashAllChangesLabel = () =>
  __DARWIN__ ? tr('Stash All Changes…') : tr('&Stash all changes…')
const stashAllChangesLabel = () =>
  __DARWIN__ ? tr('Stash All Changes') : tr('&Stash all changes')

enum ZoomDirection {
  Reset,
  In,
  Out,
}

export const separator: Electron.MenuItemConstructorOptions = {
  type: 'separator',
}

export function buildDefaultMenu(params: MenuLabelsEvent): Electron.Menu {
  return Menu.buildFromTemplate(buildDefaultMenuTemplate(params))
}

export function buildDefaultMenuTemplate({
  selectedExternalEditor,
  selectedShell,
  askForConfirmationOnForcePush,
  askForConfirmationOnRepositoryRemoval,
  hasCurrentPullRequest = false,
  contributionTargetDefaultBranch = defaultBranchNameValue(),
  isForcePushForCurrentRepository = false,
  isStashedChangesVisible = false,
  askForConfirmationWhenStashingAllChanges = true,
  gitHubRepositoryType,
  gitHubRepositoryEndpoint,
  isChangesFilterVisible = true,
  isViewModeSwitchesVisible = true,
}: MenuLabelsEvent): Electron.MenuItemConstructorOptions[] {
  contributionTargetDefaultBranch = truncateWithEllipsis(
    contributionTargetDefaultBranch,
    25
  )

  const removeRepoLabel = askForConfirmationOnRepositoryRemoval
    ? confirmRepositoryRemovalLabel()
    : repositoryRemovalLabel()

  const showPullRequestLabel =
    (__DARWIN__ ? tr('View Pull Request ') : tr('View &pull request ')) +
    onGithubLabel(gitHubRepositoryType, gitHubRepositoryEndpoint)

  const pullRequestLabel = hasCurrentPullRequest
    ? showPullRequestLabel
    : createPullRequestLabel()

  const template = new Array<Electron.MenuItemConstructorOptions>()

  if (__DARWIN__) {
    template.push({
      label: 'Desktop Plus',
      submenu: [
        {
          label: tr('About Desktop Plus'),
          click: emit('show-about'),
          id: 'about',
        },
        separator,
        {
          label: tr('Settings…'),
          id: 'preferences',
          accelerator: 'CmdOrCtrl+,',
          click: emit('show-preferences'),
        },
        {
          label: tr('Repository Options…'),
          id: 'repository-preferences',
          accelerator: 'CmdOrCtrl+Shift+,',
          click: emit('show-repository-preferences'),
        },
        separator,
        {
          label: tr('Install Command Line Tool…'),
          id: 'install-cli',
          click: emit('install-darwin-cli'),
        },
        separator,
        {
          role: 'services',
          label: tr('Services'),
          submenu: [],
        },
        separator,
        { role: 'hide', label: tr('Hide Desktop Plus') },
        { role: 'hideOthers', label: tr('Hide Others') },
        { role: 'unhide', label: tr('Show All') },
        separator,
        { role: 'quit', label: tr('Quit Desktop Plus') },
      ],
    })
  }

  const fileMenu: Electron.MenuItemConstructorOptions = {
    label: __DARWIN__ ? tr('File') : tr('&File'),
    submenu: [
      {
        label: __DARWIN__ ? tr('New Repository…') : tr('New &repository…'),
        id: 'new-repository',
        click: emit('create-repository'),
        accelerator: 'CmdOrCtrl+N',
      },
      {
        label: __DARWIN__ ? tr('New Window') : tr('New window'),
        id: 'new-window',
        click: emit('open-new-window'),
        accelerator: 'CmdOrCtrl+Alt+N',
      },
      separator,
      {
        label: __DARWIN__
          ? tr('Add Local Repository…')
          : tr('Add &local repository…'),
        id: 'add-local-repository',
        accelerator: 'CmdOrCtrl+O',
        click: emit('add-local-repository'),
      },
      {
        label: __DARWIN__ ? tr('Clone Repository…') : tr('Clo&ne repository…'),
        id: 'clone-repository',
        accelerator: 'CmdOrCtrl+Shift+O',
        click: emit('clone-repository'),
      },
    ],
  }

  if (!__DARWIN__) {
    const fileItems = fileMenu.submenu as Electron.MenuItemConstructorOptions[]
    const exitAccelerator = __WIN32__ ? 'Alt+F4' : 'CmdOrCtrl+Q'

    fileItems.push(
      separator,
      {
        label: tr('&Options…'),
        id: 'preferences',
        accelerator: 'CmdOrCtrl+,',
        click: emit('show-preferences'),
      },
      {
        label: tr('Repository options…'),
        id: 'repository-preferences',
        accelerator: 'CmdOrCtrl+Shift+,',
        click: emit('show-repository-preferences'),
      },
      separator,
      {
        role: 'quit',
        label: tr('E&xit'),
        accelerator: exitAccelerator,
      }
    )
  }

  template.push(fileMenu)

  template.push({
    label: __DARWIN__ ? tr('Edit') : tr('&Edit'),
    submenu: [
      { role: 'undo', label: __DARWIN__ ? tr('Undo') : tr('&Undo') },
      { role: 'redo', label: __DARWIN__ ? tr('Redo') : tr('&Redo') },
      separator,
      { role: 'cut', label: __DARWIN__ ? tr('Cut') : tr('Cu&t') },
      { role: 'copy', label: __DARWIN__ ? tr('Copy') : tr('&Copy') },
      { role: 'paste', label: __DARWIN__ ? tr('Paste') : tr('&Paste') },
      {
        label: __DARWIN__ ? tr('Select All') : tr('Select &all'),
        accelerator: 'CmdOrCtrl+A',
        click: emit('select-all'),
      },
      separator,
      {
        id: 'find',
        label: __DARWIN__ ? tr('Find') : tr('&Find'),
        accelerator: 'CmdOrCtrl+F',
        click: emit('find-text'),
      },
    ],
  })

  template.push({
    label: __DARWIN__ ? tr('View') : tr('&View'),
    submenu: [
      {
        label: __DARWIN__ ? tr('Show Changes') : tr('&Changes'),
        id: 'show-changes',
        accelerator: 'CmdOrCtrl+1',
        click: emit('show-changes'),
      },
      {
        label: __DARWIN__ ? tr('Show History') : tr('&History'),
        id: 'show-history',
        accelerator: 'CmdOrCtrl+2',
        click: emit('show-history'),
      },
      {
        label: __DARWIN__ ? tr('Show Compare') : tr('Compare'),
        id: 'show-compare',
        accelerator: 'CmdOrCtrl+3',
        click: emit('show-compare'),
      },
      {
        label: __DARWIN__ ? tr('Show Repository List') : tr('Repository &list'),
        id: 'show-repository-list',
        accelerator: 'CmdOrCtrl+T',
        click: emit('choose-repository'),
      },
      {
        label: __DARWIN__ ? tr('Show Branches List') : tr('&Branches list'),
        id: 'show-branches-list',
        accelerator: 'CmdOrCtrl+B',
        click: emit('show-branches'),
      },
      {
        label: __DARWIN__ ? tr('Show Worktrees List') : tr('Wor&ktrees list'),
        id: 'show-worktrees-list',
        accelerator: 'CmdOrCtrl+Alt+W',
        click: emit('show-worktrees'),
      },
      separator,
      {
        label: __DARWIN__ ? tr('Go to Summary') : tr('Go to &Summary'),
        id: 'go-to-commit-message',
        accelerator: 'CmdOrCtrl+G',
        click: emit('go-to-commit-message'),
      },
      {
        label: getStashedChangesLabel(isStashedChangesVisible),
        id: 'toggle-stashed-changes',
        accelerator: 'Ctrl+H',
        click: isStashedChangesVisible
          ? emit('hide-stashed-changes')
          : emit('show-stashed-changes'),
      },
      {
        label: __DARWIN__
          ? tr(
              '{0} Changes Filter',
              isChangesFilterVisible ? tr('Hide') : tr('Show')
            )
          : tr(
              '{0} Toggle Chan&ges Filter',
              isChangesFilterVisible ? tr('Hide') : tr('Show')
            ),
        id: 'toggle-changes-filter',
        accelerator: 'CmdOrCtrl+L',
        click: emit('toggle-changes-filter'),
      },
      {
        label: tr(
          '{0} View-Mode Toggles',
          isViewModeSwitchesVisible ? tr('Hide') : tr('Show')
        ),
        id: 'toggle-view-mode-switches',
        click: emit('toggle-view-mode-switches'),
      },
      {
        label: __DARWIN__
          ? tr('Toggle Full Screen')
          : tr('Toggle &full screen'),
        role: 'togglefullscreen',
      },
      separator,
      {
        label: __DARWIN__ ? tr('Reset Zoom') : tr('Reset zoom'),
        accelerator: 'CmdOrCtrl+0',
        click: zoom(ZoomDirection.Reset),
      },
      {
        label: __DARWIN__ ? tr('Zoom In') : tr('Zoom in'),
        accelerator: 'CmdOrCtrl+=',
        click: zoom(ZoomDirection.In),
      },
      {
        label: __DARWIN__ ? tr('Zoom Out') : tr('Zoom out'),
        accelerator: 'CmdOrCtrl+-',
        click: zoom(ZoomDirection.Out),
      },
      {
        label: __DARWIN__
          ? tr('Expand Active Resizable')
          : tr('Expand active resizable'),
        id: 'increase-active-resizable-width',
        accelerator: 'CmdOrCtrl+9',
        click: emit('increase-active-resizable-width'),
      },
      {
        label: __DARWIN__
          ? tr('Contract Active Resizable')
          : tr('Contract active resizable'),
        id: 'decrease-active-resizable-width',
        accelerator: 'CmdOrCtrl+8',
        click: emit('decrease-active-resizable-width'),
      },
      separator,
      {
        label: tr('&Reload'),
        id: 'reload-window',
        // Ctrl+Alt is interpreted as AltGr on international keyboards and this
        // can clash with other shortcuts. We should always use Ctrl+Shift for
        // chorded shortcuts, but this menu item is not a user-facing feature
        // so we are going to keep this one around.
        accelerator: 'CmdOrCtrl+Alt+R',
        click(item: any, focusedWindow: Electron.BaseWindow | undefined) {
          if (focusedWindow instanceof BrowserWindow) {
            focusedWindow.reload()
          }
        },
        visible: __RELEASE_CHANNEL__ === 'development',
      },
      {
        id: 'show-devtools',
        label: __DARWIN__
          ? tr('Toggle Developer Tools')
          : tr('&Toggle developer tools'),
        accelerator: (() => {
          return __DARWIN__ ? 'Alt+Command+I' : 'Ctrl+Shift+I'
        })(),
        click(item: any, focusedWindow: Electron.BaseWindow | undefined) {
          if (focusedWindow instanceof BrowserWindow) {
            focusedWindow.webContents.toggleDevTools()
          }
        },
      },
    ],
  })

  const pushLabel = getPushLabel(
    isForcePushForCurrentRepository,
    askForConfirmationOnForcePush
  )

  const pushEventType = isForcePushForCurrentRepository ? 'force-push' : 'push'

  template.push({
    label: __DARWIN__ ? tr('Repository') : tr('&Repository'),
    id: 'repository',
    submenu: [
      {
        id: 'push',
        label: pushLabel,
        accelerator: 'CmdOrCtrl+P',
        click: emit(pushEventType),
      },
      {
        id: 'pull',
        label: __DARWIN__ ? tr('Pull') : tr('Pu&ll'),
        accelerator: 'CmdOrCtrl+Shift+P',
        click: emit('pull'),
      },
      {
        id: 'fetch',
        label: __DARWIN__ ? tr('Fetch') : tr('&Fetch'),
        accelerator: 'CmdOrCtrl+Shift+T',
        click: emit('fetch'),
      },
      {
        label: removeRepoLabel,
        id: 'remove-repository',
        accelerator: 'CmdOrCtrl+Backspace',
        click: emit('remove-repository'),
      },
      separator,
      {
        id: 'view-repository-on-github',
        label:
          (__DARWIN__ ? tr('View ') : tr('&View ')) +
          onGithubLabel(gitHubRepositoryType, gitHubRepositoryEndpoint),
        accelerator: 'CmdOrCtrl+Shift+G',
        click: emit('view-repository-on-github'),
      },
      {
        label: __DARWIN__
          ? tr('Open in {0}', selectedShell ?? tr('Shell'))
          : tr('O&pen in {0}', selectedShell ?? tr('shell')),
        id: 'open-in-shell',
        accelerator: 'Ctrl+`',
        click: emit('open-in-shell'),
      },
      {
        label: __DARWIN__
          ? tr('Show in Finder')
          : __WIN32__
          ? tr('Show in E&xplorer')
          : tr('Show in your File Manager'),
        id: 'open-working-directory',
        accelerator: 'CmdOrCtrl+Shift+F',
        click: emit('open-working-directory'),
      },
      {
        label: __DARWIN__
          ? tr('Open in {0}', selectedExternalEditor ?? tr('External Editor'))
          : tr('&Open in {0}', selectedExternalEditor ?? tr('external editor')),
        id: 'open-external-editor',
        accelerator: 'CmdOrCtrl+Shift+A',
        click: emit('open-external-editor'),
      },
      {
        label: __DARWIN__
          ? tr('Open in GitHub Copilot')
          : tr('Open in GitHub &Copilot'),
        id: 'open-in-copilot-app',
        visible: !__LINUX__,
        accelerator: 'CmdOrCtrl+Shift+J',
        click: emit('open-in-copilot-app'),
      },
      {
        label: __DARWIN__ ? tr('Open With…') : tr('Open &with…'),
        id: 'open-with-external-editor',
        accelerator: 'CmdOrCtrl+Shift+Alt+A',
        click: emit('open-with-external-editor'),
      },
      separator,
      {
        id: 'create-issue-in-repository-on-github',
        label:
          (__DARWIN__ ? tr('Create Issue ') : tr('Create &issue ')) +
          onGithubLabel(gitHubRepositoryType, gitHubRepositoryEndpoint),
        accelerator: 'CmdOrCtrl+I',
        click: emit('create-issue-in-repository-on-github'),
      },
      separator,
      {
        id: 'create-worktree',
        label: __DARWIN__ ? tr('New Worktree…') : tr('New work&tree…'),
        click: emit('create-worktree'),
        accelerator: 'CmdOrCtrl+Shift+W',
      },
      separator,
      {
        label: __DARWIN__
          ? tr('Repository Settings…')
          : tr('Repository &settings…'),
        id: 'show-repository-settings',
        click: emit('show-repository-settings'),
      },
      {
        id: 'manage-remotes',
        label: __DARWIN__ ? tr('Manage Remotes…') : tr('Manage remotes…'),
        click: emit('manage-remotes'),
      },
    ],
  })

  const branchSubmenu = [
    {
      label: __DARWIN__ ? tr('New Branch…') : tr('New &branch…'),
      id: 'create-branch',
      accelerator: 'CmdOrCtrl+Shift+N',
      click: emit('create-branch'),
    },
    {
      label: __DARWIN__ ? tr('Rename…') : tr('&Rename…'),
      id: 'rename-branch',
      accelerator: 'CmdOrCtrl+Shift+R',
      click: emit('rename-branch'),
    },
    {
      label: __DARWIN__ ? tr('Delete…') : tr('&Delete…'),
      id: 'delete-branch',
      accelerator: 'CmdOrCtrl+Shift+D',
      click: emit('delete-branch'),
    },
    separator,
    {
      label: __DARWIN__
        ? tr('Discard All Changes…')
        : tr('Discard all changes…'),
      id: 'discard-all-changes',
      accelerator: 'CmdOrCtrl+Shift+Backspace',
      click: emit('discard-all-changes'),
    },
    {
      label: __DARWIN__
        ? tr('Permanently Discard All Changes…')
        : tr('Permanently discard all changes…'),
      id: 'permanently-discard-all-changes',
      click: emit('permanently-discard-all-changes'),
    },
    {
      label: askForConfirmationWhenStashingAllChanges
        ? confirmStashAllChangesLabel()
        : stashAllChangesLabel(),
      id: 'stash-all-changes',
      accelerator: 'CmdOrCtrl+Shift+S',
      click: emit('stash-all-changes'),
    },
    separator,
    {
      label: __DARWIN__
        ? tr('Update from {0}', contributionTargetDefaultBranch)
        : tr('&Update from {0}', contributionTargetDefaultBranch),
      id: 'update-branch-with-contribution-target-branch',
      accelerator: 'CmdOrCtrl+Shift+U',
      click: emit('update-branch-with-contribution-target-branch'),
    },
    {
      label: __DARWIN__ ? tr('Compare to Branch') : tr('&Compare to branch'),
      id: 'compare-to-branch',
      accelerator: 'CmdOrCtrl+Shift+B',
      click: emit('compare-to-branch'),
    },
    {
      label: __DARWIN__
        ? tr('Merge into Current Branch…')
        : tr('&Merge into current branch…'),
      id: 'merge-branch',
      accelerator: 'CmdOrCtrl+Shift+M',
      click: emit('merge-branch'),
    },
    {
      label: __DARWIN__
        ? tr('Squash and Merge into Current Branch…')
        : tr('Squas&h and merge into current branch…'),
      id: 'squash-and-merge-branch',
      accelerator: 'CmdOrCtrl+Shift+H',
      click: emit('squash-and-merge-branch'),
    },
    {
      label: __DARWIN__
        ? tr('Rebase Current Branch…')
        : tr('R&ebase current branch…'),
      id: 'rebase-branch',
      accelerator: 'CmdOrCtrl+Shift+E',
      click: emit('rebase-branch'),
    },
    separator,
    {
      label:
        tr('Compare ') +
        onGithubLabel(gitHubRepositoryType, gitHubRepositoryEndpoint),
      id: 'compare-on-github',
      accelerator: 'CmdOrCtrl+Shift+C',
      click: emit('compare-on-github'),
    },
    {
      label:
        (__DARWIN__ ? tr('View Branch ') : tr('View branch ')) +
        onGithubLabel(gitHubRepositoryType, gitHubRepositoryEndpoint),
      id: 'branch-on-github',
      accelerator: 'CmdOrCtrl+Alt+B',
      click: emit('branch-on-github'),
    },
  ]

  branchSubmenu.push({
    label: __DARWIN__ ? tr('Preview Pull Request') : tr('Preview pull request'),
    id: 'preview-pull-request',
    accelerator: 'CmdOrCtrl+Alt+P',
    click: emit('preview-pull-request'),
  })

  branchSubmenu.push({
    label: pullRequestLabel,
    id: 'create-pull-request',
    accelerator: 'CmdOrCtrl+R',
    click: emit('open-pull-request'),
  })

  template.push({
    label: __DARWIN__ ? tr('Branch') : tr('&Branch'),
    id: 'branch',
    submenu: branchSubmenu,
  })

  if (__DARWIN__) {
    template.push({
      role: 'window',
      label: tr('Window'),
      submenu: [
        { role: 'minimize', label: tr('Minimize') },
        { role: 'zoom', label: tr('Zoom') },
        { role: 'close', label: tr('Close') },
        separator,
        { role: 'front', label: tr('Bring All to Front') },
      ],
    })
  }

  const submitIssueItem: Electron.MenuItemConstructorOptions = {
    label: __DARWIN__ ? tr('Report Issue…') : tr('Report issue…'),
    click() {
      shell
        .openExternal(
          'https://github.com/desktop-plus/desktop-plus/issues/new/choose'
        )
        .catch(err => log.error('Failed opening issue creation page', err))
    },
  }

  const showUserGuides: Electron.MenuItemConstructorOptions = {
    label: tr('Show User Guides'),
    click() {
      shell
        .openExternal('https://docs.github.com/en/desktop')
        .catch(err => log.error('Failed opening user guides page', err))
    },
  }

  const showKeyboardShortcuts: Electron.MenuItemConstructorOptions = {
    label: __DARWIN__
      ? tr('Show Keyboard Shortcuts')
      : tr('Show keyboard shortcuts'),
    click() {
      shell
        .openExternal(
          'https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/keyboard-shortcuts'
        )
        .catch(err => log.error('Failed opening keyboard shortcuts page', err))
    },
  }

  const showLogsLabel = __DARWIN__
    ? tr('Show Logs in Finder')
    : __WIN32__
    ? tr('S&how logs in Explorer')
    : tr('S&how logs in your File Manager')

  const showLogsItem: Electron.MenuItemConstructorOptions = {
    label: showLogsLabel,
    click() {
      const logPath = getLogDirectoryPath()
      mkdir(logPath, { recursive: true })
        .then(() => UNSAFE_openDirectory(logPath))
        .catch(err => log.error('Failed opening logs directory', err))
    },
  }

  const helpItems = [
    submitIssueItem,
    showUserGuides,
    showKeyboardShortcuts,
    showLogsItem,
  ]

  helpItems.push(...buildTestMenu())

  if (__DARWIN__) {
    template.push({
      role: 'help',
      label: tr('Help'),
      submenu: helpItems,
    })
  } else {
    template.push({
      label: tr('&Help'),
      submenu: [
        ...helpItems,
        separator,
        {
          label: tr('&About Desktop Plus'),
          click: emit('show-about'),
          id: 'about',
        },
      ],
    })
  }

  ensureItemIds(template)

  return template
}

function getPushLabel(
  isForcePushForCurrentRepository: boolean,
  askForConfirmationOnForcePush: boolean
): string {
  if (!isForcePushForCurrentRepository) {
    return __DARWIN__ ? tr('Push') : tr('P&ush')
  }

  if (askForConfirmationOnForcePush) {
    return __DARWIN__ ? tr('Force Push…') : tr('Force P&ush…')
  }

  return __DARWIN__ ? tr('Force Push') : tr('Force P&ush')
}

function getStashedChangesLabel(isStashedChangesVisible: boolean): string {
  if (isStashedChangesVisible) {
    return __DARWIN__ ? tr('Hide Stashed Changes') : tr('H&ide stashed changes')
  }

  return __DARWIN__ ? tr('Show Stashed Changes') : tr('Show stashed changes')
}

type ClickHandler = (
  menuItem: Electron.MenuItem,
  browserWindow: Electron.BaseWindow | undefined,
  event: Electron.KeyboardEvent
) => void

/**
 * Utility function returning a Click event handler which, when invoked, emits
 * the provided menu event over IPC.
 */
export function emit(name: MenuEvent): ClickHandler {
  return (_, focusedWindow) => {
    // focusedWindow can be null if the menu item was clicked without the window
    // being in focus. A simple way to reproduce this is to click on a menu item
    // while in DevTools. Since Desktop only supports one window at a time we
    // can be fairly certain that the first BrowserWindow we find is the one we
    // want.
    const window =
      focusedWindow instanceof BrowserWindow
        ? focusedWindow
        : BrowserWindow.getAllWindows()[0]
    if (window !== undefined) {
      if (!window.isVisible()) {
        window.show()
      }
      ipcWebContents.send(window.webContents, 'menu-event', name)
    }
  }
}

/** The zoom steps that we support, these factors must sorted */
const ZoomInFactors = [0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2]
const ZoomOutFactors = ZoomInFactors.slice().reverse()

/**
 * Returns the element in the array that's closest to the value parameter. Note
 * that this function will throw if passed an empty array.
 */
function findClosestValue(arr: Array<number>, value: number) {
  return arr.reduce((previous, current) => {
    return Math.abs(current - value) < Math.abs(previous - value)
      ? current
      : previous
  })
}

function onGithubLabel(
  gitHubRepositoryType: RepoType | null,
  endpoint: string | null
): string {
  switch (gitHubRepositoryType) {
    case 'github':
      return tr('on GitHub')
    case 'bitbucket':
      return tr('on Bitbucket')
    case 'gitlab':
      return tr('on GitLab')
    case 'forgejo':
      return tr('on {0}', getForgejoName(endpoint))
    case 'gitea':
      return tr('on Gitea')
    case null:
      return tr('in your browser')
    default:
      assertNever(gitHubRepositoryType, `Unknown type: ${gitHubRepositoryType}`)
  }
}

/**
 * Figure out the next zoom level for the given direction and alert the renderer
 * about a change in zoom factor if necessary.
 */
function zoom(direction: ZoomDirection): ClickHandler {
  return (menuItem, window) => {
    if (!(window instanceof BrowserWindow)) {
      return
    }

    const { webContents } = window

    if (direction === ZoomDirection.Reset) {
      webContents.zoomFactor = 1
      ipcWebContents.send(webContents, 'zoom-factor-changed', 1)
    } else {
      const rawZoom = webContents.zoomFactor
      const zoomFactors =
        direction === ZoomDirection.In ? ZoomInFactors : ZoomOutFactors

      // So the values that we get from zoomFactor property are floating point
      // precision numbers from chromium, that don't always round nicely, so
      // we'll have to do a little trick to figure out which of our supported
      // zoom factors the value is referring to.
      const currentZoom = findClosestValue(zoomFactors, rawZoom)

      const nextZoomLevel = zoomFactors.find(f =>
        direction === ZoomDirection.In ? f > currentZoom : f < currentZoom
      )

      // If we couldn't find a zoom level (likely due to manual manipulation
      // of the zoom factor in devtools) we'll just snap to the closest valid
      // factor we've got.
      const newZoom = nextZoomLevel === undefined ? currentZoom : nextZoomLevel

      webContents.zoomFactor = newZoom
      ipcWebContents.send(webContents, 'zoom-factor-changed', newZoom)
    }
  }
}
