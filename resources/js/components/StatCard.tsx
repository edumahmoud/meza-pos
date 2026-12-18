import React from 'react';

type Tone = 'indigo' | 'emerald' | 'rose' | 'amber' | 'sky';

const TONES: Record<Tone, {chip: string; ring: string; soft: string; text: string}> = {
  indigo: {chip: 'bg-indigo-50 text-indigo-600', ring: '#4f46e5', soft: 'bg-indigo-50', text: 'text-indigo-600'},
  emerald: {chip: 'bg-emerald-50 text-emerald-600', ring: '#059669', soft: 'bg-emerald-50', text: 'text-emerald-600'},
  rose: {chip: 'bg-rose-50 text-rose-600', ring: '#e11d48', soft: 'bg-rose-50', text: 'text-rose-600'},
  amber: {chip: 'bg-amber-50 text-amber-600', ring: '#d97706', soft: 'bg-amber-50', text: 'text-amber-600'},
  sky: {chip: 'bg-sky-50 text-sky-600', ring: '#0284c7', soft: 'bg-sky-50', text: 'text-sky-600'},
};

export function Donut({pct, tone = 'indigo', size = 46}: {pct: number; tone?: Tone; size?: number}) {
  const r = (size - 8) / 2; const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f7" strokeWidth={6}/>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={TONES[tone].ring} strokeWidth={6} strokeLinecap="round"
        strokeDasharray={`${(clamped / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}/>
      <text x="50%" y="52%" textAnchor="middle" dominantBaseline="middle" fontSize={size * 0.26} fontWeight="800" fill="#334155">{clamped}%</text>
    </svg>
  );
}

export function MiniBars({values, tone = 'indigo'}: {values: number[]; tone?: Tone}) {
  const max = Math.max(1, ...values.map(v => Math.abs(v)));
  return (
    <div className="flex items-end gap-[3px] h-9">
      {values.slice(-7).map((v, i) => (
        <span key={i} className="w-1.5 rounded-full" style={{height: `${Math.max(12, (Math.abs(v) / max) * 100)}%`, backgroundColor: TONES[tone].ring, opacity: 0.35 + (i / Math.max(1, values.length - 1)) * 0.65}}/>
      ))}
    </div>
  );
}

export default function StatCard({label, value, icon: Icon, tone = 'indigo', hint, pct, bars}: {
  label: string; value: React.ReactNode; icon?: any; tone?: Tone; hint?: string; pct?: number; bars?: number[];
}) {
  const t = TONES[tone];
  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3.5 flex flex-col justify-between gap-2 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black text-slate-400 leading-tight">{label}</p>
          <div className="font-black text-slate-800 text-[15px] mt-1 leading-tight">{value}</div>
        </div>
        {Icon ? <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${t.chip}`}><Icon size={16}/></span> : null}
      </div>
      <div className="flex items-end justify-between gap-2">
        {hint ? <p className="text-[9px] font-bold text-slate-400 leading-tight">{hint}</p> : <span/>}
        {typeof pct === 'number' ? <Donut pct={pct} tone={tone} size={42}/> : null}
        {bars ? <MiniBars values={bars} tone={tone}/> : null}
      </div>
    </div>
  );
}
