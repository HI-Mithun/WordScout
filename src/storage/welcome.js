export const WELCOME_DISMISSED_KEY = 'wordscout-welcome-dismissed'

export function hasDismissedWelcome(storage) {
  try {
    const target = storage ?? window.localStorage
    return target.getItem(WELCOME_DISMISSED_KEY) === 'true'
  } catch {
    return false
  }
}

export function rememberWelcomeDismissal(storage) {
  try {
    const target = storage ?? window.localStorage
    target.setItem(WELCOME_DISMISSED_KEY, 'true')
  } catch {
    // The dialog still closes when browser storage is unavailable.
  }
}
