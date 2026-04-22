import { useRef, useState, useEffect } from 'react';
import { socket } from '@/lib/socket';
import { Player } from '@/lib/types';

const COLORS = [
  { name: 'black', hex: '#020617', label: 'bg-slate-950' },
  { name: 'gray', hex: '#64748b', label: 'bg-slate-500' },
  { name: 'white', hex: '#ffffff', label: 'bg-white border-2 border-slate-200 shadow-sm' },
  { name: 'red', hex: '#ef4444', label: 'bg-red-500' },
  { name: 'orange', hex: '#f97316', label: 'bg-orange-500' },
  { name: 'yellow', hex: '#eab308', label: 'bg-yellow-500' },
  { name: 'green', hex: '#22c55e', label: 'bg-green-500' },
  { name: 'blue', hex: '#3b82f6', label: 'bg-blue-500' },
  { name: 'indigo', hex: '#6366f1', label: 'bg-indigo-500' },
  { name: 'violet', hex: '#8b5cf6', label: 'bg-violet-500' },
  { name: 'pink', hex: '#ec4899', label: 'bg-pink-500' },
];

const BRUSH_SIZES = [
  { id: 'sm', size: 4, iconSize: 'w-2 h-2' },
  { id: 'md', size: 8, iconSize: 'w-3 h-3' },
  { id: 'lg', size: 16, iconSize: 'w-5 h-5' },
  { id: 'xl', size: 28, iconSize: 'w-6 h-6' },
];

const THEME_EMOJI: Record<string, string> = {
  animals: '🐶',
  food: '🍕',
  movies: '🎬',
  tech: '💻',
  general: '🌍',
};

interface CanvasBoardProps {
  currentDrawer: Player | null;
  word: string;
  wordHint: string;
  timeLeft: number;
  round: number;
  maxRounds: number;
  theme: string;
  isSpectator?: boolean;
}

