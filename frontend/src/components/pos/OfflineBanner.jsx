import React from "react";
import { Wifi, WifiOff, RefreshCw, CloudUpload } from "lucide-react";

export default function OfflineBanner({ isOnline, pendingCount, syncing, onSync }) {
  if (isOnline && pendingCount === 0 && !syncing) return null;

  return (
    <div className={`flex items-center justify-between gap-2 px-4 py-2 text-sm font-medium ${
      isOnline
        ? "bg-blue-50 text-blue-700 border-b border-blue-100"
        : "bg-amber-50 text-amber-800 border-b border-amber-100"
    }`}>
      <div className="flex items-center gap-2">
        {isOnline ? (
          syncing ? (
            <>
              <CloudUpload className="w-4 h-4 animate-pulse" />
              Syncing {pendingCount} offline sale(s)...
            </>
          ) : (
            <>
              <Wifi className="w-4 h-4" />
              {pendingCount} offline sale(s) pending sync
            </>
          )
        ) : (
          <>
            <WifiOff className="w-4 h-4" />
            Offline mode — sales are saved locally and will sync when connection restores
          </>
        )}
      </div>
      {isOnline && pendingCount > 0 && !syncing && (
        <button onClick={onSync} className="flex items-center gap-1 text-xs font-semibold underline">
          <RefreshCw className="w-3 h-3" /> Sync now
        </button>
      )}
    </div>
  );
}