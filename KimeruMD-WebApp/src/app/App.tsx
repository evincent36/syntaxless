import { Editor } from '@/modules/document-editing'

// App shell. The menu bar, toolbar, explorer, outline and status bar are added by their features.
export function App() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <Editor />
    </main>
  )
}
