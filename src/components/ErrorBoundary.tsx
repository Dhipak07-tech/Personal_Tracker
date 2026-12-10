import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Something unexpected went wrong.',
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Daymark UI error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="gate-screen">
          <div className="gate-card">
            <div className="brand gate-brand">
              <span className="brand-mark">d</span>
              <span>
                daymark<span className="brand-period">.</span>
              </span>
            </div>
            <p className="eyebrow">APPLICATION RECOVERY</p>
            <h1>Something tripped up.</h1>
            <p className="gate-copy">{this.state.message}</p>
            <button
              type="button"
              className="primary-button"
              onClick={() => window.location.reload()}
            >
              Reload Daymark
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
