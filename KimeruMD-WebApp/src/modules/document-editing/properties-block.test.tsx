import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PropertiesBlock } from './properties-block'

// KIMP-027 DR-FM-01.2 and FR-FM-002.
describe('PropertiesBlock', () => {
  it('shows the YAML as monospace text that can be edited', () => {
    const onChange = vi.fn()
    render(<PropertiesBlock yaml={'a: 1'} onChange={onChange} />)
    const textarea = screen.getByLabelText('Frontmatter YAML')
    expect(textarea).toHaveValue('a: 1')
    expect(textarea).toHaveClass('font-mono')
    fireEvent.change(textarea, { target: { value: 'a: 2' } })
    expect(onChange).toHaveBeenCalledWith('a: 2')
  })

  it('collapses and expands', () => {
    render(<PropertiesBlock yaml={'a: 1'} onChange={() => {}} />)
    const toggle = screen.getByRole('button', { name: 'Properties' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByLabelText('Frontmatter YAML')).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByLabelText('Frontmatter YAML')).toBeInTheDocument()
  })

  it('warns about invalid YAML', () => {
    const { rerender } = render(<PropertiesBlock yaml={'a: 1'} onChange={() => {}} />)
    expect(screen.queryByRole('alert')).toBeNull()
    rerender(<PropertiesBlock yaml={'a: [1, 2'} onChange={() => {}} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid YAML')
  })

  it('is read-only when the document is', () => {
    render(<PropertiesBlock yaml={'a: 1'} readOnly onChange={() => {}} />)
    expect(screen.getByLabelText('Frontmatter YAML')).toHaveAttribute('readonly')
  })
})