export default function CanvasBoard({ currentDrawer, word, wordHint, timeLeft, round, maxRounds, theme, isSpectator = false }: CanvasBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(COLORS[0].hex);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].size);
  const [isEraser, setIsEraser] = useState(false);
  const prevPosRef = useRef<{ x: number, y: number } | null>(null);
  const lastEmitPosRef = useRef<{ x: number, y: number } | null>(null);
  const lastEmitTimeRef = useRef<number>(0);

  const isMyTurn = socket.id === currentDrawer?.id;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resizeCanvas = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) return;
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      tempCtx.drawImage(canvas, 0, 0);
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      ctx.drawImage(tempCanvas, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, []);

  useEffect(() => {
    const handleReceiveDraw = (data: { x: number, y: number, prevX: number, prevY: number, color: string, size: number }) => {
      drawLine(data.prevX, data.prevY, data.x, data.y, data.color, data.size || 5, false);
    };
    const handleClearCanvas = () => doClearCanvas();

    socket.on('receive_draw', handleReceiveDraw);
    socket.on('clear_canvas', handleClearCanvas);
    return () => {
      socket.off('receive_draw', handleReceiveDraw);
      socket.off('clear_canvas', handleClearCanvas);
    };
  }, []);

  const drawLine = (x0: number, y0: number, x1: number, y1: number, strokeColor: string, currentSize: number, emit: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (strokeColor === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = currentSize;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = currentSize;
    }

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.closePath();

    if (emit) {
      socket.emit('draw', { x: x1, y: y1, prevX: x0, prevY: y0, color: strokeColor, size: currentSize });
    }
  };

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isMyTurn || isSpectator) return;
    if (e.type === 'mousedown') e.preventDefault();
    const { x, y } = getCoordinates(e);
    setIsDrawing(true);
    prevPosRef.current = { x, y };
    lastEmitPosRef.current = { x, y };
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isMyTurn || isSpectator || !isDrawing || !prevPosRef.current || !lastEmitPosRef.current) return;
    const { x, y } = getCoordinates(e);
    
    // Always draw locally for perfect smoothness
    drawLine(prevPosRef.current.x, prevPosRef.current.y, x, y, isEraser ? 'eraser' : color, brushSize, false);
    prevPosRef.current = { x, y };

    // Throttle emits to ~60fps to prevent Node.js memory leaks
    const now = Date.now();
    if (now - lastEmitTimeRef.current > 16) {
      socket.emit('draw', { 
        x, y, 
        prevX: lastEmitPosRef.current.x, 
        prevY: lastEmitPosRef.current.y, 
        color: isEraser ? 'eraser' : color, 
        size: brushSize 
      });
      lastEmitPosRef.current = { x, y };
      lastEmitTimeRef.current = now;
    }
  };

  const stopDrawing = () => { setIsDrawing(false); prevPosRef.current = null; };

  const doClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleClear = () => {
    if (!isMyTurn || isSpectator) return;
    socket.emit('clear_canvas');
    doClearCanvas();
  };

  const handleNextTurn = () => { if (isMyTurn && !isSpectator) socket.emit('next_turn'); };

  const displayWord = (isMyTurn && !isSpectator) ? word : wordHint;

  return (
    <div className="flex-1 w-full h-full flex flex-col min-w-0 gap-3 font-nunito">
      {/* Status Bar */}
      <div className={`duo-card w-full px-6 py-3 shrink-0 flex items-center justify-between border-b-4 ${
        isMyTurn
          ? 'bg-emerald-50 border-emerald-400 dark:bg-emerald-900/20'
          : 'bg-white border-slate-200 dark:bg-slate-800/80 dark:border-slate-800'
      }`}>
        <div className="flex items-center gap-3">
           <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-sm border-b-2 ${
             isMyTurn ? 'bg-emerald-400 border-emerald-600' : 'bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-900'
           }`}>
             {isMyTurn ? '✏️' : '👀'}
           </div>
           <div className="flex flex-col">
             <span className={`text-sm font-black uppercase tracking-tight ${isMyTurn ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
               {isMyTurn ? 'It\'s Your Turn!' : `${currentDrawer?.username || 'Somebody'} is drawing...`}
             </span>
             <span className="text-xs font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
               Round {round} of {maxRounds} · {THEME_EMOJI[theme] || '🌍'} {theme}
             </span>
           </div>
        </div>

        {displayWord && (
          <div className="bg-slate-100 dark:bg-slate-900/60 px-4 py-1.5 rounded-xl border-b-2 border-slate-200 dark:border-slate-800 text-xl font-black tracking-[0.15em] text-slate-800 dark:text-white uppercase">
            {(isMyTurn && !isSpectator) ? word : wordHint}
          </div>
        )}

        <div className={`flex flex-col items-center justify-center min-w-[60px] h-12 rounded-xl border-b-2 transition-all ${
          timeLeft <= 10 
            ? 'bg-red-50 border-red-400 text-red-600 animate-pulse'
            : 'bg-success border-[#46a902] text-white'
        }`}>
          <span className="text-[9px] font-black uppercase tracking-tighter opacity-80 leading-none">TIME</span>
          <span className="text-2xl font-black leading-none tracking-tighter">{timeLeft}</span>
        </div>

        {isMyTurn && (
          <button onClick={handleNextTurn} className="duo-btn duo-btn-outline !py-1 text-xs px-4">Skip</button>
        )}
      </div>

      {/* Canvas Area */}
      <div 
        ref={containerRef}
        className="flex-1 rounded-2xl overflow-hidden relative shadow-md border-4 border-slate-100 dark:border-slate-800 bg-white bg-[radial-gradient(#e2e8f0_1.5px,transparent_1.5px)] [background-size:20px_20px]"
      >
        {(isSpectator || !isMyTurn) && (
          <div className="absolute z-20 top-4 left-1/2 -translate-x-1/2 px-8 py-4 bg-white/90 backdrop-blur-md rounded-full shadow-2xl border-2 border-slate-100 font-black text-slate-300 uppercase tracking-widest text-2xl animate-pulse">
             {isSpectator ? 'Watching Match' : 'Spectating...'}
          </div>
        )}

        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseOut={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className={`absolute inset-0 w-full h-full block z-10 ${isMyTurn ? 'cursor-crosshair' : 'cursor-not-allowed'}`}
          style={{ touchAction: 'none' }}
        />
      </div>

      {/* Floating Dock Toolbar */}
      <div className={`h-16 shrink-0 px-4 py-2 min-w-0 bg-white dark:bg-slate-800 rounded-2xl shadow-lg flex items-center justify-center gap-4 flex-nowrap overflow-hidden border-b-4 border-slate-200 dark:border-slate-950 transition-all ${
        isMyTurn ? 'opacity-100 scale-100' : 'opacity-40 pointer-events-none scale-95 grayscale'
      }`}>
          {/* Colors */}
          <div className="flex items-center gap-1.5 flex-nowrap shrink-0">
            {COLORS.map((c) => (
              <button
                key={c.name}
                onClick={() => { setColor(c.hex); setIsEraser(false); }}
                className={`w-7 h-7 rounded-full transition-all border-2 shrink-0 ${c.label} ${
                  !isEraser && color === c.hex
                    ? 'scale-110 ring-2 ring-indigo-400 border-primary'
                    : 'border-slate-100 dark:border-slate-700 hover:scale-110'
                }`}
              />
            ))}
          </div>

          <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 rounded-full shrink-0" />

          {/* Brush Sizes */}
          <div className="shrink-0 flex items-center gap-2 bg-slate-50 dark:bg-slate-900 p-1.5 rounded-xl border-2 border-slate-100 dark:border-slate-700 shadow-inner">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.id}
                onClick={() => setBrushSize(b.size)}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  brushSize === b.size
                    ? 'bg-white dark:bg-slate-700 shadow-md border-2 border-primary scale-105'
                    : 'hover:bg-slate-100/60 dark:hover:bg-slate-700/40 text-slate-400'
                }`}
              >
                <div className={`rounded-full ${brushSize === b.size ? 'bg-primary' : 'bg-slate-400'} ${b.iconSize}`} />
              </button>
            ))}
          </div>

          <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 rounded-full shrink-0" />

          {/* Action Buttons */}
          <div className="shrink-0 flex items-center gap-3">
            <button
               onClick={() => setIsEraser(true)}
               className={`duo-btn ${isEraser ? 'duo-btn-secondary' : 'duo-btn-outline'} !px-3 !py-1.5 uppercase text-xs tracking-wider !rounded-lg !text-xs`}
            >
              Eraser 🧽
            </button>
            <button
              onClick={handleClear}
              className="duo-btn bg-red-50 text-red-500 border-2 border-red-100 hover:bg-red-100 hover:text-red-600 transition-all shadow-[0_4px_0_0_#FEE2E2] active:shadow-none uppercase text-xs tracking-wider !px-3 !py-1.5 !rounded-lg"
            >
              Clear 🗑️
            </button>
          </div>
        </div>
      </div>
  );
}
