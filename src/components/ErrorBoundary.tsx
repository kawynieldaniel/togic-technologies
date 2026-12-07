import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading data.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendly = parsed.error.includes('Missing or insufficient permissions')
            ? 'Access denied by security rules. Please ensure you are signed in with an authorized administrator Google account.'
            : parsed.error;
        }
      } catch {
        friendly = this.state.message;
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 text-slate-900">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Unable to Complete Request
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Return to App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
