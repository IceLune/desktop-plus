export type CustomUpdateAction =
  | 'sync'
  | 'automatic'
  | 'manual'
  | 'enable'
  | 'disable'
  | 'download'
  | 'cancel'

export interface ICustomUpdate {
  readonly phase:
    | 'idle'
    | 'checking'
    | 'current'
    | 'available'
    | 'downloading'
    | 'cancelling'
    | 'preparing'
    | 'ready'
    | 'failed'
  readonly version?: string
  readonly size?: number
  readonly notes?: string
  readonly notesZh?: string
  readonly percent?: number
  readonly speed?: number
  readonly error?: string
}
