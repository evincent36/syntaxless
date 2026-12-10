import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Without Vitest globals, React Testing Library doesn't unmount after each test by itself.
afterEach(() => cleanup())

// jsdom has no IntersectionObserver. Crepe's code blocks wait for one before mounting CodeMirror;
// a stub that never fires leaves them unmounted, which the document and its Markdown don't need.
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  },
)
