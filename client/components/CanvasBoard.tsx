import { useRef, useState, useEffect } from 'react';
import { socket } from '@/lib/socket';
import { Player } from '@/app/page';

const COLORS = [
  { name: 'black', hex: '#020617', label: 'bg-slate-950' },
  { name: 'gray', hex: '#64748b', label: 'bg-slate-500' },
  { name: 'white', hex: '#ffffff', label: 'bg-white border border-slate-200 dark:border-slate-600' },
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
  { id: 'sm', size: 4, iconSize: 'w-1.5 h-1.5' },
  { id: 'md', size: 8, iconSize: 'w-2.5 h-2.5' },
  { id: 'lg', size: 16, iconSize: 'w-4 h-4' },
  { id: 'xl', size: 28, iconSize: 'w-6 h-6' },
];

interface CanvasBoardProps {
  currentDrawer: Player | null;
  word: string;
  wordHint: string;
  timeLeft: number;
  round: number;
  maxRounds: number;
}

export default function CanvasBoard({ currentDrawer, word, wordHint, timeLeft, round, maxRounds }: CanvasBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(COLORS[0].hex);
  const [brushSize, setBrushSize] = useState(BRUSH_SIZES[1].size);
  const [isEraser, setIsEraser] = useState(false);

  const prevPosRef = useRef<{ x: number, y: number } | null>(null);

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
    if (!isMyTurn) return;
    if (e.type === 'mousedown') e.preventDefault();
    const { x, y } = getCoordinates(e);
    setIsDrawing(true);
    prevPosRef.current = { x, y };
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isMyTurn) return;
    if (!isDrawing || !prevPosRef.current) return;
    const { x, y } = getCoordinates(e);
    drawLine(prevPosRef.current.x, prevPosRef.current.y, x, y, isEraser ? 'eraser' : color, brushSize, true);
    prevPosRef.current = { x, y };
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    prevPosRef.current = null;
  };

  const doClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleClear = () => {
    if (!isMyTurn) return;
    socket.emit('clear_canvas');
    doClearCanvas();
  };

  const handleNextTurn = () => {
    if (!isMyTurn) return;
    socket.emit('next_turn');
  };

  const displayWord = isMyTurn ? word : wordHint;

  return (
    <div className="flex flex-col h-full min-w-0 gap-4">
      {/* Status Bar */}
      <div className={`glass w-full rounded-2xl px-4 py-3 shrink-0 flex items-center justify-between shadow-lg ${
        isMyTurn
          ? 'bg-emerald-50/60 dark:bg-emerald-900/20 border-emerald-300/50 dark:border-emerald-600/30'
          : 'bg-indigo-50/60 dark:bg-indigo-900/20 border-indigo-200/50 dark:border-indigo-700/30'
      }`}>
        <span className={`font-bold text-base tracking-wide flex items-center gap-2 ${
          isMyTurn ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400 animate-pulse'
        }`}>
          <span className="text-2xl drop-shadow-sm">{isMyTurn ? '✏️' : '👀'}</span>
          {isMyTurn
            ? 'Your turn to draw!'
            : currentDrawer
              ? `${currentDrawer.username} is drawing...`
              : 'Waiting for players...'
          }
          <span className="ml-4 px-3 py-1 rounded-full bg-slate-200/50 dark:bg-slate-800/50 text-xs font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Round {round} / {maxRounds}
          </span>
        </span>

        {displayWord && (
          <div className="flex flex-col items-center gap-1">
            <div className={`px-5 py-2 rounded-xl font-mono text-xl tracking-[0.3em] font-extrabold border ${
              isMyTurn
                ? 'bg-emerald-100/80 dark:bg-emerald-900/40 border-emerald-300/60 dark:border-emerald-600/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-white/70 dark:bg-slate-800/50 border-indigo-200/60 dark:border-indigo-700/30 text-indigo-700 dark:text-indigo-300'
            }`}>
              {isMyTurn ? word.toUpperCase() : wordHint}
            </div>
          </div>
        )}

        <div className={`flex flex-col items-center justify-center min-w-[80px] h-12 rounded-xl border shadow-sm ${
          timeLeft <= 10 
            ? 'bg-red-100/80 dark:bg-red-900/40 border-red-300 text-red-600 dark:text-red-400 animate-pulse'
            : 'bg-white/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
        }`}>
          <span className="text-xs font-black uppercase tracking-tighter opacity-70 leading-none">Time</span>
          <span className="text-2xl font-black leading-none">{timeLeft}s</span>
        </div>

        {isMyTurn && (
          <button
            onClick={handleNextTurn}
            className="px-4 py-2 rounded-xl font-bold bg-amber-100/80 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-300/60 dark:border-amber-600/30 hover:bg-amber-200/80 dark:hover:bg-amber-900/50 transition-all uppercase tracking-wider text-xs shadow-sm hover:-translate-y-0.5 active:scale-95"
          >
            Skip ⏭️
          </button>
        )}
      </div>

      {/* Canvas container */}
      <div className="glass flex-1 rounded-2xl shadow-lg p-4 shrink-0 flex flex-col gap-4 overflow-hidden min-h-[500px]">

        <div
          ref={containerRef}
          className={`flex-1 bg-white border border-slate-200/50 dark:border-slate-600/30 rounded-xl w-full h-full flex items-center justify-center relative shadow-inner overflow-hidden touch-none select-none ${
            isMyTurn ? 'cursor-crosshair' : 'cursor-not-allowed'
          }`}
        >
          <div className="absolute inset-0 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] opacity-70 pointer-events-none"></div>

          {!isMyTurn && (
            <span className="text-slate-300 dark:text-slate-600 font-extrabold tracking-widest uppercase text-4xl select-none absolute pointer-events-none opacity-40">
              {currentDrawer ? 'Spectating' : 'Canvas Space'}
            </span>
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
            className="absolute inset-0 w-full h-full z-10 block"
            style={{ touchAction: 'none' }}
          />
        </div>

        {/* Toolbar */}
        <div className={`bg-white/50 dark:bg-slate-800/50 rounded-xl p-3 flex flex-wrap justify-center sm:justify-between items-center gap-3 border border-slate-200/50 dark:border-slate-700/30 shrink-0 transition-opacity ${
          isMyTurn ? 'opacity-100' : 'opacity-40 pointer-events-none'
        }`}>
          {/* Colors */}
          <div className="flex flex-wrap justify-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c.name}
                onClick={() => { setColor(c.hex); setIsEraser(false); }}
                disabled={!isMyTurn}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full shadow-sm border transition-transform ${c.label} ${
                  !isEraser && color === c.hex
                    ? 'scale-125 ring-2 ring-indigo-400 dark:ring-indigo-500 border-slate-400 dark:border-slate-500'
                    : 'border-slate-200/50 dark:border-slate-600/30 hover:scale-110'
                } ${!isMyTurn ? 'cursor-not-allowed' : ''}`}
                aria-label={`Select ${c.name} color`}
              />
            ))}
          </div>

          <div className="w-px h-8 bg-slate-300/50 dark:bg-slate-600/30 hidden lg:block"></div>

          {/* Brush Sizes */}
          <div className="flex gap-1.5 bg-white/60 dark:bg-slate-700/40 rounded-lg p-1 border border-slate-200/50 dark:border-slate-600/30 shadow-inner">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.id}
                onClick={() => setBrushSize(b.size)}
                disabled={!isMyTurn}
                className={`w-8 h-8 rounded shrink-0 flex items-center justify-center transition-all ${
                  brushSize === b.size
                    ? 'bg-indigo-100/80 dark:bg-indigo-900/40 ring-2 ring-indigo-300 dark:ring-indigo-600'
                    : 'hover:bg-slate-100/60 dark:hover:bg-slate-700/40'
                } ${!isMyTurn ? 'cursor-not-allowed' : ''}`}
                aria-label={`Brush size ${b.id}`}
              >
                <div className={`rounded-full ${brushSize === b.size ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-600 dark:bg-slate-400'} ${b.iconSize}`}></div>
              </button>
            ))}
          </div>

          <div className="w-px h-8 bg-slate-300/50 dark:bg-slate-600/30 hidden sm:block"></div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              onClick={() => setIsEraser(true)}
              disabled={!isMyTurn}
              className={`px-4 sm:px-6 h-10 rounded-lg shadow-sm border hover:-translate-y-0.5 transition-all flex items-center justify-center font-bold text-xs sm:text-sm uppercase tracking-wider ${
                isEraser
                  ? 'bg-indigo-100/80 dark:bg-indigo-900/40 border-indigo-300/60 dark:border-indigo-600/30 text-indigo-700 dark:text-indigo-400 ring-2 ring-indigo-200 dark:ring-indigo-700 scale-105'
                  : 'bg-white/60 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-700/40 border-slate-200/50 dark:border-slate-600/30 text-slate-600 dark:text-slate-400'
              } ${isMyTurn ? 'cursor-pointer' : 'cursor-not-allowed'}`}
            >
              Eraser
            </button>
            <button
              onClick={handleClear}
              disabled={!isMyTurn}
              className={`px-4 sm:px-6 h-10 rounded-lg bg-red-50/80 dark:bg-red-950/30 hover:bg-red-100/80 dark:hover:bg-red-900/30 shadow-sm border border-red-200/60 dark:border-red-800/30 hover:-translate-y-0.5 transition-all flex items-center justify-center font-bold text-red-500 dark:text-red-400 text-xs sm:text-sm uppercase tracking-wider active:scale-95 ${
                isMyTurn ? 'cursor-pointer' : 'cursor-not-allowed'
              }`}
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
