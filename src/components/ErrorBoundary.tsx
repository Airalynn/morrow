import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      let friendlyMessage =
        'Something went wrong while syncing your Morrow space.';
      try {
        const parsed = JSON.parse(this.state.error.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          friendlyMessage = `Cloud sync error (${parsed.operationType || 'sync'}): ${parsed.error}`;
        }
      } catch {
        friendlyMessage = this.state.error.message || friendlyMessage;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6d9df] p-6 text-[#4a3a36]">
          <div className="w-full max-w-md rounded-[26px] border border-[#e6dcc0] bg-[#fffcf4] p-7 shadow-xl text-center space-y-4">
            <h1 className="font-script text-[2.2rem] text-[#b8415f] leading-none">
              Morrow
            </h1>
            <p className="text-sm font-semibold text-[#5b4742] break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2 rounded-full bg-[#7e9a68] hover:bg-[#6d8858] text-white text-xs font-extrabold cursor-pointer"
            >
              Reload Morrow
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
