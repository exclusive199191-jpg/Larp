import { useState, useRef, useCallback } from "react";

const DEFAULT_BALANCE = 19847109.65;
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

function fmtWhole(n: number) {
  const [whole, dec] = n.toFixed(2).split(".");
  return { whole: parseInt(whole).toLocaleString("en-US"), dec };
}

function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type Tab = "home" | "swap" | "earn" | "card";
type AssetTab = "Assets" | "Accounts";

const ASSETS = [
  { name: "Ethereum", ticker: "ETH", amount: "7,448.8823", value: 17227700.49, change: -1.58, color: "#627EEA", symbol: "Ξ" },
  { name: "Bitcoin", ticker: "BTC", amount: "24.6162", value: 1998638.51, change: -0.03, color: "#F7931A", symbol: "₿" },
  { name: "Solana", ticker: "SOL", amount: "8,210.44", value: 1482392.40, change: +4.21, color: "#9945FF", symbol: "◎" },
  { name: "USDC", ticker: "USDC", amount: "138,378.25", value: 138378.25, change: 0.0, color: "#2775CA", symbol: "$" },
];

const MARKET = [
  { label: "Mood", sub: "Neutral", score: 49, color: "#f59e0b" },
  { name: "TEL", change: +22.36, color: "#38bdf8" },
  { name: "CRO", change: +7.52, color: "#6366f1" },
  { name: "INJ", change: +7.09, color: "#8b5cf6" },
  { name: "AVAX", change: +5.44, color: "#ef4444" },
];

