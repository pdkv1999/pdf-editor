'use client';

import { useState } from 'react';
import { X, Link2, UserPlus, Check, Copy } from 'lucide-react';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

interface ShareModalProps {
  documentId: string;
  documentName: string;
  collaborators: Array<{ user: { id: string; name: string; email: string }; role: string }>;
  onClose: () => void;
  onCollaboratorAdded: () => void;
}

type Role = 'viewer' | 'commenter' | 'editor';

export function ShareModal({ documentId, documentName, collaborators, onClose, onCollaboratorAdded }: ShareModalProps) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('editor');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/editor/${documentId}`
    : '';

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInvite = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await api.documents.addCollaborator(documentId, { email: email.trim(), role });
      toast.success(`Invited ${email}`);
      setEmail('');
      onCollaboratorAdded();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to invite';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const roleColors: Record<Role, string> = {
    viewer: 'bg-slate-100 text-slate-600',
    commenter: 'bg-blue-100 text-blue-700',
    editor: 'bg-green-100 text-green-700',
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-lg animate-scale-in">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-base font-semibold">Share — {documentName}</h2>
          <button onClick={onClose} className="tool-btn p-1.5"><X size={16} /></button>
        </div>

        <div className="p-5 space-y-4">
          {/* Link */}
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Document link</label>
            <div className="flex gap-2">
              <input value={shareUrl} readOnly className="input text-xs flex-1" />
              <button onClick={handleCopyLink} className="btn-secondary text-xs px-3 flex items-center gap-1.5">
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Invite */}
          <div>
            <label className="text-xs font-medium text-slate-500 mb-1 block">Invite collaborator</label>
            <div className="flex gap-2">
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
                placeholder="Email address"
                type="email"
                className="input text-sm flex-1"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className="input text-sm w-28"
              >
                <option value="viewer">Viewer</option>
                <option value="commenter">Commenter</option>
                <option value="editor">Editor</option>
              </select>
              <button
                onClick={handleInvite}
                disabled={loading || !email.trim()}
                className="btn-primary text-xs px-3"
              >
                <UserPlus size={14} />
                Invite
              </button>
            </div>
          </div>

          {/* Current collaborators */}
          {collaborators.length > 0 && (
            <div>
              <label className="text-xs font-medium text-slate-500 mb-2 block">
                People with access ({collaborators.length})
              </label>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {collaborators.map((c) => (
                  <div key={c.user.id} className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-brand-500 rounded-full flex items-center justify-center text-xs font-bold text-white">
                        {c.user.name[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{c.user.name}</p>
                        <p className="text-xs text-slate-400">{c.user.email}</p>
                      </div>
                    </div>
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', roleColors[c.role as Role] || roleColors.viewer)}>
                      {c.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
