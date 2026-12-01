import { useEffect, useRef, useState } from 'react'

import {
  hasDismissedWelcome,
  rememberWelcomeDismissal,
} from '../storage/welcome.js'

function WelcomeDialog() {
  const [visible, setVisible] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!hasDismissedWelcome()) {
      setVisible(true)
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current

    if (visible && dialog && !dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog?.open) {
        dialog.close()
      }
    }
  }, [visible])

  const dismiss = () => {
    rememberWelcomeDismissal()
    dialogRef.current?.close()
    setVisible(false)
  }

  if (!visible) {
    return null
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="welcome-title"
      aria-describedby="welcome-description"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      className="m-auto max-h-[90vh] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-black/40 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="welcome-title" className="text-xl font-semibold tracking-tight">
              Welcome to WordScout
            </h2>
            <p id="welcome-description" className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              Your personal writing workspace. Write, organize, and improve your documents with tools designed to make writing easier.
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close welcome guide"
            className="-mr-2 -mt-2 rounded-md p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <ul className="mt-6 space-y-4 text-sm leading-5">
          <li>
            <h3 className="font-medium">Write and organize</h3>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              Create documents, switch between them, and export as plain text or Markdown.
            </p>
          </li>
          <li>
            <h3 className="font-medium">Review your writing</h3>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              See your word count, find repeated words, and move between their highlighted occurrences.
            </p>
          </li>
          <li>
            <h3 className="font-medium">Type in Bengali</h3>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              Switch between English and Bengali phonetic typing using the toolbar button or Ctrl + Space.
            </p>
          </li>
          <li>
            <h3 className="font-medium">Saved in your browser</h3>
            <p className="mt-1 text-zinc-600 dark:text-zinc-400">
              Your documents are saved locally in this browser.
            </p>
          </li>
        </ul>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={dismiss}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Start writing
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default WelcomeDialog
