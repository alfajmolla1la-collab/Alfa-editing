import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class PoolErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error) {
    console.error('8 Ball King runtime error:', error);
  }

  private handleReload = () => {
    // Keep any unstarted escrow safe — loadPoolStats() refunds pending escrow automatically on boot
    window.location.reload();
  };

  private handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  public render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="fixed inset-0 z-[200] bg-[#06120C] text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-full max-w-[380px] rounded-2xl border border-rose-400/45 bg-[#121a28] p-5 shadow-2xl">
          <AlertTriangle className="w-10 h-10 text-amber-300 mx-auto mb-2" />
          <h2 className="font-['Outfit'] text-lg font-black mb-1">
            Match Interrupted Safely
          </h2>
          <p className="text-xs text-white/70 mb-4">
            {this.state.message} Your Permanent Player ID, coins, and match history are safe. Any unstarted match fee is automatically refunded.
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleRecover}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-400 text-[#03140b] text-xs font-black"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Safely
            </button>
          </div>
        </div>
      </div>
    );
  }
}
