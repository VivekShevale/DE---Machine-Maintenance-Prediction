import React from 'react';
import { AlertTriangle, Inbox, Wifi, WifiOff } from 'lucide-react';

/** Reusable loading / empty / error / status building blocks used across pages. */

export const LoadingSkeleton = ({ rows = 3, className = '' }) => (
  <div className={`space-y-3 ${className}`} aria-busy="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-16 rounded-xl bg-gray-100 animate-pulse" />
    ))}
  </div>
);

export const CardSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="h-28 rounded-xl bg-gray-100 animate-pulse" />
    ))}
  </div>
);

export const EmptyState = ({ icon: Icon = Inbox, title, message, action }) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
      <Icon size={26} className="text-gray-400" />
    </div>
    <p className="font-medium text-gray-700">{title}</p>
    {message && <p className="text-sm text-gray-500 mt-1 max-w-md">{message}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner = ({ title = "Can't reach the backend API", message }) => (
  <div className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-800 rounded-lg p-4">
    <AlertTriangle size={20} className="mt-0.5 shrink-0" />
    <div>
      <p className="font-medium">{title}</p>
      {message && <p className="text-sm">{message}</p>}
    </div>
  </div>
);

export const ConnectionBadge = ({ connected }) => (
  <div
    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
      connected ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'
    }`}
  >
    {connected ? <Wifi size={16} /> : <WifiOff size={16} />}
    <span>{connected ? 'API Connected' : 'API Unreachable'}</span>
  </div>
);

const SEVERITY_STYLES = {
  critical: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-blue-100 text-blue-700',
  info: 'bg-green-100 text-green-700',
  healthy: 'bg-green-100 text-green-700',
  warning: 'bg-amber-100 text-amber-700',
  unknown: 'bg-gray-100 text-gray-600',
};

export const SeverityBadge = ({ severity, children }) => (
  <span
    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium capitalize ${
      SEVERITY_STYLES[severity] || SEVERITY_STYLES.unknown
    }`}
  >
    {children || severity}
  </span>
);
