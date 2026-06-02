import { fabric } from 'fabric';
import type { EditorTool } from '@pdf-editor/shared';

export interface FabricManagerOptions {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  onObjectAdded?: (obj: fabric.Object) => void;
  onObjectModified?: (obj: fabric.Object) => void;
  onObjectRemoved?: (obj: fabric.Object) => void;
  onSelectionChange?: (obj: fabric.Object | null) => void;
}

export class FabricManager {
  private fc: fabric.Canvas;
  private activeTool: EditorTool = 'select';
  private drawingColor = '#000000';
  private strokeWidth = 2;
  private fontSize = 14;
  private fontFamily = 'Helvetica';
  private isDrawing = false;
  private startPoint: { x: number; y: number } | null = null;
  private currentDrawingObject: fabric.Object | null = null;

  constructor(private options: FabricManagerOptions) {
    this.fc = new fabric.Canvas(options.canvas, {
      width: options.width,
      height: options.height,
      selection: true,
      preserveObjectStacking: true,
      enableRetinaScaling: true,
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    this.fc.on('object:added', (e) => {
      if (e.target) this.options.onObjectAdded?.(e.target);
    });

    this.fc.on('object:modified', (e) => {
      if (e.target) this.options.onObjectModified?.(e.target);
    });

    this.fc.on('object:removed', (e) => {
      if (e.target) this.options.onObjectRemoved?.(e.target);
    });

    this.fc.on('selection:created', (e) => {
      this.options.onSelectionChange?.(e.selected?.[0] || null);
    });

    this.fc.on('selection:updated', (e) => {
      this.options.onSelectionChange?.(e.selected?.[0] || null);
    });

    this.fc.on('selection:cleared', () => {
      this.options.onSelectionChange?.(null);
    });

    this.fc.on('mouse:down', this.handleMouseDown.bind(this));
    this.fc.on('mouse:move', this.handleMouseMove.bind(this));
    this.fc.on('mouse:up', this.handleMouseUp.bind(this));
  }

  private handleMouseDown(e: fabric.IEvent<MouseEvent>) {
    if (this.activeTool === 'select' || this.activeTool === 'freehand') return;

    const pointer = this.fc.getPointer(e.e);
    this.startPoint = { x: pointer.x, y: pointer.y };
    this.isDrawing = true;

    switch (this.activeTool) {
      case 'text': {
        const text = new fabric.IText('Click to type', {
          left: pointer.x,
          top: pointer.y,
          fontFamily: this.fontFamily,
          fontSize: this.fontSize,
          fill: this.drawingColor,
          editable: true,
          data: { type: 'text' },
        });
        this.fc.add(text);
        this.fc.setActiveObject(text);
        text.enterEditing();
        this.isDrawing = false;
        break;
      }

      case 'rectangle': {
        const rect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          stroke: this.drawingColor,
          strokeWidth: this.strokeWidth,
          fill: 'transparent',
          data: { type: 'rectangle' },
        });
        this.fc.add(rect);
        this.currentDrawingObject = rect;
        break;
      }

      case 'circle': {
        const circle = new fabric.Ellipse({
          left: pointer.x,
          top: pointer.y,
          rx: 0,
          ry: 0,
          stroke: this.drawingColor,
          strokeWidth: this.strokeWidth,
          fill: 'transparent',
          data: { type: 'circle' },
        });
        this.fc.add(circle);
        this.currentDrawingObject = circle;
        break;
      }

      case 'arrow':
      case 'line': {
        const line = new fabric.Line([pointer.x, pointer.y, pointer.x, pointer.y], {
          stroke: this.drawingColor,
          strokeWidth: this.strokeWidth,
          data: { type: this.activeTool },
        });
        this.fc.add(line);
        this.currentDrawingObject = line;
        break;
      }

      case 'highlight': {
        const rect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 20,
          fill: 'rgba(255, 235, 59, 0.4)',
          stroke: 'transparent',
          selectable: true,
          data: { type: 'highlight' },
        });
        this.fc.add(rect);
        this.currentDrawingObject = rect;
        break;
      }

