import { useState, useRef, useCallback } from "react";

const DEFAULT_BALANCE = 12483.57;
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

type Tx = { id: number; name: string; sub: string; amount: number; date: string; icon: string; color: string };

const TRANSACTIONS: Tx[] = [
  { id: 1, name: "Direct Deposit", sub: "Payroll · Northgate Capital", amount: 5800.00, date: "Today", icon: "🏦", color: "#dcfce7" },
  { id: 2, name: "Apple iCloud+", sub: "Subscription", amount: -2.99, date: "Yesterday", icon: "☁️", color: "#f3f4f6" },
  { id: 3, name: "Whole Foods Market", sub: "Grocery · Austin, TX", amount: -94.17, date: "Jun 13", icon: "🛒", color: "#fef9c3" },
  { id: 4, name: "Zelle Transfer", sub: "From: Marcus W.", amount: 350.00, date: "Jun 13", icon: "💸", color: "#dcfce7" },
  { id: 5, name: "Tesla Supercharger", sub: "Electric · Dallas, TX", amount: -18.40, date: "Jun 12", icon: "⚡", color: "#ede9fe" },
  { id: 6, name: "Spotify Premium", sub: "Subscription", amount: -9.99, date: "Jun 11", icon: "🎵", color: "#f3f4f6" },
  { id: 7, name: "Delta Air Lines", sub: "Flight DL‑204 · ATL→LAX", amount: -419.00, date: "Jun 10", icon: "✈️", color: "#dbeafe" },
  { id: 8, name: "Nobu Restaurant", sub: "Dining · Houston, TX", amount: -187.50, date: "Jun 9", icon: "🍣", color: "#fce7f3" },
  { id: 9, name: "Amazon Prime", sub: "Online Purchase", amount: -67.99, date: "Jun 8", icon: "📦", color: "#fef9c3" },
  { id: 10, name: "Interest Earned", sub: "High-Yield Savings", amount: 14.23, date: "Jun 7", icon: "📈", color: "#dcfce7" },
];

type Tab = "home" | "cards" | "activity" | "profile";

