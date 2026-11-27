import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Galiboo render error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-[100dvh] w-screen flex-col items-center justify-center gap-4 bg-black px-6 text-center text-slate-200">
          <p className="text-sm font-semibold text-sky-400">Galiboo ran into a display error</p>
          <p className="max-w-md break-words text-xs text-slate-400">
            {this.state.error.message || 'Unexpected runtime error'}
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                if ('caches' in window) {
                  const keys = await caches.keys();
                  await Promise.all(keys.map((k) => caches.delete(k)));
                }
              } catch {
                // Ignore cache clear error
              }
              window.location.reload();
            }}
            className="rounded-full border border-sky-400/40 bg-zinc-950 px-5 py-2 text-xs font-medium text-sky-300 hover:border-sky-400"
          >
            Reload Galiboo
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

// Subpath-safe Service Worker registration (works on both root '/' and GitHub Pages '/<repo>/')
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .catch(() => {
        // Gracefully ignore registration failures in restricted contexts
      });
  });
}