export default function App() {
  const [balance, setBalance] = useState(loadBalance);
  const [modalOpen, setModalOpen] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [assetTab, setAssetTab] = useState<AssetTab>("Assets");
  const [tapCount, setTapCount] = useState(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBalanceTap = useCallback(() => {
    setTapCount(prev => {
      const next = prev + 1;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      if (next >= TAP_COUNT_NEEDED) {
        setInputVal(balance.toFixed(2));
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

  const { whole, dec } = fmtWhole(balance);

  return (
    <div className="min-h-screen bg-black flex flex-col items-center">
      <div className="w-full max-w-sm min-h-screen flex flex-col relative overflow-hidden bg-black">

        {/* Top Icons */}
        <div className="flex justify-between items-center px-5 pt-6 pb-2">
          <button className="w-10 h-10 rounded-2xl bg-[#1a1a1a] flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </button>
          <div className="flex items-center gap-3">
            <button className="w-10 h-10 rounded-2xl bg-[#1a1a1a] flex items-center justify-center">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
              </svg>
            </button>
            <button className="w-10 h-10 rounded-2xl bg-[#1a1a1a] flex items-center justify-center relative">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-red-500 rounded-full"/>
            </button>
            <button className="w-10 h-10 rounded-2xl bg-[#1a1a1a] flex items-center justify-center">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pb-24">

          {/* Balance Hero */}
          <div className="px-5 pt-6 pb-4 text-center relative">
            {/* Radial glow */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div style={{ width: 300, height: 200, background: "radial-gradient(ellipse at center, rgba(120,80,255,0.18) 0%, transparent 70%)", borderRadius: "50%" }} />
            </div>

            <button
              onClick={handleBalanceTap}
              className="inline-block text-left relative select-none active:opacity-80 transition-opacity"
            >
              {balanceVisible ? (
                <div className="flex items-start justify-center gap-0">
                  <span className="text-[13px] font-bold text-white mt-3 mr-0.5">$</span>
                  <span className="text-[52px] font-black text-white leading-none tracking-tight">{whole}</span>
                  <span className="text-[28px] font-black text-gray-400 leading-none mt-2">.{dec}</span>
                </div>
              ) : (
                <div className="flex items-center justify-center">
                  <span className="text-[52px] font-black text-white leading-none tracking-tight">$••••••••</span>
                </div>
              )}
            </button>

            <div className="flex items-center justify-center gap-2 mt-3">
              <div className="flex items-center gap-1.5 bg-[#1e1e1e] border border-[#2a2a2a] rounded-full px-3 py-1.5">
                <span className="text-red-400 text-xs font-bold">-1.35%</span>
                <span className="text-gray-500 text-xs">•</span>
                <span className="text-gray-400 text-xs font-medium">Today</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#777" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </div>
              <button
                onClick={() => setBalanceVisible(v => !v)}
                className="w-7 h-7 rounded-full bg-[#1e1e1e] flex items-center justify-center border border-[#2a2a2a]"
              >
                {balanceVisible ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#777" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                ) : (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#777" strokeWidth="2">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-3 gap-3 px-5 mb-5">
            {[
              { label: "Transfer", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/></svg> },
              { label: "Swap", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg> },
              { label: "Buy", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> },
            ].map(a => (
              <button key={a.label} className="flex flex-col items-center gap-2 bg-[#141414] border border-[#252525] rounded-2xl py-4 active:scale-95 transition-transform">
                <div className="text-white">{a.icon}</div>
                <span className="text-xs font-semibold text-gray-300">{a.label}</span>
              </button>
            ))}
          </div>

          {/* Explore Market */}
          <div className="px-5 mb-2">
            <div className="flex items-center gap-1.5 mb-3">
              <h2 className="text-base font-bold text-white">Explore the market</h2>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2.5">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
              {/* Mood card */}
              <div className="flex-shrink-0 bg-[#141414] border border-[#252525] rounded-2xl p-3 w-[90px]">
                <div className="relative mb-2">
                  <svg width="50" height="32" viewBox="0 0 50 32">
                    <path d="M5 27 A 20 20 0 0 1 45 27" fill="none" stroke="#222" strokeWidth="5" strokeLinecap="round"/>
                    <path d="M5 27 A 20 20 0 0 1 45 27" fill="none" stroke="#f59e0b" strokeWidth="5" strokeLinecap="round" strokeDasharray="63" strokeDashoffset="31"/>
                    <text x="25" y="26" textAnchor="middle" fill="white" fontSize="11" fontWeight="bold">49</text>
                  </svg>
                </div>
                <p className="text-white text-xs font-bold">Mood</p>
                <p className="text-gray-500 text-[10px]">Neutral</p>
              </div>
              {/* Token cards */}
              {[
                { name: "TEL", change: +22.36, color: "#38bdf8", emoji: "T" },
                { name: "CRO", change: +7.52, color: "#6366f1", emoji: "C" },
                { name: "INJ", change: +7.09, color: "#a855f7", emoji: "I" },
                { name: "AVAX", change: +5.44, color: "#ef4444", emoji: "A" },
              ].map(t => (
                <div key={t.name} className="flex-shrink-0 bg-[#141414] border border-[#252525] rounded-2xl p-3 w-[90px]">
                  <div className="w-9 h-9 rounded-xl mb-2 flex items-center justify-center font-black text-white text-sm" style={{ background: t.color }}>
                    {t.emoji}
                  </div>
                  <p className="text-white text-xs font-bold">{t.name}</p>
                  <p className="text-[10px] font-semibold" style={{ color: t.change > 0 ? "#4ade80" : "#f87171" }}>
                    {t.change > 0 ? "+" : ""}{t.change.toFixed(2)}%
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Assets / Accounts Tab */}
          <div className="px-5 mt-5">
            <div className="flex bg-[#111] rounded-2xl p-1 mb-4">
              {(["Assets", "Accounts"] as AssetTab[]).map(t => (
                <button
                  key={t}
                  onClick={() => setAssetTab(t)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${assetTab === t ? "bg-[#1e1e1e] text-white shadow" : "text-gray-500"}`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="space-y-px">
              {ASSETS.map((a, i) => (
                <div key={a.ticker} className={`flex items-center gap-3.5 py-4 ${i < ASSETS.length - 1 ? "border-b border-[#1a1a1a]" : ""}`}>
                  <div className="w-11 h-11 rounded-full flex items-center justify-center font-black text-white text-lg flex-shrink-0" style={{ background: a.color }}>
                    {a.symbol}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-bold text-sm">{a.name}</p>
                    <p className="text-gray-500 text-xs">{a.amount} {a.ticker}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-white font-bold text-sm">${fmt(a.value)}</p>
                    <p className={`text-xs font-semibold ${a.change > 0 ? "text-green-400" : a.change < 0 ? "text-red-400" : "text-gray-500"}`}>
                      {a.change > 0 ? "↗" : a.change < 0 ? "↘" : "→"} {a.change > 0 ? "+" : ""}{a.change.toFixed(2)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="absolute bottom-0 left-0 right-0 bg-[#0d0d0d] border-t border-[#1e1e1e] flex justify-around items-center px-2 pt-3 pb-6">
          {[
            {
              id: "home" as Tab, label: "Home",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "white" : "none"} stroke={active ? "white" : "#555"} strokeWidth="2">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
              )
            },
            {
              id: "swap" as Tab, label: "Swap",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? "white" : "#555"} strokeWidth="2">
                  <polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/>
                  <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/>
                </svg>
              )
            },
            {
              id: "earn" as Tab, label: "Earn",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? "white" : "#555"} strokeWidth="2">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              )
            },
            {
              id: "card" as Tab, label: "Card",
              icon: (active: boolean) => (
                <svg width="22" height="22" viewBox="0 0 24 24" fill={active ? "white" : "none"} stroke={active ? "white" : "#555"} strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2"/>
                  <line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
              )
            },
          ].map(tab => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="flex flex-col items-center gap-1.5 px-4 py-1"
              >
                {tab.icon(active)}
                <span className={`text-[10px] font-bold ${active ? "text-white" : "text-[#555]"}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Edit Balance Modal */}
        {modalOpen && (
          <div className="absolute inset-0 bg-black/70 flex items-end justify-center z-50" onClick={handleCancel}>
            <div
              className="bg-[#111] border border-[#252525] w-full rounded-t-3xl p-6 pb-10 shadow-2xl"
              style={{ animation: "slideUp 0.3s cubic-bezier(0.32, 0.72, 0, 1) both" }}
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-[#333] rounded-full mx-auto mb-6" />
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] flex items-center justify-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#aaa" strokeWidth="2.2">
                    <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Edit Balance</h3>
                  <p className="text-xs text-gray-500">Saved locally on this device</p>
                </div>
              </div>
              <div className="relative mb-5">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-black text-gray-500">$</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={inputVal}
                  onChange={e => setInputVal(e.target.value)}
                  className="w-full border border-[#2a2a2a] rounded-2xl px-4 pl-10 py-4 text-3xl font-black text-white focus:outline-none focus:border-[#555] transition-colors bg-[#1a1a1a]"
                  autoFocus
                  onFocus={e => e.target.select()}
                  placeholder="0.00"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={handleCancel} className="flex-1 py-4 rounded-2xl bg-[#1e1e1e] border border-[#2a2a2a] text-gray-300 font-bold text-sm active:scale-95 transition-transform">
                  Cancel
                </button>
                <button onClick={handleSave} className="flex-1 py-4 rounded-2xl bg-white text-black font-bold text-sm active:scale-95 transition-transform">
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
