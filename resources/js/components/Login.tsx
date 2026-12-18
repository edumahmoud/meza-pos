
import React, { useState } from 'react';
import { ShieldCheck, Lock, User, LogIn, AlertCircle, Info } from 'lucide-react';
import { User as UserType } from '../types';
import { api } from '../api';

interface LoginProps {
  onLogin: (user: UserType) => void;
  notice?: string;
  onResetRequired: () => void;
}

const Login: React.FC<LoginProps> = ({ onLogin, onResetRequired, notice }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true); setError('');
    try {
      const result = await api<{user:UserType|null;resetRequired?:boolean}>('session','POST',{username:username.trim(),password});
      if (result.resetRequired) onResetRequired();
      else if (result.user) onLogin(result.user);
      else throw new Error('تعذر تسجيل الدخول.');
    } catch (err) { setError(err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول'); }
    finally { setIsLoading(false); }
  };

  return (
    <div className="min-h-[100dvh] bg-slate-50 flex items-stretch md:items-center justify-center p-0 md:p-4 font-['Cairo']" dir="rtl">
      <div className="w-full max-w-lg bg-white md:rounded-[2.5rem] md:shadow-2xl overflow-hidden md:border border-slate-100 flex flex-col md:block">
        <div className="bg-indigo-600 px-6 py-8 md:p-10 text-center text-white relative flex-1 flex flex-col items-center justify-center md:block">
          <div className="w-16 h-16 md:w-20 md:h-20 bg-white/20 rounded-3xl flex items-center justify-center mx-auto mb-4 md:mb-6 backdrop-blur-md shadow-inner">
            <ShieldCheck size={48} className="text-white" />
          </div>
          <h1 className="text-2xl md:text-3xl font-black mb-1 md:mb-2">ميزة POS</h1>
          <p className="text-indigo-100 text-sm font-bold opacity-80">نظام الإدارة المتكامل للسحابة</p>
        </div>

        {notice&&<p role="status" className="mb-4 text-center text-xs font-black text-rose-600 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">{notice}</p>}
      <form onSubmit={handleLogin} className="p-5 md:p-8 space-y-4 md:space-y-6">
          {error && (
            <div className="bg-rose-50 text-rose-600 p-4 rounded-2xl flex items-center gap-3 text-xs font-black border border-rose-100 animate-in">
              <AlertCircle size={18} />
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase mr-1">اسم المستخدم</label>
            <div className="relative">
              <User className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pr-12 pl-4 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/5 font-bold transition-all text-sm"
                placeholder="أدخل اسم المستخدم..."
                required
                autoComplete="username"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase mr-1">كلمة المرور</label>
            <div className="relative">
              <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-300" size={18} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pr-12 pl-4 py-4 bg-slate-50 border-none rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/5 font-bold transition-all text-sm"
                placeholder="••••••••"
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-4 md:py-5 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
          >
            {isLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <LogIn size={20} />}
            دخول للنظام
          </button>

          <div className="text-center pt-4">
            <p className="text-[10px] text-slate-400 font-bold flex items-center justify-center gap-2">
              <Info size={12} />
              يرجى التواصل مع الإدارة للحصول على بيانات الدخول الخاصة بك
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
