import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'

describe('App', () => {
  it('renders the editor container', () => {
    render(<App />)
    expect(screen.getByTestId('editor')).toBeInTheDocument()
  })
})
