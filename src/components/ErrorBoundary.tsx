import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Ralat aplikasi berlaku.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#eef2f6] p-6">
          <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-md">
            <div className="mb-3 flex items-center gap-2.5 text-red-700">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h1 className="text-[15px] font-bold">Ralat Sistem Dikesan</h1>
            </div>
            <p className="mb-4 text-[12.5px] leading-relaxed text-slate-600">
              Aplikasi mengalami ralat luar jangka. Sila muat semula paparan untuk meneruskan kerja anda.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0f2544] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#17345e]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Cuba Semula
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
