import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, Check, Loader2} from 'lucide-react';

type Props = {
  label: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  busy?: boolean;
  tone?: 'indigo' | 'emerald';
};

/**
 * Swipe to confirm: the knob only fires when it reaches the end of the track.
 * Works with touch, pen and mouse through pointer events; releasing early springs it back.
 */
export default function SlideToConfirm({label, onConfirm, disabled = false, busy = false, tone = 'indigo'}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const startX = useRef(0);
  const maxRef = useRef(0);
  const KN = 52;

  const measure = useCallback(() => {
    const w = trackRef.current?.clientWidth ?? 0;
    maxRef.current = Math.max(0, w - KN - 8);
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  useEffect(() => { if (!dragging) setX(0); }, [dragging]);

  const finish = async () => {
    if (disabled || busy) return;
    setDone(true);
    try { await onConfirm(); } finally { setTimeout(() => { setDone(false); setX(0); }, 700); }
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (disabled || busy || done) return;
    e.preventDefault();
    startX.current = e.clientX;
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const move = (ev: PointerEvent) => {
      const dx = startX.current - ev.clientX; // RTL: dragging left increases progress
      const next = Math.min(maxRef.current, Math.max(0, dx));
      setX(next);
      if (maxRef.current > 0 && next >= maxRef.current - 1) {
        setDragging(false);
        void finish();
      }
    };
    const up = () => { setDragging(false); setX(0); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [dragging]);

  const progress = maxRef.current ? x / maxRef.current : 0;
  const bg = tone === 'emerald' ? 'bg-emerald-600' : 'bg-indigo-600';

  return (
    <div ref={trackRef}
      className={`relative h-[60px] rounded-2xl overflow-hidden select-none ${disabled ? 'bg-slate-100' : 'bg-indigo-50'}`}
      style={{touchAction: 'none'}}>
      <div className={`absolute inset-y-0 right-0 ${bg} opacity-20 transition-[width] duration-75`} style={{width: `${Math.max(12, progress * 100)}%`}}/>
      <span className={`absolute inset-0 flex items-center justify-center text-sm font-black pointer-events-none transition-opacity ${done ? 'text-emerald-700' : 'text-indigo-700'}`}
        style={{opacity: 1 - progress * 0.9}}>
        {done ? 'تم البيع ✓' : busy ? 'جاري الحفظ…' : label}
      </span>
      <div role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} tabIndex={0}
        onPointerDown={onPointerDown}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void finish(); } }}
        className={`absolute top-1 right-1 w-[52px] h-[52px] rounded-xl flex items-center justify-center text-white shadow-lg ${done ? 'bg-emerald-600' : bg} ${dragging ? '' : 'transition-transform duration-300 ease-out'} ${disabled ? 'opacity-40' : 'cursor-grab active:cursor-grabbing'}`}
        style={{transform: `translateX(${-x}px)`}}>
        {done ? <Check size={22}/> : busy ? <Loader2 size={20} className="animate-spin"/> : <ArrowLeft size={22}/>}
      </div>
    </div>
  );
}
