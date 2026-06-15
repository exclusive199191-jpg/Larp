import { useState, useRef, useCallback } from "react";

const DEFAULT_BALANCE = 4827.63;
const STORAGE_KEY = "larpz_bal";
const TAP_COUNT_NEEDED = 7;
const TAP_RESET_MS = 1800;

function loadBalance(): number {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return parseFloat(s);
  } catch {}
  return DEFAULT_BALANCE;
}

function saveBalance(val: number) {
  try { localStorage.setItem(STORAGE_KEY, String(val)); } catch {}
}

function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type Tx = { id: number; name: string; sub: string; amount: number; date: string; icon: string; };

const TRANSACTIONS: Tx[] = [
  { id: 1, name: "Direct Deposit", sub: "Payroll · Acme Inc.", amount: 2400.00, date: "Jun 14", icon: "💼" },
  { id: 2, name: "Netflix", sub: "Subscription", amount: -15.99, date: "Jun 13", icon: "🎬" },
  { id: 3, name: "Whole Foods", sub: "Grocery", amount: -67.42, date: "Jun 12", icon: "🛒" },
  { id: 4, name: "Venmo", sub: "Transfer from Jake R.", amount: 120.00, date: "Jun 11", icon: "💸" },
  { id: 5, name: "Spotify", sub: "Subscription", amount: -9.99, date: "Jun 10", icon: "🎵" },
  { id: 6, name: "Shell Gas", sub: "Fuel", amount: -52.18, date: "Jun 9", icon: "⛽" },
  { id: 7, name: "Amazon", sub: "Online Purchase", amount: -34.99, date: "Jun 8", icon: "📦" },
  { id: 8, name: "Chipotle", sub: "Restaurant", amount: -13.47, date: "Jun 7", icon: "🌯" },
];

