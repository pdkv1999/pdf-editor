'use client';

import { useState, useRef } from 'react';
import {
  MousePointer2, Type, Highlighter, Underline, Strikethrough,
  MessageSquare, StickyNote, Square, Circle, ArrowRight, Minus,
  Pen, Image, PenTool, Eraser, Bold, Italic, AlignLeft,
  AlignCenter, AlignRight, Minus as MinusIcon, Plus, Undo2,
  Redo2, Download, Share2, Sparkles, ChevronDown, Palette,
  LayoutDashboard, Sun, Moon, ZoomIn, ZoomOut
} from 'lucide-react';
import { useEditorStore } from '@/store/editor-store';
import type { EditorTool } from '@pdf-editor/shared';
import { cn } from '@/lib/utils';
import { HexColorPicker } from 'react-colorful';

const TOOLS: Array<{ id: EditorTool; icon: React.ReactNode; label: string; group?: string }> = [
  { id: 'select', icon: <MousePointer2 size={18} />, label: 'Select (V)', group: 'select' },
  { id: 'text', icon: <Type size={18} />, label: 'Text (T)', group: 'markup' },
  { id: 'highlight', icon: <Highlighter size={18} />, label: 'Highlight (H)', group: 'markup' },
  { id: 'underline', icon: <Underline size={18} />, label: 'Underline (U)', group: 'markup' },
  { id: 'strikethrough', icon: <Strikethrough size={18} />, label: 'Strikethrough', group: 'markup' },
  { id: 'comment', icon: <MessageSquare size={18} />, label: 'Comment (C)', group: 'comment' },
  { id: 'sticky-note', icon: <StickyNote size={18} />, label: 'Sticky Note', group: 'comment' },
  { id: 'rectangle', icon: <Square size={18} />, label: 'Rectangle (R)', group: 'shape' },
  { id: 'circle', icon: <Circle size={18} />, label: 'Ellipse (E)', group: 'shape' },
  { id: 'arrow', icon: <ArrowRight size={18} />, label: 'Arrow (A)', group: 'shape' },
  { id: 'line', icon: <Minus size={18} />, label: 'Line (L)', group: 'shape' },
  { id: 'freehand', icon: <Pen size={18} />, label: 'Draw (D)', group: 'draw' },
  { id: 'eraser', icon: <Eraser size={18} />, label: 'Eraser', group: 'draw' },
  { id: 'image', icon: <Image size={18} />, label: 'Image (I)', group: 'insert' },
  { id: 'signature', icon: <PenTool size={18} />, label: 'Signature', group: 'insert' },
];

const FONT_FAMILIES = ['Helvetica', 'Times New Roman', 'Courier', 'Georgia', 'Arial', 'Verdana'];
const FONT_SIZES = [8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72];

interface ToolbarProps {
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onExport: () => void;
  onShare: () => void;
  onImageInsert: (file: File) => void;
}