      case 'sticky-note': {
        const group = this.createStickyNote(pointer.x, pointer.y, 'Note...');
        this.fc.add(group);
        this.isDrawing = false;
        break;
      }
    }
  }

  private handleMouseMove(e: fabric.IEvent<MouseEvent>) {
    if (!this.isDrawing || !this.startPoint || !this.currentDrawingObject) return;

    const pointer = this.fc.getPointer(e.e);

    switch (this.activeTool) {
      case 'rectangle':
      case 'highlight': {
        const rect = this.currentDrawingObject as fabric.Rect;
        rect.set({
          width: Math.abs(pointer.x - this.startPoint.x),
          height: this.activeTool === 'highlight' ? 20 : Math.abs(pointer.y - this.startPoint.y),
          left: Math.min(pointer.x, this.startPoint.x),
          top: Math.min(pointer.y, this.startPoint.y),
        });
        break;
      }

      case 'circle': {
        const ellipse = this.currentDrawingObject as fabric.Ellipse;
        const rx = Math.abs(pointer.x - this.startPoint.x) / 2;
        const ry = Math.abs(pointer.y - this.startPoint.y) / 2;
        ellipse.set({
          rx,
          ry,
          left: Math.min(pointer.x, this.startPoint.x),
          top: Math.min(pointer.y, this.startPoint.y),
        });
        break;
      }

      case 'arrow':
      case 'line': {
        const line = this.currentDrawingObject as fabric.Line;
        line.set({ x2: pointer.x, y2: pointer.y });
        break;
      }
    }

    this.fc.renderAll();
  }

  private handleMouseUp() {
    this.isDrawing = false;
    this.startPoint = null;
    if (this.currentDrawingObject) {
      this.fc.setActiveObject(this.currentDrawingObject);
    }
    this.currentDrawingObject = null;
  }

  private createStickyNote(x: number, y: number, text: string): fabric.Group {
    const rect = new fabric.Rect({
      width: 150,
      height: 100,
      fill: '#FEF08A',
      stroke: '#EAB308',
      strokeWidth: 1,
      rx: 4,
      ry: 4,
    });

    const textObj = new fabric.Textbox(text, {
      width: 130,
      left: 10,
      top: 10,
      fontSize: 12,
      fontFamily: 'Helvetica',
      fill: '#1e293b',
      editable: true,
    });

    return new fabric.Group([rect, textObj], {
      left: x,
      top: y,
      data: { type: 'sticky-note' },
    });
  }

  setTool(tool: EditorTool) {
    this.activeTool = tool;

    if (tool === 'freehand') {
      this.fc.isDrawingMode = true;
      this.fc.freeDrawingBrush.color = this.drawingColor;
      this.fc.freeDrawingBrush.width = this.strokeWidth;
    } else {
      this.fc.isDrawingMode = false;
    }

    this.fc.selection = tool === 'select';
    this.fc.getObjects().forEach((o) => (o.selectable = tool === 'select'));
  }

  setColor(color: string) {
    this.drawingColor = color;
    if (this.fc.isDrawingMode) {
      this.fc.freeDrawingBrush.color = color;
    }
    const active = this.fc.getActiveObject();
    if (active) {
      active.set({ stroke: color });
      this.fc.renderAll();
    }
  }

  setStrokeWidth(width: number) {
    this.strokeWidth = width;
    if (this.fc.isDrawingMode) {
      this.fc.freeDrawingBrush.width = width;
    }
  }

  setFontSize(size: number) {
    this.fontSize = size;
    const active = this.fc.getActiveObject();
    if (active && (active.type === 'i-text' || active.type === 'textbox')) {
      (active as fabric.IText).set({ fontSize: size });
      this.fc.renderAll();
    }
  }

  setFontFamily(family: string) {
    this.fontFamily = family;
    const active = this.fc.getActiveObject();
    if (active && (active.type === 'i-text' || active.type === 'textbox')) {
      (active as fabric.IText).set({ fontFamily: family });
      this.fc.renderAll();
    }
  }

  setTextBold(bold: boolean) {
    const active = this.fc.getActiveObject() as fabric.IText;
    if (active?.type === 'i-text' || active?.type === 'textbox') {
      active.set({ fontWeight: bold ? 'bold' : 'normal' });
      this.fc.renderAll();
    }
  }

  setTextItalic(italic: boolean) {
    const active = this.fc.getActiveObject() as fabric.IText;
    if (active?.type === 'i-text' || active?.type === 'textbox') {
      active.set({ fontStyle: italic ? 'italic' : 'normal' });
      this.fc.renderAll();
    }
  }

  deleteSelected() {
    const active = this.fc.getActiveObjects();
    active.forEach((obj) => this.fc.remove(obj));
    this.fc.discardActiveObject();
    this.fc.renderAll();
  }

  async addImage(url: string) {
    return new Promise<void>((resolve) => {
      fabric.Image.fromURL(url, (img) => {
        img.set({
          left: 50,
          top: 50,
          scaleX: 0.5,
          scaleY: 0.5,
          data: { type: 'image' },
        });
        this.fc.add(img);
        this.fc.setActiveObject(img);
        resolve();
      });
    });
  }

  toJSON(): object {
    return this.fc.toJSON(['data']);
  }

  loadFromJSON(json: object) {
    return new Promise<void>((resolve) => {
      this.fc.loadFromJSON(json, () => {
        this.fc.renderAll();
        resolve();
      });
    });
  }

  resize(width: number, height: number) {
    this.fc.setWidth(width);
    this.fc.setHeight(height);
    this.fc.renderAll();
  }

  getCanvas(): fabric.Canvas {
    return this.fc;
  }

  dispose() {
    this.fc.dispose();
  }
}