export default function App() {
  const [balance, setBalance] = useState(loadBalance);
  const [modalOpen, setModalOpen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [tapCount, setTapCount] = useState(0);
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
      tapTimer.current = setTimeout(() => setTapCount(0), TAP_RESET_MS);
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
    setTapCount(0);
  };

  const handleCancel = () => {
    setModalOpen(false);
    setTapCount(0);
  };

  return (
    <div className="min-h-screen bg-[#f2f4f8] flex flex-col items-center">
      <div className="w-full max-w-sm min-h-screen flex flex-col relative overflow-hidden bg-[#f2f4f8]">

        {/* App Header */}
        <div className="flex justify-between items-center px-5 pt-5 pb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center shadow-md">
              <span className="text-white font-black text-xs tracking-tight">F</span>
            </div>
            <span className="text-[22px] font-black text-gray-900 tracking-tight">Frauds</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
            </button>
            <button className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center relative">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-[1.5px] border-white"/>
            </button>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-md">
              JR
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pb-24 px-5 space-y-4 pt-2">

          {/* Greeting */}
          <div>
            <p className="text-sm text-gray-500">Good morning, <span className="font-semibold text-gray-700">Jake</span> 👋</p>
          </div>

          {/* Balance Card */}
          <div
            className="rounded-3xl p-6 shadow-2xl relative overflow-hidden select-none"
            style={{ background: "linear-gradient(145deg, #3730a3 0%, #4f46e5 45%, #7c3aed 100%)" }}
          >
            {/* Decorative circles */}
            <div className="absolute -top-8 -right-8 w-36 h-36 rounded-full opacity-20" style={{ background: "radial-gradient(circle, #a78bfa, transparent)" }} />
            <div className="absolute -bottom-10 -left-6 w-40 h-40 rounded-full opacity-15" style={{ background: "radial-gradient(circle, #818cf8, transparent)" }} />

            <div className="relative">
              <div className="flex justify-between items-start mb-1">
                <p className="text-indigo-200 text-[11px] font-semibold tracking-widest uppercase">Total Balance</p>
                <button
                  onClick={() => setBalanceVisible(v => !v)}
                  className="rounded-full p-1.5 bg-white/10 hover:bg-white/20 transition-colors"
                >
                  {balanceVisible ? (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  ) : (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  )}
                </button>
              </div>

              <button
                onClick={handleBalanceTap}
                className="text-left w-full active:scale-[0.98] transition-transform mt-1 mb-5"
              >
                {balanceVisible ? (
                  <span className="text-[42px] font-black text-white leading-none tracking-tight">
                    ${fmt(balance)}
                  </span>
                ) : (
                  <span className="text-[42px] font-black text-white leading-none tracking-tight">
                    $••,•••.••
                  </span>
                )}
              </button>

              <div className="flex justify-between items-end">
                <div>
                  <p className="text-indigo-300 text-[10px] font-medium mb-0.5">CARD HOLDER</p>
                  <p className="text-white font-semibold text-sm tracking-wide">Jake Ryan</p>
                </div>
                <div className="text-right">
                  <p className="text-indigo-300 text-[10px] font-medium mb-0.5">CARD NUMBER</p>
                  <p className="text-white font-mono text-sm tracking-widest">•••• 4821</p>
                </div>
              </div>

              <div className="flex justify-between items-center mt-4 pt-4 border-t border-white/10">
                <div>
                  <p className="text-indigo-300 text-[10px] font-medium mb-0.5">EXPIRES</p>
                  <p className="text-white text-sm font-semibold">09/29</p>
                </div>
                <div className="flex items-center">
                  <div className="w-8 h-8 rounded-full bg-red-500/90" />
                  <div className="w-8 h-8 rounded-full bg-yellow-400/90 -ml-3" />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-4 gap-2.5">
            {[
              { label: "Send", icon: "↗", bg: "#ede9fe", fg: "#6d28d9" },
              { label: "Receive", icon: "↙", bg: "#dcfce7", fg: "#15803d" },
              { label: "Pay", icon: "⚡", bg: "#fef9c3", fg: "#a16207" },
              { label: "Top Up", icon: "+", bg: "#dbeafe", fg: "#1d4ed8" },
            ].map(a => (
              <button key={a.label} className="flex flex-col items-center gap-2 bg-white rounded-2xl py-3.5 px-1 shadow-sm active:scale-95 transition-transform">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-xl font-bold" style={{ background: a.bg, color: a.fg }}>
                  {a.icon}
                </div>
                <span className="text-[11px] font-semibold text-gray-600">{a.label}</span>
              </button>
            ))}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5">
                    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
                  </svg>
                </div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Income</span>
              </div>
              <p className="text-[22px] font-black text-gray-900 leading-none">$6,164</p>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="text-xs font-semibold text-green-600">↑ 18%</span>
                <span className="text-xs text-gray-400">vs last month</span>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.5">
                    <polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>
                  </svg>
                </div>
                <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Spent</span>
              </div>
              <p className="text-[22px] font-black text-gray-900 leading-none">$800</p>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="text-xs font-semibold text-red-500">↓ 4%</span>
                <span className="text-xs text-gray-400">vs last month</span>
              </div>
            </div>
          </div>

          {/* Savings Card */}
          <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-50 flex items-center justify-center text-xl">🏆</div>
              <div>
                <p className="text-sm font-bold text-gray-800">Savings Goal</p>
                <p className="text-xs text-gray-400">Dream Vacation · $10,000</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-black text-gray-900">68%</p>
              <div className="w-16 h-1.5 bg-gray-100 rounded-full mt-1 overflow-hidden">
                <div className="h-full w-[68%] bg-amber-400 rounded-full" />
              </div>
            </div>
          </div>

          {/* Transactions */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-base font-black text-gray-900">Transactions</h2>
              <button className="text-xs font-bold text-violet-600 bg-violet-50 px-3 py-1 rounded-full active:opacity-60">See all</button>
            </div>
            <div className="space-y-2">
              {TRANSACTIONS.map(tx => (
                <div key={tx.id} className="bg-white rounded-2xl px-4 py-3.5 shadow-sm flex items-center gap-3 active:scale-[0.99] transition-transform">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-[22px] flex-shrink-0"
                    style={{ background: tx.color }}
                  >
                    {tx.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-800 truncate">{tx.name}</p>
                    <p className="text-xs text-gray-400 truncate">{tx.sub}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-sm font-black ${tx.amount > 0 ? "text-green-600" : "text-gray-800"}`}>
                      {tx.amount > 0 ? "+" : "−"}${fmt(Math.abs(tx.amount))}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{tx.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm border-t border-gray-100 flex justify-around items-center px-2 pt-2 pb-5 shadow-2xl">
          {[
            {
              id: "home" as Tab, label: "Home",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "#6d28d9" : "none"} stroke={active ? "#6d28d9" : "#9ca3af"} strokeWidth="2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
              )
            },
            {
              id: "cards" as Tab, label: "Cards",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "#6d28d9" : "none"} stroke={active ? "#6d28d9" : "#9ca3af"} strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2"/>
                  <line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
              )
            },
            {
              id: "activity" as Tab, label: "Activity",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? "#6d28d9" : "#9ca3af"} strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              )
            },
            {
              id: "profile" as Tab, label: "Profile",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "#6d28d9" : "none"} stroke={active ? "#6d28d9" : "#9ca3af"} strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  <circle cx="12" cy="7" r="4"/>
                </svg>
              )
            },
          ].map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex flex-col items-center gap-1 px-4 py-1 rounded-xl transition-all"
              >
                {tab.icon(active)}
                <span className={`text-[10px] font-bold ${active ? "text-violet-700" : "text-gray-400"}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Edit Balance Modal */}
        {modalOpen && (
          <div className="absolute inset-0 bg-black/60 flex items-end justify-center z-50" onClick={handleCancel}>
            <div
              className="bg-white w-full rounded-t-3xl p-6 pb-10 shadow-2xl"
              style={{ animation: "slideUp 0.3s cubic-bezier(0.32, 0.72, 0, 1) both" }}
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-200 rounded-full mx-auto mb-6" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-2xl bg-violet-100 flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6d28d9" strokeWidth="2.2">
                    <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-black text-gray-900">Edit Balance</h3>
                  <p className="text-xs text-gray-400">Saved locally on this device</p>
                </div>
              </div>
              <div className="relative mb-5">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-gray-400">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={inputVal}
                  onChange={e => setInputVal(e.target.value)}
                  className="w-full border-2 border-violet-200 rounded-2xl px-4 pl-10 py-4 text-3xl font-black text-gray-900 focus:outline-none focus:border-violet-500 transition-colors bg-gray-50"
                  autoFocus
                  onFocus={e => e.target.select()}
                  placeholder="0.00"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={handleCancel} className="flex-1 py-4 rounded-2xl bg-gray-100 text-gray-600 font-bold text-sm active:scale-95 transition-transform">
                  Cancel
                </button>
                <button onClick={handleSave} className="flex-1 py-4 rounded-2xl text-white font-bold text-sm active:scale-95 transition-transform shadow-lg" style={{ background: "linear-gradient(135deg, #6d28d9, #4f46e5)" }}>
                  Save Balance
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
