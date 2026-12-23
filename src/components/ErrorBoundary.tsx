import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, ErrorBoundaryState> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error?.message || 'Unexpected error occurred.'};
  }

  componentDidCatch(error: Error) {
    console.error('ione flow boundary caught error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f3f5f8] p-6 text-[#0b1f3a] dark:bg-[#081221] dark:text-[#f1f5f9]">
          <div className="w-full max-w-md rounded-2xl border border-[#dce3ec] bg-white p-6 dark:border-[#223859] dark:bg-[#0f1d32]">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#334e68] dark:text-[#cbd5e1]">
              ione flow encountered a display issue. Your offline workspace data remains preserved.
            </p>
            <p className="mt-3 rounded-lg bg-[#ebf0f5] p-3 font-mono text-xs break-all text-[#334e68] dark:bg-[#162844] dark:text-[#cbd5e1]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({hasError: false, message: ''})}
              className="mt-4 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
