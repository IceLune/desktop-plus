import { tr } from '../../lib/i18n'
import { MenuItemConstructorOptions } from 'electron'
import { enableTestMenuItems } from '../../lib/feature-flag'
import { emit, separator } from './build-default-menu'

export function buildTestMenu() {
  if (!enableTestMenuItems()) {
    return []
  }

  const testMenuItems: MenuItemConstructorOptions[] = []

  if (__WIN32__) {
    testMenuItems.push(separator, {
      label: tr('Command Line Tool'),
      submenu: [
        {
          label: tr('Install'),
          click: emit('install-windows-cli'),
        },
        {
          label: tr('Uninstall'),
          click: emit('uninstall-windows-cli'),
        },
      ],
    })
  }

  const errorDialogsSubmenu: MenuItemConstructorOptions[] = [
    {
      label: tr('Confirm Committing Conflicted Files'),
      click: emit('test-confirm-committing-conflicted-files'),
    },
    {
      label: tr('Discarded Changes Will Be Unrecoverable'),
      click: emit('test-discarded-changes-will-be-unrecoverable'),
    },
    {
      label: tr('Do you want to fork this repository?'),
      click: emit('test-do-you-want-fork-this-repository'),
    },
    {
      label: tr('Newer Commits On Remote'),
      click: emit('test-newer-commits-on-remote'),
    },
    {
      label: tr('Files Too Large'),
      click: emit('test-files-too-large'),
    },
    {
      label: tr('Generic Git Authentication'),
      click: emit('test-generic-git-authentication'),
    },
    {
      label: tr('Invalidated Account Token'),
      click: emit('test-invalidated-account-token'),
    },
  ]

  if (__DARWIN__) {
    errorDialogsSubmenu.push({
      label: tr('Move to Application Folder'),
      click: emit('test-move-to-application-folder'),
    })
  }

  errorDialogsSubmenu.push(
    {
      label: tr('Push Rejected'),
      click: emit('test-push-rejected'),
    },
    {
      label: tr('Re-Authorization Required'),
      click: emit('test-re-authorization-required'),
    },
    {
      label: tr('Unable to Locate Git'),
      click: emit('test-unable-to-locate-git'),
    },
    {
      label: tr('Unable to Open External Editor'),
      click: emit('test-no-external-editor'),
    },
    {
      label: tr('Unable to Open Shell'),
      click: emit('test-unable-to-open-shell'),
    },
    {
      label: tr('Untrusted Server'),
      click: emit('test-untrusted-server'),
    },
    {
      label: tr('Update Existing Git LFS Filters?'),
      click: emit('test-update-existing-git-lfs-filters'),
    },
    {
      label: tr('Upstream Already Exists'),
      click: emit('test-upstream-already-exists'),
    }
  )

  testMenuItems.push(
    separator,
    {
      label: tr('Crash main process…'),
      click() {
        throw new Error('Boomtown!')
      },
    },
    {
      label: tr('Crash renderer process…'),
      click: emit('boomtown'),
    },
    {
      label: tr('Prune branches'),
      click: emit('test-prune-branches'),
    },
    {
      label: tr('Show notification'),
      click: emit('test-notification'),
    },
    {
      label: tr('Dispatch CLI action'),
      click: emit('test-cli-action'),
    },
    {
      label: tr('Send stats'),
      click: emit('test-send-stats'),
    },
    {
      label: tr('Show popup'),
      submenu: [
        {
          label: tr('Release notes'),
          click: emit('test-release-notes-popup'),
        },
        {
          label: tr('Thank you'),
          click: emit('test-thank-you-popup'),
        },
        {
          label: tr('Show App Error'),
          click: emit('test-app-error'),
        },
        {
          label: tr('Octicons'),
          click: emit('test-icons'),
        },
        {
          label: tr('About dialog (test mode)'),
          click: emit('test-about-dialog'),
        },
        {
          label: tr('Copilot snapshot card'),
          click: emit('test-copilot-snapshot-card'),
        },
        {
          label: tr('Token expiration'),
          click: emit('test-token-expiration'),
        },
      ],
    },
    {
      label: tr('Show banner'),
      submenu: [
        {
          label: tr('Update banner'),
          click: emit('test-update-banner'),
        },
        {
          label: tr('Update banner (priority)'),
          click: emit('test-prioritized-update-banner'),
        },
        {
          label: tr('Showcase Update banner'),
          click: emit('test-showcase-update-banner'),
        },
        {
          label: tr(
            '{0} banner',
            __DARWIN__ ? tr('Apple silicon') : tr('Arm64')
          ),
          click: emit('test-arm64-banner'),
        },
        {
          label: tr('Thank you'),
          click: emit('test-thank-you-banner'),
        },
        {
          label: tr('Reorder Successful'),
          click: emit('test-reorder-banner'),
        },
        {
          label: tr('Reorder Undone'),
          click: emit('test-undone-banner'),
        },
        {
          label: tr('Cherry Pick Conflicts'),
          click: emit('test-cherry-pick-conflicts-banner'),
        },
        {
          label: tr('Merge Successful'),
          click: emit('test-merge-successful-banner'),
        },
        {
          label: tr('OS Version No Longer Supported'),
          click: emit('test-os-version-no-longer-supported'),
        },
      ],
    },
    {
      label: tr('Show Error Dialogs'),
      submenu: errorDialogsSubmenu,
    }
  )

  return testMenuItems
}
