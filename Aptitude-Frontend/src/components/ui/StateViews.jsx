import { AlertCircle, Inbox, Info } from 'lucide-react';
import Card from './Card';

export function LoadingState({ label = 'Loading data...' }) {
  return (
    <Card className="flex flex-col items-center justify-center py-12 text-slate-500">
      <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </Card>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold text-rose-700 underline hover:text-rose-900 shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <Card className="flex flex-col items-center justify-center py-12 text-center">
      <div className="p-3 rounded-full bg-slate-100 text-slate-500">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function DemoDataNotice({ message }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs sm:text-sm text-amber-900">
      <Info className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
      <div>
        <span className="font-semibold">Demo Preview Mode: </span>
        <span>{message}</span>
      </div>
    </div>
  );
}
