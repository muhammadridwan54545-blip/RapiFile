import React from 'react';
import { useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Dashboard } from './pages/Dashboard';
import { Files } from './pages/Files';
import { Locations } from './pages/Locations';
import { Scan } from './pages/Scan';
import { SmartSort } from './pages/SmartSort';
import { Duplicates } from './pages/Duplicates';
import { Analyzer } from './pages/Analyzer';
import { SmartRename } from './pages/SmartRename';
import { History } from './pages/History';
import { Settings } from './pages/Settings';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const PageContent: React.FC = () => {
  const { activePage } = useApp();

  switch (activePage) {
    case 'dashboard':
      return <Dashboard />;
    case 'files':
      return <Files />;
    case 'locations':
      return <Locations />;
    case 'scan':
      return <Scan />;
    case 'sort':
      return <SmartSort />;
    case 'duplicates':
      return <Duplicates />;
    case 'analyzer':
      return <Analyzer />;
    case 'rename':
      return <SmartRename />;
    case 'history':
      return <History />;
    case 'settings':
      return <Settings />;
    default:
      return <Dashboard />;
  }
};

export const App: React.FC = () => {
  const { toasts, removeToast } = useApp();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-100">
      {/* Left Navigation Sidebar */}
      <Sidebar />

      {/* Main App Container */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header Bar */}
        <Navbar />

        {/* Dynamic Page Scroll Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-6xl mx-auto">
            <PageContent />
          </div>
        </main>
      </div>

      {/* Global Toast Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-3.5 rounded-xl shadow-xl border flex items-start gap-3 text-xs transition-all animate-slide-up ${
              toast.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : toast.type === 'error'
                ? 'bg-red-50 dark:bg-red-950/90 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                : 'bg-slate-900/90 dark:bg-slate-800/90 text-white border-slate-700'
            }`}
          >
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />}

            <div className="flex-1 font-medium leading-relaxed">{toast.message}</div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default App;
