'use client';

import { useEditorStore } from '@/store/editor-store';
import { getInitials } from '@/lib/utils';

export function CollaboratorAvatars() {
  const { collaborators, isConnected } = useEditorStore();

  if (collaborators.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5">
      <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-slate-400'}`} title={isConnected ? 'Connected' : 'Disconnected'} />
      <div className="flex -space-x-2">
        {collaborators.slice(0, 4).map((c) => (
          <div
            key={c.userId}
            className="w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-xs font-bold text-white shadow"
            style={{ background: c.color }}
            title={`${c.userName} — Page ${c.currentPage + 1}`}
          >
            {c.userAvatar ? (
              <img src={c.userAvatar} alt={c.userName} className="w-full h-full rounded-full object-cover" />
            ) : (
              getInitials(c.userName)
            )}
          </div>
        ))}
        {collaborators.length > 4 && (
          <div className="w-7 h-7 rounded-full border-2 border-white dark:border-slate-900 bg-slate-400 flex items-center justify-center text-xs font-bold text-white">
            +{collaborators.length - 4}
          </div>
        )}
      </div>
    </div>
  );
}
