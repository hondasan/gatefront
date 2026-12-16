import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '画面の描画中に予期しないエラーが発生しました。',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[GATEFRONT ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-4 text-white">
        <div className="hud-panel max-w-md rounded-xl border-t-2 border-t-rose-500 p-6 text-center">
          <h2 className="text-lg font-black text-rose-300">描画エラーが発生しました</h2>
          <p className="mt-2 text-xs text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-black text-slate-950 hover:brightness-105"
          >
            ページを再読み込み
          </button>
        </div>
      </div>
    );
  }
}
