'use client';

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react';
import { FabricManager } from '@/lib/fabric-manager';
import { useEditorStore } from '@/store/editor-store';
import type { Annotation } from '@pdf-editor/shared';

export interface AnnotationCanvasRef {
  getJSON: () => object;
  loadAnnotations: (annotations: Annotation[]) => void;
  addImage: (url: string) => Promise<void>;
  deleteSelected: () => void;
  fabricManager: FabricManager | null;
}

interface AnnotationCanvasProps {
  width: number;
  height: number;
  pageIndex: number;
  onAnnotationAdded?: (data: object) => void;
  onAnnotationModified?: (data: object) => void;
  onAnnotationRemoved?: (data: object) => void;
}

export const AnnotationCanvas = forwardRef<AnnotationCanvasRef, AnnotationCanvasProps>(
  ({ width, height, pageIndex, onAnnotationAdded, onAnnotationModified, onAnnotationRemoved }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const managerRef = useRef<FabricManager | null>(null);
    const { activeTool, strokeColor, strokeWidth, fillColor, textStyle, setDirty } = useEditorStore();

    useImperativeHandle(ref, () => ({
      getJSON: () => managerRef.current?.toJSON() || {},
      loadAnnotations: (annotations) => {
        if (!managerRef.current) return;
        const fabricObjects = annotations
          .filter((a) => a.fabricData)
          .map((a) => a.fabricData);
        if (fabricObjects.length > 0) {
          managerRef.current.loadFromJSON({ objects: fabricObjects });
        }
      },
      addImage: (url) => managerRef.current?.addImage(url) || Promise.resolve(),
      deleteSelected: () => managerRef.current?.deleteSelected(),
      fabricManager: managerRef.current,
    }));

    // Initialize Fabric canvas
    useEffect(() => {
      if (!canvasRef.current || width === 0 || height === 0) return;

      const manager = new FabricManager({
        canvas: canvasRef.current,
        width,
        height,
        onObjectAdded: (obj) => {
          setDirty(true);
          onAnnotationAdded?.(obj.toObject(['data']));
        },
        onObjectModified: (obj) => {
          setDirty(true);
          onAnnotationModified?.(obj.toObject(['data']));
        },
        onObjectRemoved: (obj) => {
          setDirty(true);
          onAnnotationRemoved?.(obj.toObject(['data']));
        },
      });

      managerRef.current = manager;

      return () => {
        manager.dispose();
        managerRef.current = null;
      };
    }, [width, height]);

    // Sync active tool
    useEffect(() => {
      managerRef.current?.setTool(activeTool);
    }, [activeTool]);

    // Sync color/style
    useEffect(() => {
      managerRef.current?.setColor(strokeColor);
    }, [strokeColor]);

    useEffect(() => {
      managerRef.current?.setStrokeWidth(strokeWidth);
    }, [strokeWidth]);

    useEffect(() => {
      managerRef.current?.setFontSize(textStyle.fontSize);
    }, [textStyle.fontSize]);

    useEffect(() => {
      managerRef.current?.setFontFamily(textStyle.fontFamily);
    }, [textStyle.fontFamily]);

    useEffect(() => {
      managerRef.current?.setTextBold(textStyle.bold);
    }, [textStyle.bold]);

    useEffect(() => {
      managerRef.current?.setTextItalic(textStyle.italic);
    }, [textStyle.italic]);

    // Keyboard shortcuts
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Delete' || e.key === 'Backspace') {
          // Only delete if not editing text
          const active = managerRef.current?.getCanvas().getActiveObject();
          if (active && active.type !== 'i-text' && active.type !== 'textbox') {
            managerRef.current?.deleteSelected();
          }
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className="annotation-canvas-layer absolute top-0 left-0"
        style={{ width, height }}
      />
    );
  }
);

AnnotationCanvas.displayName = 'AnnotationCanvas';
