import { Component } from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { BRAND } from '../config/brand';
import { reportError } from '../lib/monitoring';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    reportError(error, {
      source: 'ErrorBoundary',
      componentStackLength: errorInfo?.componentStack?.length || 0,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B0912] p-6">
          <div className="max-w-md w-full bg-[#120F1C] border border-[rgba(168,85,247,0.3)] rounded-3xl p-7 text-center space-y-4 shadow-[0_24px_60px_rgba(5,3,10,0.9)]">
            <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[rgba(192,132,252,0.45)] text-[#C084FC] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#F5F0FF]">Something went wrong</h1>
            <p className="text-sm text-[#F5F0FF]/72 leading-relaxed">
              {BRAND.name} encountered an unexpected screen error. Refreshing the page usually
              clears this right away.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold inline-flex items-center gap-2 transition-all hover:brightness-110 cursor-pointer"
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                <span>Reload app</span>
              </button>
              <a
                href="/"
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#1A1527] text-sm font-semibold text-[#F5F0FF] inline-flex items-center gap-2 hover:bg-[#231C33]"
              >
                <Home className="w-4 h-4" aria-hidden="true" />
                <span>Go Home</span>
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
