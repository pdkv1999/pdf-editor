'use client';

import { useState } from 'react';
import {
  Sparkles, Wand2, SpellCheck, FileText, Languages,
  Briefcase, MessageCircle, ChevronDown, ChevronUp,
  Maximize2, Minimize2, X, Copy, Check, RefreshCw
} from 'lucide-react';
import { api } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';

interface AIPanelProps {
  selectedText?: string;
  onApply?: (text: string) => void;
  onClose?: () => void;
}

type AIAction = 'rewrite' | 'grammar' | 'summarize' | 'translate' | 'tone-professional' | 'tone-casual' | 'expand' | 'shorten';

interface AIOption {
  action: AIAction;
  icon: React.ReactNode;
  label: string;
  description: string;
  color: string;
}

const AI_OPTIONS: AIOption[] = [
  { action: 'rewrite', icon: <Wand2 size={15} />, label: 'Rewrite', description: 'Improve clarity & style', color: 'text-purple-500' },
  { action: 'grammar', icon: <SpellCheck size={15} />, label: 'Fix Grammar', description: 'Correct errors', color: 'text-green-500' },
  { action: 'summarize', icon: <FileText size={15} />, label: 'Summarize', description: 'Create a brief summary', color: 'text-blue-500' },
  { action: 'translate', icon: <Languages size={15} />, label: 'Translate', description: 'Convert to another language', color: 'text-cyan-500' },
  { action: 'tone-professional', icon: <Briefcase size={15} />, label: 'Professional', description: 'Formal business tone', color: 'text-indigo-500' },
  { action: 'tone-casual', icon: <MessageCircle size={15} />, label: 'Casual', description: 'Friendly conversational tone', color: 'text-orange-500' },
  { action: 'expand', icon: <Maximize2 size={15} />, label: 'Expand', description: 'Add more detail', color: 'text-emerald-500' },
  { action: 'shorten', icon: <Minimize2 size={15} />, label: 'Shorten', description: 'Make it more concise', color: 'text-rose-500' },
];

const LANGUAGES = ['Spanish', 'French', 'German', 'Japanese', 'Chinese', 'Arabic', 'Portuguese', 'Italian', 'Korean', 'Russian'];

export function AIPanel({ selectedText, onApply, onClose }: AIPanelProps) {
  const [inputText, setInputText] = useState(selectedText || '');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<AIAction | null>(null);
  const [language, setLanguage] = useState('Spanish');
  const [copied, setCopied] = useState(false);

  const handleAction = async (action: AIAction) => {
    const text = inputText.trim();
    if (!text) {
      toast.error('Enter or select text first');
      return;
    }

    setLoading(true);
    setActiveAction(action);
    setResult('');

    try {
      const res = await api.ai.process({
        text,
        action,
        ...(action === 'translate' && { language }),
      });
      setResult(res.data.data.result);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'AI processing failed';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    onApply?.(result);
    toast.success('Text applied');
  };

  return (
    <div className="w-72 flex flex-col h-full bg-white dark:bg-slate-900 border-l overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-brand-500" />
          <span className="text-sm font-semibold">AI Assistant</span>
        </div>
        {onClose && (
          <button onClick={onClose} className="tool-btn p-1">
            <X size={15} />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Input */}
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">
            Input text
          </label>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Select text in the PDF or type here..."
            rows={4}
            className="input resize-none text-xs"
          />
        </div>

        {/* Language selector (shown near translate) */}
        <div>
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">
            Translate to
          </label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="input text-xs"
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        {/* AI actions grid */}
        <div className="grid grid-cols-2 gap-1.5">
          {AI_OPTIONS.map((opt) => (
            <button
              key={opt.action}
              onClick={() => handleAction(opt.action)}
              disabled={loading}
              className={cn(
                'flex flex-col gap-0.5 px-2 py-2 rounded-lg border text-left transition-all duration-100',
                'hover:border-brand-300 hover:bg-brand-50 dark:hover:border-brand-700 dark:hover:bg-brand-900/20',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                activeAction === opt.action && loading
                  ? 'border-brand-400 bg-brand-50 dark:bg-brand-900/20'
                  : 'border-slate-200 dark:border-slate-700'
              )}
            >
              <div className={cn('flex items-center gap-1', opt.color)}>
                {activeAction === opt.action && loading ? (
                  <RefreshCw size={15} className="animate-spin" />
                ) : (
                  opt.icon
                )}
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{opt.label}</span>
              </div>
              <span className="text-xs text-slate-400">{opt.description}</span>
            </button>
          ))}
        </div>

        {/* Result */}
        {result && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Result</label>
              <div className="flex gap-1">
                <button onClick={handleCopy} className="text-xs text-slate-500 hover:text-brand-500 flex items-center gap-1">
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap border max-h-40 overflow-y-auto">
              {result}
            </div>
            {onApply && (
              <button onClick={handleApply} className="btn-primary w-full mt-2 text-xs py-1.5">
                Apply to PDF
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