export function Toolbar({ onUndo, onRedo, onSave, onExport, onShare, onImageInsert }: ToolbarProps) {
  const {
    activeTool, setActiveTool,
    zoom, zoomIn, zoomOut, setZoom,
    textStyle, setTextStyle,
    strokeColor, setStrokeColor,
    canUndo, canRedo,
    isDirty, documentName,
    toggleAIPanel, showAIPanel,
    toggleDarkMode, darkMode,
  } = useEditorStore();

  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFontMenu, setShowFontMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const groups = ['select', 'markup', 'comment', 'shape', 'draw', 'insert'];
  const toolsByGroup = groups.map((g) => TOOLS.filter((t) => t.group === g));

  return (
    <div className="flex items-center gap-1 px-3 h-14 bg-white dark:bg-slate-900 border-b shadow-sm select-none flex-shrink-0 overflow-x-auto">
      {/* Document name */}
      <div className="flex items-center gap-2 mr-2 min-w-0">
        <div className="w-6 h-6 bg-brand-600 rounded flex items-center justify-center flex-shrink-0">
          <span className="text-white text-xs font-bold">P</span>
        </div>
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate max-w-32">
          {documentName || 'Untitled'}
        </span>
        {isDirty && <span className="w-2 h-2 bg-amber-400 rounded-full flex-shrink-0" title="Unsaved changes" />}
      </div>

      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Undo/Redo */}
      <button onClick={onUndo} disabled={!canUndo} className="tool-btn" title="Undo (Ctrl+Z)">
        <Undo2 size={18} />
      </button>
      <button onClick={onRedo} disabled={!canRedo} className="tool-btn" title="Redo (Ctrl+Y)">
        <Redo2 size={18} />
      </button>

      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Tools by group */}
      {toolsByGroup.map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5">
          {group.map((tool) => (
            <button
              key={tool.id}
              onClick={() => {
                if (tool.id === 'image') {
                  fileInputRef.current?.click();
                } else {
                  setActiveTool(tool.id);
                }
              }}
              className={cn('tool-btn', activeTool === tool.id && 'tool-btn-active')}
              title={tool.label}
            >
              {tool.icon}
            </button>
          ))}
          {gi < toolsByGroup.length - 1 && (
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />
          )}
        </div>
      ))}

      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Text formatting */}
      <div className="flex items-center gap-1">
        {/* Font family */}
        <div className="relative">
          <button
            onClick={() => setShowFontMenu(!showFontMenu)}
            className="tool-btn flex items-center gap-1 px-2 text-xs min-w-24"
          >
            <span className="truncate">{textStyle.fontFamily}</span>
            <ChevronDown size={12} />
          </button>
          {showFontMenu && (
            <div className="absolute top-full left-0 mt-1 bg-white dark:bg-slate-800 border rounded-lg shadow-lg z-50 py-1 min-w-40">
              {FONT_FAMILIES.map((f) => (
                <button
                  key={f}
                  onClick={() => { setTextStyle({ fontFamily: f }); setShowFontMenu(false); }}
                  className="w-full px-3 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700"
                  style={{ fontFamily: f }}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Font size */}
        <select
          value={textStyle.fontSize}
          onChange={(e) => setTextStyle({ fontSize: Number(e.target.value) })}
          className="text-xs border rounded px-1 py-1 bg-white dark:bg-slate-800 dark:border-slate-600 w-14"
        >
          {FONT_SIZES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        {/* Bold/Italic */}
        <button
          onClick={() => setTextStyle({ bold: !textStyle.bold })}
          className={cn('tool-btn', textStyle.bold && 'tool-btn-active')}
          title="Bold (Ctrl+B)"
        >
          <Bold size={15} />
        </button>
        <button
          onClick={() => setTextStyle({ italic: !textStyle.italic })}
          className={cn('tool-btn', textStyle.italic && 'tool-btn-active')}
          title="Italic (Ctrl+I)"
        >
          <Italic size={15} />
        </button>
      </div>

      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Color picker */}
      <div className="relative">
        <button
          onClick={() => setShowColorPicker(!showColorPicker)}
          className="tool-btn flex items-center gap-1"
          title="Color"
        >
          <Palette size={18} />
          <span
            className="w-3 h-3 rounded-sm border border-slate-300"
            style={{ background: strokeColor }}
          />
        </button>
        {showColorPicker && (
          <div className="absolute top-full left-0 mt-1 z-50 shadow-xl rounded-lg overflow-hidden bg-white dark:bg-slate-800 p-2">
            <HexColorPicker color={strokeColor} onChange={setStrokeColor} />
            <div className="mt-2 flex gap-1 flex-wrap">
              {['#000000','#EF4444','#F59E0B','#10B981','#3B82F6','#8B5CF6','#EC4899','#ffffff'].map((c) => (
                <button
                  key={c}
                  onClick={() => { setStrokeColor(c); setShowColorPicker(false); }}
                  className="w-6 h-6 rounded border border-slate-200"
                  style={{ background: c }}
                />
              ))}
            </div>
            <button
              onClick={() => setShowColorPicker(false)}
              className="mt-2 w-full text-xs text-slate-500 hover:text-slate-700"
            >
              Close
            </button>
          </div>
        )}
      </div>

      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1" />

      {/* Zoom */}
      <div className="flex items-center gap-1">
        <button onClick={zoomOut} className="tool-btn" title="Zoom out">
          <ZoomOut size={16} />
        </button>
        <select
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="text-xs border rounded px-1 py-1 bg-white dark:bg-slate-800 dark:border-slate-600 w-16"
        >
          {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0].map((z) => (
            <option key={z} value={z}>{Math.round(z * 100)}%</option>
          ))}
        </select>
        <button onClick={zoomIn} className="tool-btn" title="Zoom in">
          <ZoomIn size={16} />
        </button>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Right side actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={toggleAIPanel}
          className={cn('tool-btn flex items-center gap-1.5 px-2.5 text-xs font-medium', showAIPanel && 'tool-btn-active')}
          title="AI Assistant"
        >
          <Sparkles size={15} />
          <span>AI</span>
        </button>

        <button onClick={toggleDarkMode} className="tool-btn" title="Toggle theme">
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button onClick={onShare} className="tool-btn" title="Share">
          <Share2 size={18} />
        </button>

        <button onClick={onExport} className="tool-btn flex items-center gap-1.5 px-2.5 text-xs" title="Export">
          <Download size={15} />
          <span>Export</span>
        </button>

        <button
          onClick={onSave}
          disabled={!isDirty}
          className="btn-primary text-xs px-3 py-1.5 disabled:opacity-40"
        >
          Save
        </button>
      </div>

      {/* Hidden file input for image insertion */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onImageInsert(file);
            setActiveTool('select');
          }
          e.target.value = '';
        }}
      />
    </div>
  );
}
