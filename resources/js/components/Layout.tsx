
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard, ShoppingCart, Package, RotateCcw, Wallet,
  BarChart3, Archive, Bell, ShieldCheck, AlertCircle,
  Trash2, Menu, LogOut, UserCog, Settings as SettingsIcon, Landmark, Terminal, Truck, Clock, X, Eye, Copy, UserCircle, History, MessageSquare, CalendarDays
} from 'lucide-react';
import { ViewType, Product, User as UserType, UserRole, SystemSettings } from '../types';

interface LayoutProps {
  currentView: ViewType;
  setView: (view: ViewType) => void;
  products: Product[];
  onReset: () => void;
  onRestore: (data: any) => void;
  onProductClick?: (product: Product) => void;
  children: React.ReactNode;
  toast: { message: string; type: 'success' | 'error' } | null;
  onCloseToast: () => void;
  user: UserType;
  onLogout: () => void;
  settings: SystemSettings;
  enabledViews?: ViewType[];
}

const Layout: React.FC<LayoutProps> = ({ currentView, setView, products, children, toast, onCloseToast, user, onLogout, settings, onProductClick, enabledViews }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  useEffect(() => {
    if (!isSidebarOpen) return;
    const onPop = () => setIsSidebarOpen(false);
    window.addEventListener('popstate', onPop);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('popstate', onPop); document.body.style.overflow = ''; };
  }, [isSidebarOpen]);
  const openSidebar = () => { setIsSidebarOpen(true); try { history.pushState({ sidebar: true }, ''); } catch { /* ignore */ } };
  const closeSidebar = () => { setIsSidebarOpen(false); if (history.state?.sidebar) { try { history.back(); } catch { /* ignore */ } } };
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  const lowStockItems = useMemo(() =>
    products.filter(p => !p.isDeleted && p.stock <= p.lowStockThreshold),
    [products]
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => onCloseToast(), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast, onCloseToast]);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const navItems: Array<{ id: ViewType; label: string; icon: any; roles: UserRole[] }> = [
    { id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard, roles: ['admin', 'supervisor', 'general_manager', 'branch_manager', 'it_support'] },
    { id: 'dailyLogs', label: 'سجل العمليات', icon: History, roles: ['admin', 'general_manager', 'branch_manager', 'it_support'] },
    { id: 'sales', label: 'المبيعات', icon: ShoppingCart, roles: ['admin', 'supervisor', 'cashier', 'branch_manager', 'general_manager'] },
    { id: 'purchases', label: 'التوريدات', icon: Truck, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor', 'storekeeper'] },
    { id: 'inventory', label: 'المخزن', icon: Package, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor', 'storekeeper'] },
    { id: 'treasury', label: 'الخزنة والحركة', icon: Landmark, roles: ['admin', 'general_manager','branch_manager'] },
    { id: 'returns', label: 'المرتجعات', icon: RotateCcw, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor'] },
    { id: 'messages', label: 'المراسلات', icon: MessageSquare, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor', 'cashier', 'storekeeper', 'employee', 'worker', 'cleaner'] },
    { id: 'leaves', label: 'الإجازات', icon: CalendarDays, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor', 'cashier', 'storekeeper', 'employee', 'worker', 'cleaner'] },
    { id: 'staff', label: 'الكوادر والفروع', icon: UserCog, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor', 'it_support'] },
    { id: 'expenses', label: 'المصاريف', icon: Wallet, roles: ['admin', 'general_manager', 'branch_manager', 'supervisor'] },
    { id: 'reports', label: 'التقارير', icon: BarChart3, roles: ['admin', 'general_manager', 'branch_manager'] },
    { id: 'archive', label: 'ارشيف الفواتير', icon: Archive, roles: ['admin', 'general_manager', 'branch_manager'] },
    { id: 'recycleBin', label: 'المحذوفات', icon: Trash2, roles: ['admin', 'it_support'] },
    { id: 'userProfile', label: 'صفحتي الشخصية', icon: UserCircle, roles: ['admin', 'supervisor', 'cashier', 'branch_manager', 'general_manager', 'storekeeper', 'employee', 'worker'] },
    { id: 'itControl', label: 'لوحة IT', icon: Terminal, roles: ['it_support'] },
    { id: 'settings', label: 'الإعدادات والنسخ', icon: SettingsIcon, roles: ['admin'] },
  ];

  const filteredNav = navItems.filter(item => {
    if (enabledViews && !enabledViews.includes(item.id)) return false;
    const hasBaseRoleAccess = user.role === 'admin' || user.role === 'it_support' || item.roles.includes(user.role);
    const hiddenForThisRole = (settings.roleHiddenSections?.[user.role] || []).includes(item.id);
    if (user.role === 'admin' || user.role === 'it_support' || user.role === 'general_manager') return hasBaseRoleAccess;
    return hasBaseRoleAccess && !hiddenForThisRole;
  });

  // Per-user layout saved on the user row: hidden sections, sidebar order and the four bottom-bar slots.
  const uiPrefs: { hidden?: string[]; order?: string[]; bottom?: string[] } = (user as any).uiPrefs || {};
  const hiddenSet = new Set(uiPrefs.hidden || []);
  const orderedNav = (() => {
    const visible = filteredNav.filter(i => !hiddenSet.has(i.id as string));
    const order = uiPrefs.order || [];
    if (!order.length) return visible;
    const rank = (id: string) => { const i = order.indexOf(id); return i === -1 ? 999 : i; };
    return [...visible].sort((a, b) => rank(a.id as string) - rank(b.id as string));
  })();

  const mobileCandidates: Array<{ id: ViewType; label: string; icon: any }> = [
    { id: 'sales', label: 'الكاشير', icon: ShoppingCart },
    { id: 'inventory', label: 'المخزن', icon: Package },
    { id: 'treasury', label: 'الخزنة', icon: Landmark },
    { id: 'reports', label: 'التقارير', icon: BarChart3 },
    { id: 'purchases', label: 'التوريد', icon: Truck },
  ];
  const visibleIds = new Set(orderedNav.map(i => i.id));
  const preferred = (uiPrefs.bottom || []).map(id => mobileCandidates.find(i => (i.id as string) === id)).filter(Boolean) as Array<{ id: ViewType; label: string; icon: any }>;
  const mobileNav = (preferred.length ? preferred : mobileCandidates.filter(i => visibleIds.has(i.id))).slice(0, 4);
  mobileNav.push({ id: 'more' as ViewType, label: 'المزيد', icon: Menu });

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-['Cairo']" dir="rtl">
      {toast && (
        <div className={`fixed bottom-[230px] md:bottom-auto md:top-24 left-1/2 -translate-x-1/2 z-[45] pointer-events-none flex items-center gap-3 px-5 py-2.5 rounded-2xl shadow-xl border animate-in transition-all ${
          toast.type === 'success' ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-rose-600 border-rose-500 text-white'
        }`}>
          {toast.type === 'success' ? <ShieldCheck size={18} /> : <AlertCircle size={18} />}
          <span className="font-black text-xs">{toast.message}</span>
        </div>
      )}

      {isSidebarOpen && (
        <div onClick={closeSidebar} aria-hidden="true"
          className="lg:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[55] animate-in" />
      )}
      <aside aria-label="القائمة الجانبية" className={`fixed lg:static inset-y-0 right-0 w-64 h-screen bg-white border-l border-slate-200 flex flex-col z-[60] transform transition-transform duration-300 ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 flex items-center justify-between border-b border-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg font-black text-xl">
              {settings.logoUrl ? <img src={settings.logoUrl} className="w-full h-full object-contain rounded-xl" alt="Logo"/> : settings.appName[0]}
            </div>
            <div>
              <h1 className="font-black text-slate-800 text-sm leading-tight truncate max-w-[120px]">{settings.appName}</h1>
              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-1">نظام ميزة المحترف</p>
            </div>
          </div>
          <button onClick={closeSidebar} aria-label="إغلاق القائمة" className="lg:hidden p-2 rounded-xl bg-slate-100 text-slate-600 active:scale-95 transition-transform">
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 px-4 py-4 overflow-y-auto scrollbar-hide space-y-1">
          {orderedNav.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button key={item.id} onClick={() => { setView(item.id); closeSidebar(); }} className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all ${isActive ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:bg-slate-50 hover:text-indigo-600'}`}>
                <div className="flex items-center gap-3"><Icon size={18} /><span className="font-bold text-[11px]">{item.label}</span></div>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto p-4 bg-slate-50/50 border-t border-slate-100">
          <div className="px-4 py-2 mb-4 bg-white rounded-xl border border-slate-200 flex items-center gap-3">
             <div className="w-8 h-8 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center font-black text-xs">{user.fullName[0]}</div>
             <div className="min-w-0"><p className="text-[9px] font-black text-slate-800 truncate">{user.fullName}</p><p className="text-[7px] font-bold text-indigo-500 uppercase">{user.role}</p></div>
          </div>
          <button onClick={onLogout} className="flex items-center justify-center gap-2 w-full py-3 text-rose-600 bg-white hover:bg-rose-50 rounded-xl transition-all font-black text-[10px] border border-slate-200 shadow-sm">
            <LogOut size={14} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <header className="h-14 md:h-20 bg-white border-b border-slate-200 flex items-center justify-between px-3 md:px-8 sticky top-0 z-40 no-print shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={openSidebar} className="lg:hidden p-2.5 bg-slate-100 text-slate-600 rounded-xl"><Menu size={20} /></button>
            <h2 className="text-base md:text-xl font-black text-slate-800 tracking-tighter">{navItems.find(i => i.id === currentView)?.label || 'الرئيسية'}</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
              <Clock size={16} /><p className="text-xs font-black">{currentTime.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</p>
            </div>

            <div className="relative" ref={notificationRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className={`w-10 h-10 flex items-center justify-center rounded-xl bg-white border border-slate-100 shadow-sm relative transition-all ${showNotifications ? 'bg-indigo-50 border-indigo-200' : ''}`}
              >
                <Bell size={18} className={lowStockItems.length > 0 ? 'text-rose-500 animate-bounce' : 'text-slate-400'} />
                {lowStockItems.length > 0 && <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-rose-600 rounded-full border-2 border-white"></span>}
              </button>

              {showNotifications && (
                <div className="absolute top-full left-0 mt-3 w-80 bg-white rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden z-[100] animate-in">
                  <div className="p-5 border-b bg-slate-50 flex justify-between items-center">
                    <h4 className="text-xs font-black text-slate-800">إشعارات النواقص</h4>
                    <button onClick={() => setShowNotifications(false)}><X size={14}/></button>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-2">
                    {lowStockItems.length === 0 ? (
                      <p className="p-10 text-center text-[10px] font-bold text-slate-300 italic">لا توجد نواقص حالياً</p>
                    ) : (
                      lowStockItems.map(p => (
                        <div key={p.id} onClick={() => { onProductClick?.(p); setShowNotifications(false); }} className="p-3 hover:bg-slate-50 rounded-xl flex items-center justify-between group cursor-pointer transition-all border border-transparent hover:border-indigo-100">
                          <div className="min-w-0">
                            <p className="text-[11px] font-black text-slate-700 truncate">{p.name}</p>
                            <div className="flex items-center gap-2">
                              <p
                                className="text-[9px] text-slate-400 font-bold uppercase hover:text-indigo-600 transition-colors flex items-center gap-1"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(p.code);
                                }}
                              >
                                كود: #{p.code} <Copy size={8}/>
                              </p>
                            </div>
                          </div>
                          <span className="px-2 py-0.5 bg-rose-50 text-rose-600 text-[9px] font-black rounded-lg">رصيد: {p.stock}</span>
                        </div>
                      ))
                    )}
                  </div>
                  {lowStockItems.length > 0 && (
                    <button onClick={() => { setView('inventory'); setShowNotifications(false); }} className="w-full py-3 bg-indigo-600 text-white font-black text-[10px] hover:bg-indigo-700">عرض المخزن بالكامل</button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-3 pb-36 md:p-8 md:pb-8 scrollbar-hide">{children}</div>
        <nav className="md:hidden fixed bottom-3 inset-x-3 z-50 no-print">
          <div className="relative bg-white rounded-[26px] border border-slate-100 shadow-[0_10px_30px_-6px_rgba(30,27,75,0.25)] px-1 pt-1 pb-[max(14px,env(safe-area-inset-bottom))] flex items-end justify-around">
            {mobileNav.map(item => {
              const Icon = item.icon; const active = currentView === item.id;
              return (
                <button key={item.id} onClick={() => (item.id as string) === 'more' ? openSidebar() : setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="relative flex-1 flex flex-col items-center justify-end pb-0.5 min-h-[58px]">
                  <span className={`flex items-center justify-center rounded-full transition-all duration-300 ${active
                    ? 'w-[52px] h-[52px] -mt-7 mb-1 bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-[5px] ring-white'
                    : 'w-11 h-11 text-slate-400'}`}>
                    <Icon size={active ? 24 : 22} strokeWidth={active ? 2.4 : 2}/>
                  </span>
                  <span className={`text-[9px] leading-tight mt-1 mb-0.5 transition-colors ${active ? 'font-black text-indigo-600' : 'font-bold text-slate-400'}`}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </main>
    </div>
  );
};

export default Layout;
