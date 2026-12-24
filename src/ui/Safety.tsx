import { Component, type ReactNode } from 'react'
import { Bar } from './Bar.tsx'

/** If a page breaks, it says so and offers a way on, instead of going blank. */
export class Safety extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  override render() {
    if (!this.state.broken) return this.props.children
    return (
      <main>
        <Bar />
        <div className="page doc"><h1>This page stopped working</h1><p className="lead">Reload it and try again. Anything you checked today is still saved in this browser.</p><button className="btn" onClick={() => window.location.reload()}>Reload the page</button></div>
      </main>
    )
  }
}