export default function App() {
  const [balance, setBalance] = useState(loadBalance);
  const [modalOpen, setModalOpen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<"home" | "cards" | "activity" | "profile">("home");
  const [tapCount, setTapCount] = useState(0);
  const [shakeHint, setShakeHint] = useState(false);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBalanceTap = useCallback(() => {
    setTapCount(prev => {
      const next = prev + 1;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      if (next >= TAP_COUNT_NEEDED) {
        setInputVal(fmt(balance));
        setModalOpen(true);
        tapTimer.current = null;
        return 0;
      }
      if (next >= 4) setShakeHint(true);
      tapTimer.current = setTimeout(() => {
        setTapCount(0);
        setShakeHint(false);
      }, TAP_RESET_MS);
      return next;
    });
  }, [balance]);

  const handleSave = () => {
    const cleaned = inputVal.replace(/[^0-9.]/g, "");
    const num = parseFloat(cleaned);
    if (!isNaN(num) && num >= 0) {
      setBalance(num);
      saveBalance(num);
    }
    setModalOpen(false);
    setShakeHint(false);
  };

  const handleCancel = () => {
    setModalOpen(false);
    setShakeHint(false);
    setTapCount(0);
  };

  return (
    <div className="min-h-screen bg-[#f0f4fa] flex flex-col items-center justify-start">
      <div className="w-full max-w-sm min-h-screen flex flex-col bg-[#f0f4fa] relative overflow-hidden">

        {/* Status Bar */}
        <div className="flex justify-between items-center px-6 pt-3 pb-1">
          <span className="text-xs font-semibold text-gray-500 tracking-wide">9:41</span>
          <div className="flex items-center gap-1.5">
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" className="text-gray-600">
              <rect x="0" y="4" width="3" height="8" rx="0.5" fill="currentColor" opacity="0.3"/>
              <rect x="4.5" y="2.5" width="3" height="9.5" rx="0.5" fill="currentColor" opacity="0.6"/>
              <rect x="9" y="0.5" width="3" height="11.5" rx="0.5" fill="currentColor"/>
              <rect x="14" y="3" width="2" height="6" rx="1" stroke="currentColor" strokeWidth="0.8" fill="none"/>
              <rect x="14.4" y="4.5" width="1.2" height="3" rx="0.3" fill="currentColor"/>
            </svg>
            <svg width="16" height="12" viewBox="0 0 16 12" fill="none" className="text-gray-600">
              <path d="M8 2C5.5 2 3.3 3.1 1.8 4.8L0.5 3.5C2.3 1.4 4.9 0 8 0C11.1 0 13.7 1.4 15.5 3.5L14.2 4.8C12.7 3.1 10.5 2 8 2Z" fill="currentColor" opacity="0.3"/>
              <path d="M8 5C6.3 5 4.8 5.7 3.7 6.9L2.4 5.6C3.8 4.1 5.8 3 8 3C10.2 3 12.2 4.1 13.6 5.6L12.3 6.9C11.2 5.7 9.7 5 8 5Z" fill="currentColor" opacity="0.6"/>
              <path d="M8 8C7 8 6.2 8.4 5.6 9L8 11.5L10.4 9C9.8 8.4 9 8 8 8Z" fill="currentColor"/>
            </svg>
            <svg width="25" height="12" viewBox="0 0 25 12" fill="none" className="text-gray-600">
              <rect x="0.5" y="0.5" width="21" height="11" rx="3.5" stroke="currentColor" strokeOpacity="0.35"/>
              <rect x="2" y="2" width="17" height="8" rx="2" fill="currentColor"/>
              <path d="M23 4.5V7.5C23.8 7.2 24.5 6.7 24.5 6C24.5 5.3 23.8 4.8 23 4.5Z" fill="currentColor" opacity="0.4"/>
            </svg>
          </div>
        </div>

        {/* Header */}
        <div className="flex justify-between items-center px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
              JR
            </div>
            <div>
              <p className="text-xs text-gray-500 leading-none">Good morning,</p>
              <p className="text-sm font-semibold text-gray-800 leading-tight">Jake Ryan</p>
            </div>
          </div>
          <button className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center relative">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-600">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white"/>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto pb-24 px-5 space-y-4">

          {/* Main Card */}
          <div className="card-gradient rounded-3xl p-5 shadow-xl relative overflow-hidden slide-up">
            <div className="shimmer absolute inset-0 rounded-3xl" />
            <div className="relative">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <p className="text-blue-200 text-xs font-medium tracking-widest uppercase mb-1">Total Balance</p>
                  <button
                    onClick={handleBalanceTap}
                    className={`text-left select-none transition-transform active:scale-95 ${shakeHint ? "animate-pulse" : ""}`}
                    aria-label="Balance"
                  >
                    {balanceVisible ? (
                      <span className="text-4xl font-bold text-white tracking-tight">
                        ${fmt(balance)}
                      </span>
                    ) : (
                      <span className="text-4xl font-bold text-white tracking-tight">
                        $••••••
                      </span>
                    )}
                  </button>
                </div>
                <button
                  onClick={() => setBalanceVisible(v => !v)}
                  className="glass rounded-full p-2 mt-1"
                >
                  {balanceVisible ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  )}
                </button>
              </div>

              {/* Card Number */}
              <div className="flex justify-between items-center">
                <p className="text-blue-200 text-sm font-mono tracking-widest">•••• •••• •••• 4821</p>
                <div className="flex items-center gap-1">
                  <div className="w-6 h-6 rounded-full bg-red-500 opacity-90" />
                  <div className="w-6 h-6 rounded-full bg-yellow-400 opacity-90 -ml-2" />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-4 gap-2 slide-up" style={{ animationDelay: "0.05s" }}>
            {[
              { label: "Send", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> },
              { label: "Receive", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> },
              { label: "Pay", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg> },
              { label: "More", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg> },
            ].map(a => (
              <button key={a.label} className="flex flex-col items-center gap-1.5 bg-white rounded-2xl py-3 px-1 shadow-sm active:scale-95 transition-transform">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                  {a.icon}
                </div>
                <span className="text-xs font-medium text-gray-600">{a.label}</span>
              </button>
            ))}
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-2 gap-3 slide-up" style={{ animationDelay: "0.1s" }}>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full bg-green-50 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
                </div>
                <span className="text-xs text-gray-500 font-medium">Income</span>
              </div>
              <p className="text-lg font-bold text-gray-800">$2,520.00</p>
              <p className="text-xs text-green-600 font-medium mt-0.5">+12% this month</p>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-7 h-7 rounded-full bg-red-50 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5"><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>
                </div>
                <span className="text-xs text-gray-500 font-medium">Expenses</span>
              </div>
              <p className="text-lg font-bold text-gray-800">$194.04</p>
              <p className="text-xs text-red-500 font-medium mt-0.5">-3% this month</p>
            </div>
          </div>

          {/* Transactions */}
          <div className="slide-up" style={{ animationDelay: "0.15s" }}>
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-sm font-bold text-gray-800">Recent Transactions</h2>
              <button className="text-xs font-semibold text-blue-600 active:opacity-60">See all</button>
            </div>
            <div className="space-y-2">
              {TRANSACTIONS.map(tx => (
                <div key={tx.id} className="bg-white rounded-2xl px-4 py-3 shadow-sm flex items-center gap-3 active:scale-[0.99] transition-transform">
                  <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-lg flex-shrink-0 shadow-sm">
                    {tx.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">{tx.name}</p>
                    <p className="text-xs text-gray-400">{tx.sub} · {tx.date}</p>
                  </div>
                  <span className={`text-sm font-bold flex-shrink-0 ${tx.amount > 0 ? "text-green-600" : "text-gray-700"}`}>
                    {tx.amount > 0 ? "+" : ""}${fmt(Math.abs(tx.amount))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 flex justify-around items-center px-2 py-3 pb-safe shadow-lg">
          {[
            { id: "home" as const, label: "Home", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> },
            { id: "cards" as const, label: "Cards", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg> },
            { id: "activity" as const, label: "Activity", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> },
            { id: "profile" as const, label: "Profile", icon: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center gap-1 px-4 py-1 rounded-xl transition-colors ${activeTab === tab.id ? "text-blue-600" : "text-gray-400"}`}
            >
              {tab.icon}
              <span className="text-[10px] font-semibold">{tab.label}</span>
              {activeTab === tab.id && <span className="w-1 h-1 rounded-full bg-blue-600 -mt-0.5" />}
            </button>
          ))}
        </div>

        {/* Edit Balance Modal */}
        {modalOpen && (
          <div className="absolute inset-0 bg-black/50 flex items-end justify-center z-50 fade-in" onClick={handleCancel}>
            <div
              className="bg-white w-full rounded-t-3xl p-6 pb-10 slide-up shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-6" />
              <h3 className="text-lg font-bold text-gray-800 mb-1">Edit Balance</h3>
              <p className="text-sm text-gray-400 mb-5">Enter your new balance amount.</p>
              <div className="relative mb-5">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-gray-500">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={inputVal}
                  onChange={e => setInputVal(e.target.value)}
                  className="w-full border-2 border-blue-200 rounded-2xl px-4 pl-9 py-4 text-2xl font-bold text-gray-800 focus:outline-none focus:border-blue-500 transition-colors"
                  autoFocus
                  onFocus={e => e.target.select()}
                  placeholder="0.00"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={handleCancel} className="flex-1 py-3.5 rounded-2xl bg-gray-100 text-gray-600 font-semibold text-sm active:scale-95 transition-transform">
                  Cancel
                </button>
                <button onClick={handleSave} className="flex-1 py-3.5 rounded-2xl bg-blue-600 text-white font-semibold text-sm active:scale-95 transition-transform shadow-md">
                  Save
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
