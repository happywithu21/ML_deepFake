import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Top-level error boundary to fail gracefully without exposing stack traces or white-screening.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('DECEPTRA runtime boundary caught an error:', error.message);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#F4F4EF] flex items-center justify-center p-6 font-sans text-[#141513]">
          <div className="max-w-md w-full rounded-xl bg-white border-[1.5px] border-[#141513] p-8 text-center shadow-[8px_8px_0px_rgba(20,21,19,0.12)] space-y-4">
            <div className="w-12 h-12 rounded-lg bg-[#FEE2E2] border border-[#DC2626] text-[#DC2626] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-editorial text-2xl font-bold">Session Recovery Needed</h1>
            <p className="text-xs font-mono text-[#5C5F58] leading-relaxed">
              A rendering exception occurred and was safely isolated. Reload to restore your workspace.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-mono font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#D4FA37]" />
              <span>Reload DECEPTRA AI</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
