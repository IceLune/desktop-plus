import type { NsisUpdater, CancellationToken } from 'electron-updater'
import { customUpdateFailure } from '../lib/custom-update-error'
import { CustomUpdateAction, ICustomUpdate } from '../models/custom-update'

// One operation per process. The renderer never supplies a feed or download URL.
export class CustomUpdate {
  private state: ICustomUpdate = { phase: 'idle' }
  private token?: CancellationToken
  private automatic = false
  private paused = false

  public constructor(
    private readonly updater: Pick<
      NsisUpdater,
      | 'autoDownload'
      | 'autoInstallOnAppQuit'
      | 'checkForUpdates'
      | 'downloadUpdate'
      | 'quitAndInstall'
    >,
    private readonly makeToken: () => CancellationToken,
    private readonly publish: (state: ICustomUpdate) => void
  ) {
    updater.autoDownload = false
    updater.autoInstallOnAppQuit = false
  }

  private set(state: ICustomUpdate) {
    this.state = state
    this.publish(state)
  }

  public progress(percent: number, speed: number) {
    if (this.state.phase === 'downloading') {
      this.set({
        ...this.state,
        percent: Math.max(0, Math.min(100, percent)),
        speed,
      })
    }
  }

  // Checks and transfers reject their promises. Installation errors only emit an event.
  public onError(error: Error) {
    if (this.state.phase === 'ready') {
      this.updater.autoInstallOnAppQuit = false
      this.set({ phase: 'failed', error: customUpdateFailure(error) })
    }
  }

  public install() {
    if (this.state.phase === 'ready') {
      this.updater.quitAndInstall(true, true)
    }
  }

  public async run(action: CustomUpdateAction) {
    const { phase } = this.state
    switch (action) {
      case 'sync':
        this.publish(this.state)
        return
      case 'enable':
        this.paused = false
        return
      case 'disable':
        this.automatic = false
        this.updater.autoInstallOnAppQuit = false
        return
      case 'cancel':
        if (phase === 'downloading') {
          this.paused = true
          this.updater.autoInstallOnAppQuit = false
          this.set({ ...this.state, phase: 'cancelling' })
          this.token?.cancel()
        }
        return
      case 'download':
        if (phase === 'available') {
          await this.download()
        }
        return
      case 'automatic':
      case 'manual':
        if (
          phase === 'checking' ||
          phase === 'downloading' ||
          phase === 'cancelling' ||
          phase === 'ready' ||
          (action === 'automatic' && this.paused)
        ) {
          return
        }
        this.automatic = action === 'automatic'
        this.set({ phase: 'checking' })
        try {
          const result = await this.updater.checkForUpdates()
          if (!result) {
            this.set({ phase: 'failed', error: 'failed' })
            return
          }
          if (!result.isUpdateAvailable) {
            this.set({ phase: 'current' })
            return
          }
          const info = result.updateInfo
          const zh = 'releaseNotesZh' in info ? info.releaseNotesZh : undefined
          this.set({
            phase: 'available',
            version: info.version,
            size: info.files[0]?.size,
            notes:
              typeof info.releaseNotes === 'string'
                ? info.releaseNotes
                : undefined,
            notesZh: typeof zh === 'string' ? zh : undefined,
          })
          if (this.automatic) {
            await this.download()
          }
        } catch (error) {
          this.set({ phase: 'failed', error: customUpdateFailure(error) })
        }
    }
  }

  private async download() {
    const available = { ...this.state, error: undefined }
    const token = this.makeToken()
    this.token = token
    this.updater.autoInstallOnAppQuit = this.automatic
    this.set({ ...available, phase: 'downloading' })
    try {
      await this.updater.downloadUpdate(token)
      this.set(token.cancelled ? available : { ...available, phase: 'ready' })
    } catch (error) {
      this.updater.autoInstallOnAppQuit = false
      this.set(
        token.cancelled
          ? available
          : { ...available, error: customUpdateFailure(error) }
      )
    } finally {
      this.token = undefined
    }
  }
}
