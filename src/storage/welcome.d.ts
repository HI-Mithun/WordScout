export const WELCOME_DISMISSED_KEY: 'wordscout-welcome-dismissed'

export function hasDismissedWelcome(storage?: Pick<Storage, 'getItem'>): boolean

export function rememberWelcomeDismissal(
  storage?: Pick<Storage, 'setItem'>,
): void
