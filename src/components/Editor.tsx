import { tokenize } from '../engine/tokenizer'

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react'
import {
  EditorContent,
  useEditor,
} from '@tiptap/react'

import {
  type JSONContent,
} from '@tiptap/core'

import StarterKit from '@tiptap/starter-kit'

import {
  occurrenceHighlightKey,
  OccurrenceHighlight,
} from '../editor/occurrenceHighlight'
import { BengaliInput } from '../editor/bengaliInput.js'

export interface EditorHandle { 
  focusOccurrence: (
    occurrenceIndex: number
  ) => void
}

interface EditorProps {
  content: string
  onChange: (content: string) => void
  inputLanguage: 'english' | 'bengali'
  onToggleInputLanguage: () => void
  selectedWord: string | null
  currentOccurrence: number
}

const Editor = forwardRef<
  EditorHandle,
  EditorProps
>(function Editor(
  {
    content,
    onChange,
    inputLanguage,
    onToggleInputLanguage,
    selectedWord,
    currentOccurrence,
  },
  ref
) {
  const inputLanguageRef = useRef(inputLanguage)
  inputLanguageRef.current = inputLanguage

  const onToggleInputLanguageRef =
    useRef(onToggleInputLanguage)
  onToggleInputLanguageRef.current =
    onToggleInputLanguage

  const extensions = useMemo(
    () => [
      StarterKit,
      OccurrenceHighlight,
      BengaliInput.configure({
        isBengaliMode: () =>
          inputLanguageRef.current === 'bengali',
        onToggleLanguage: () =>
          onToggleInputLanguageRef.current(),
      }),
    ],
    [],
  )

  function parseEditorContent(
  content: string
): string | JSONContent {
  if (!content.trim()) {
    return ''
  }

  try {
    const parsed =
      JSON.parse(content)

    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.type === 'doc'
    ) {
      return parsed
    }
  } catch {
    // Existing plain-text document.
  }

  return content
}
  const editor = useEditor({
    extensions,

    content:
      parseEditorContent(content),

    editorProps: {
      attributes: {
        class:
          'h-full min-h-full outline-none px-8 py-8 text-lg leading-8',
      },
    },

    onUpdate({ editor }) {
      onChange(
        JSON.stringify(
          editor.getJSON()
        )
      )
},
  })

  useImperativeHandle(
    ref,
    () => ({
      focusOccurrence(
        occurrenceIndex: number
      ) {
        if (!editor || !selectedWord) {
          return
        }

       const occurrences: {
        from: number
        to: number
      }[] = []

      editor.state.doc.descendants(
        (node, pos) => {
          if (!node.isText) {
            return
          }

          const text = node.text ?? ''
          const tokens = tokenize(text)

          for (const token of tokens) {
            if (token.word === selectedWord) {
              occurrences.push({
                from: pos + token.start,
                to: pos + token.end,
              })
            }
          }
        }
      )

        const occurrence =
          occurrences[occurrenceIndex]

        if (!occurrence) {
          return
        }

        editor
          .chain()
          .focus()
          .setTextSelection({
            from: occurrence.from,
            to: occurrence.to,
          })
          .scrollIntoView()
          .run()
      },
    }),
    [editor, selectedWord]
  )

  useEffect(() => {
    if (!editor) return

    editor.view.dispatch(
      editor.state.tr.setMeta(
        occurrenceHighlightKey,
        {
          word: selectedWord,
          currentOccurrence,
        }
      )
    )
  }, [
    editor,
    selectedWord,
    currentOccurrence,
  ])

  useEffect(() => {
    if (!editor) return

    const parsedContent =
      parseEditorContent(content)

    if (
      typeof parsedContent === 'string'
    ) {
      if (
        editor.getText() !==
        parsedContent
      ) {
        editor.commands.setContent(
          parsedContent
        )
      }

      return
    }

    const currentContent =
      JSON.stringify(
        editor.getJSON()
      )

    const nextContent =
      JSON.stringify(
        parsedContent
      )

    if (
      currentContent !== nextContent
    ) {
      editor.commands.setContent(
        parsedContent
      )
    }
  }, [content, editor])

  if (!editor) {
    return null
  }

  return (
    <div className="h-full overflow-y-auto">
      <EditorContent
        editor={editor}
        className="h-full"
      />
    </div>
  )
})

export default Editor
