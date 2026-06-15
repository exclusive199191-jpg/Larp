import { useState, useRef, useCallback, useEffect } from "react";

// ── Config ───────────────────────────────────────────────────────────────────
const DEFAULT_BALANCE = 19847109.65;
const STORAGE_KEY = "larpz_bal_v2";
const TAP_COUNT_NEEDED = 7;
const TAP_RESET_MS = 1800;

function loadBalance(): number {
  try { const s = localStorage.getItem(STORAGE_KEY); if (s) return parseFloat(s); } catch {}
  return DEFAULT_BALANCE;
}
function saveBalance(val: number) {
  try { localStorage.setItem(STORAGE_KEY, String(val)); } catch {}
}
function fmt(n: number, dec = 2) {
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function fmtWhole(n: number) {
  const [whole, dec] = n.toFixed(2).split(".");
  return { whole: parseInt(whole).toLocaleString("en-US"), dec };
}
function shortAddr(addr: string) {
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Screen = "home" | "activity" | "earn" | "card";
type Modal = null | "send" | "receive" | "swap" | "buy" | "asset" | "notifications" | "editBalance";
type SendStep = "asset" | "details" | "confirm" | "processing" | "success";
type SwapStep = "config" | "confirm" | "processing" | "success";

// ── Data ──────────────────────────────────────────────────────────────────────
const WALLET_ADDRESS = "0x3fA8...b4Cd";
const WALLET_FULL = "0x3fA8e61D942b4Cd7f09a1D88C02e43A5bF1c9D2";

interface Asset {
  id: string; name: string; ticker: string; amount: string; value: number;
  change: number; color: string; color2: string; price: number;
}

const ASSETS: Asset[] = [
  { id: "eth", name: "Ethereum", ticker: "ETH", amount: "7,448.8823", value: 17227700.49, change: -1.58, color: "#6366f1", color2: "#818cf8", price: 2312.44 },
  { id: "btc", name: "Bitcoin", ticker: "BTC", amount: "24.6162", value: 1998638.51, change: -0.03, color: "#f59e0b", color2: "#fbbf24", price: 64205.10 },
  { id: "sol", name: "Solana", ticker: "SOL", amount: "8,210.44", value: 1482392.40, change: +4.21, color: "#a855f7", color2: "#c084fc", price: 180.55 },
  { id: "usdc", name: "USD Coin", ticker: "USDC", amount: "138,378.25", value: 138378.25, change: +0.01, color: "#2775CA", color2: "#60a5fa", price: 1.00 },
];

const MARKET_TOKENS = [
  { name: "TEL", change: +22.36, color: "#38bdf8", letter: "T" },
  { name: "CRO", change: +7.52, color: "#6366f1", letter: "C" },
  { name: "INJ", change: +7.09, color: "#a855f7", letter: "I" },
  { name: "AVAX", change: +5.44, color: "#ef4444", letter: "A" },
  { name: "MATIC", change: +3.18, color: "#8b5cf6", letter: "M" },
];

const NOTIFICATIONS = [
  { id: 1, title: "Transaction Confirmed", body: "Your ETH transfer of 0.2731 ETH has been confirmed.", time: "2m ago", icon: "✅" },
  { id: 2, title: "Price Alert", body: "Bitcoin is up 3.74% in the last hour.", time: "18m ago", icon: "📈" },
  { id: 3, title: "Swap Complete", body: "Swapped 847.19 USDC → 0.3661 ETH successfully.", time: "1h ago", icon: "🔄" },
  { id: 4, title: "Security Notice", body: "New device login detected. Was this you?", time: "3h ago", icon: "🔐" },
  { id: 5, title: "Staking Reward", body: "You earned 0.0038 ETH in staking rewards.", time: "5h ago", icon: "💎" },
  { id: 6, title: "Deposit Received", body: "Received 2.7314 ETH from 0x9aB3...f12E", time: "Yesterday", icon: "⬇️" },
];

const TX_HISTORY = [
  { id: 1, type: "Received", asset: "ETH", amount: "+2.7314", usd: "+$6,318.47", from: "0x9aB3...f12E", date: "Today, 2:14 PM", icon: "↙", color: "#4ade80" },
  { id: 2, type: "Sent", asset: "USDC", amount: "-847.19", usd: "-$847.19", from: "0xD4a7...88Bc", date: "Today, 9:41 AM", icon: "↗", color: "#f87171" },
  { id: 3, type: "Swapped", asset: "BTC → ETH", amount: "0.0483 BTC", usd: "-$3,101.09", from: "Internal", date: "Yesterday, 6:20 PM", icon: "⇄", color: "#a78bfa" },
  { id: 4, type: "Received", asset: "SOL", amount: "+163.47", usd: "+$29,514.89", from: "0xE21F...9aB1", date: "Jun 13, 4:05 PM", icon: "↙", color: "#4ade80" },
  { id: 5, type: "Sent", asset: "ETH", amount: "-0.2731", usd: "-$631.83", from: "0x3Cc1...0042", date: "Jun 12, 11:30 AM", icon: "↗", color: "#f87171" },
  { id: 6, type: "Staking Reward", asset: "ETH", amount: "+0.0038", usd: "+$8.79", from: "Staking Pool", date: "Jun 12, 7:14 AM", icon: "💎", color: "#fbbf24" },
  { id: 7, type: "Received", asset: "USDC", amount: "+4,382.61", usd: "+$4,382.61", from: "0xA88D...321F", date: "Jun 11, 3:15 PM", icon: "↙", color: "#4ade80" },
];

// ── SVG Coin Icons ────────────────────────────────────────────────────────────
function CoinIcon({ id, size = 44 }: { id: string; size?: number }) {
  const s = size;
  if (id === "eth") return (
    <svg width={s} height={s} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="22" fill="url(#ethg)"/>
      <defs><radialGradient id="ethg" cx="30%" cy="30%"><stop offset="0%" stopColor="#818cf8"/><stop offset="100%" stopColor="#4338ca"/></radialGradient></defs>
      <polygon points="22,8 29,22 22,26 15,22" fill="white" opacity="0.9"/>
      <polygon points="22,28 29,23 22,36 15,23" fill="white" opacity="0.6"/>
    </svg>
  );
  if (id === "btc") return (
    <svg width={s} height={s} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="22" fill="url(#btcg)"/>
      <defs><radialGradient id="btcg" cx="30%" cy="30%"><stop offset="0%" stopColor="#fcd34d"/><stop offset="100%" stopColor="#d97706"/></radialGradient></defs>
      <text x="22" y="30" textAnchor="middle" fill="white" fontSize="22" fontWeight="900" fontFamily="Arial">₿</text>
    </svg>
  );
  if (id === "sol") return (
    <svg width={s} height={s} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="22" fill="url(#solg)"/>
      <defs><linearGradient id="solg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#c084fc"/><stop offset="100%" stopColor="#7c3aed"/></linearGradient></defs>
      <rect x="12" y="13" width="20" height="3.5" rx="1.5" fill="white" opacity="0.9"/>
      <rect x="12" y="20.2" width="20" height="3.5" rx="1.5" fill="white" opacity="0.75"/>
      <rect x="12" y="27.5" width="20" height="3.5" rx="1.5" fill="white" opacity="0.6"/>
    </svg>
  );
  if (id === "usdc") return (
    <svg width={s} height={s} viewBox="0 0 44 44">
      <circle cx="22" cy="22" r="22" fill="#2775CA"/>
      <circle cx="22" cy="22" r="15" fill="none" stroke="white" strokeWidth="2.5" opacity="0.7"/>
      <text x="22" y="28" textAnchor="middle" fill="white" fontSize="16" fontWeight="900" fontFamily="Arial">$</text>
    </svg>
  );
  return <div style={{ width: s, height: s, borderRadius: "50%", background: "#333", display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:900 }}>{id[0].toUpperCase()}</div>;
}

// ── Fake QR Code ──────────────────────────────────────────────────────────────
function QRCode() {
  const pattern = [
    [1,1,1,1,1,1,1,0,1,0,1,1,0,0,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,1,0,0,1,0,0,1,0,1,0,0,0,0,0,1],
    [1,0,1,1,1,0,1,0,1,0,1,1,0,0,1,0,1,1,1,0,1],
    [1,0,1,1,1,0,1,0,0,1,1,0,1,0,1,0,1,1,1,0,1],
    [1,0,1,1,1,0,1,0,1,1,0,0,1,0,1,0,1,1,1,0,1],
    [1,0,0,0,0,0,1,0,0,0,1,1,0,0,1,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1],
    [0,0,0,0,0,0,0,0,1,1,0,1,1,0,0,0,0,0,0,0,0],
    [1,0,1,1,0,1,1,1,0,0,1,0,0,1,1,0,1,0,0,1,0],
    [0,1,0,0,1,0,0,0,1,1,0,1,0,0,0,1,1,0,1,0,1],
    [1,0,1,0,0,1,1,1,0,1,1,0,1,1,0,0,1,1,0,1,0],
    [0,1,1,0,1,0,0,0,0,0,1,1,0,0,1,0,0,1,1,0,1],
    [1,0,0,1,0,1,1,1,0,1,0,0,1,1,0,1,1,0,0,1,0],
    [0,0,0,0,0,0,0,0,1,0,1,0,0,1,0,0,1,0,1,1,0],
    [1,1,1,1,1,1,1,0,0,1,1,1,0,0,1,0,0,1,0,0,1],
    [1,0,0,0,0,0,1,0,1,0,0,1,1,0,0,1,0,1,1,0,0],
    [1,0,1,1,1,0,1,0,0,1,0,0,1,1,0,0,1,0,0,1,1],
    [1,0,1,1,1,0,1,0,1,1,1,0,0,0,1,0,1,1,0,1,0],
    [1,0,1,1,1,0,1,0,0,0,1,1,0,1,0,1,0,0,1,0,1],
    [1,0,0,0,0,0,1,0,1,0,0,1,1,0,1,1,0,1,0,1,0],
    [1,1,1,1,1,1,1,0,0,1,0,0,0,1,0,0,1,0,1,0,1],
  ];
  const cell = 10;
  const size = 21 * cell;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ borderRadius: 8 }}>
      <rect width={size} height={size} fill="white"/>
      {pattern.map((row, r) =>
        row.map((cell_val, c) =>
          cell_val ? <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill="black"/> : null
        )
      )}
    </svg>
  );
}

// ── Fake Sparkline Chart ──────────────────────────────────────────────────────
function Sparkline({ positive, width = 280, height = 80 }: { positive: boolean; width?: number; height?: number }) {
  const points = positive
    ? [0,45,38,50,35,42,28,20,30,18,25,12,8,15,5,10,2]
    : [5,10,8,15,20,12,18,25,22,30,28,35,40,32,42,38,45];
  const n = points.length;
  const maxP = Math.max(...points);
  const minP = Math.min(...points);
  const xStep = width / (n - 1);
  const coords = points.map((p, i) => ({
    x: i * xStep,
    y: height - ((p - minP) / (maxP - minP)) * (height - 10) - 5,
  }));
  const pathD = coords.map((c, i) => (i === 0 ? `M ${c.x} ${c.y}` : `L ${c.x} ${c.y}`)).join(" ");
  const fillD = pathD + ` L ${width} ${height} L 0 ${height} Z`;
  const color = positive ? "#4ade80" : "#f87171";
  const gradId = `grad${positive ? "p" : "n"}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3"/>
          <stop offset="100%" stopColor={color} stopOpacity="0.02"/>
        </linearGradient>
      </defs>
      <path d={fillD} fill={`url(#${gradId})`}/>
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={coords[coords.length-1].x} cy={coords[coords.length-1].y} r="3.5" fill={color}/>
    </svg>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" style={{ animation: "spin 0.8s linear infinite" }}>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      <circle cx="24" cy="24" r="20" fill="none" stroke="#333" strokeWidth="4"/>
      <path d="M 24 4 A 20 20 0 0 1 44 24" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [balance, setBalance] = useState(loadBalance);
  const [screen, setScreen] = useState<Screen>("home");
  const [modal, setModal] = useState<Modal>(null);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [copied, setCopied] = useState(false);

  // Secret tap to edit balance
  const [tapCount, setTapCount] = useState(0);
  const [editInput, setEditInput] = useState("");
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Send state
  const [sendStep, setSendStep] = useState<SendStep>("asset");
  const [sendAsset, setSendAsset] = useState<Asset>(ASSETS[0]);
  const [sendAddr, setSendAddr] = useState("");
  const [sendAmt, setSendAmt] = useState("");

  // Swap state
  const [swapStep, setSwapStep] = useState<SwapStep>("config");
  const [swapFrom, setSwapFrom] = useState<Asset>(ASSETS[0]);
  const [swapTo, setSwapTo] = useState<Asset>(ASSETS[1]);
  const [swapAmt, setSwapAmt] = useState("");

  // Buy state
  const [buyAsset, setBuyAsset] = useState<Asset>(ASSETS[0]);
  const [buyAmt, setBuyAmt] = useState("100");
  const [buyStep, setBuyStep] = useState<"config"|"processing"|"success">("config");

  // Selected asset for detail
  const [detailAsset, setDetailAsset] = useState<Asset>(ASSETS[0]);

  const handleBalanceTap = useCallback(() => {
    setTapCount(prev => {
      const next = prev + 1;
      if (tapTimer.current) clearTimeout(tapTimer.current);
      if (next >= TAP_COUNT_NEEDED) {
        setEditInput(balance.toFixed(2));
        setModal("editBalance");
        return 0;
      }
      tapTimer.current = setTimeout(() => setTapCount(0), TAP_RESET_MS);
      return next;
    });
  }, [balance]);

  const saveEdit = () => {
    const num = parseFloat(editInput.replace(/[^0-9.]/g, ""));
    if (!isNaN(num) && num >= 0) { setBalance(num); saveBalance(num); }
    setModal(null);
  };

  const openModal = (m: Modal) => { setModal(m); };
  const closeModal = () => {
    setModal(null);
    setSendStep("asset"); setSendAddr(""); setSendAmt("");
    setSwapStep("config"); setSwapAmt("");
    setBuyStep("config"); setBuyAmt("100");
  };

  // Send flow
  const doSend = () => {
    setSendStep("processing");
    setTimeout(() => setSendStep("success"), 2200);
  };
  // Swap flow
  const doSwap = () => {
    setSwapStep("processing");
    setTimeout(() => setSwapStep("success"), 2400);
  };
  // Buy flow
  const doBuy = () => {
    setBuyStep("processing");
    setTimeout(() => setBuyStep("success"), 2000);
  };

  const copyAddr = () => {
    navigator.clipboard?.writeText(WALLET_FULL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const openAsset = (a: Asset) => { setDetailAsset(a); setModal("asset"); };

  const { whole, dec } = fmtWhole(balance);

  return (
    <div style={{ minHeight: "100vh", background: "#000", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ width: "100%", maxWidth: 390, minHeight: "100vh", background: "#000", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}>

        {/* ── TOP ICONS ── */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 20px 8px" }}>
          <Btn icon={<ChatIcon/>} onClick={() => openModal("notifications")}/>
          <div style={{ display: "flex", gap: 10 }}>
            <Btn icon={<GlobeIcon/>}/>
            <Btn icon={<BellIcon/>} badge onClick={() => openModal("notifications")}/>
            <Btn icon={<CogIcon/>}/>
          </div>
        </div>

        {/* ── SCROLLABLE ── */}
        <div style={{ flex: 1, overflowY: "auto", paddingBottom: 100 }}>

          {screen === "home" && <>
            {/* Balance */}
            <div style={{ textAlign: "center", padding: "24px 20px 16px", position: "relative" }}>
              <div style={{ position: "absolute", top: 0, left: "50%", transform: "translateX(-50%)", width: 320, height: 200, background: "radial-gradient(ellipse at center, rgba(120,80,255,0.22) 0%, transparent 70%)", borderRadius: "50%", pointerEvents: "none" }}/>
              <button onClick={handleBalanceTap} style={{ background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "flex-start", gap: 2 }}>
                <span style={{ color: "white", fontSize: 14, fontWeight: 700, marginTop: 10 }}>$</span>
                <span style={{ color: "white", fontSize: 52, fontWeight: 900, lineHeight: 1, letterSpacing: "-2px" }}>{balanceVisible ? whole : "••,•••,•••"}</span>
                <span style={{ color: "#555", fontSize: 30, fontWeight: 900, marginTop: 14 }}>.{balanceVisible ? dec : "••"}</span>
              </button>
              <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 99, padding: "6px 12px" }}>
                  <span style={{ color: "#f87171", fontSize: 12, fontWeight: 700 }}>−1.35%</span>
                  <span style={{ color: "#444", fontSize: 11 }}>•</span>
                  <span style={{ color: "#888", fontSize: 12, fontWeight: 500 }}>Today</span>
                  <ChevronR size={12} color="#666"/>
                </div>
                <button onClick={() => setBalanceVisible(v => !v)} style={{ width: 30, height: 30, borderRadius: "50%", background: "#1a1a1a", border: "1px solid #2a2a2a", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                  {balanceVisible ? <EyeIcon/> : <EyeOffIcon/>}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, padding: "0 20px 20px" }}>
              {[
                { label: "Transfer", icon: <TransferIcon/>, action: () => { setSendStep("asset"); openModal("send"); } },
                { label: "Swap", icon: <SwapIcon/>, action: () => { setSwapStep("config"); openModal("swap"); } },
                { label: "Buy", icon: <PlusIcon/>, action: () => { setBuyStep("config"); openModal("buy"); } },
              ].map(a => (
                <button key={a.label} onClick={a.action} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, background: "#141414", border: "1px solid #252525", borderRadius: 18, padding: "16px 8px", cursor: "pointer", transition: "opacity 0.15s" }}
                  onPointerDown={e => (e.currentTarget.style.opacity = "0.7")} onPointerUp={e => (e.currentTarget.style.opacity = "1")} onPointerLeave={e => (e.currentTarget.style.opacity = "1")}>
                  <div style={{ color: "white" }}>{a.icon}</div>
                  <span style={{ color: "#ccc", fontSize: 12, fontWeight: 600 }}>{a.label}</span>
                </button>
              ))}
            </div>

            {/* Market Row */}
            <div style={{ padding: "0 20px 4px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 12 }}>
                <span style={{ color: "white", fontSize: 15, fontWeight: 700 }}>Explore the market</span>
                <ChevronR size={14} color="#777"/>
              </div>
              <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 }}>
                {/* Mood */}
                <div style={{ flexShrink: 0, background: "#141414", border: "1px solid #252525", borderRadius: 18, padding: 12, width: 88 }}>
                  <svg width="52" height="34" viewBox="0 0 52 34" style={{ marginBottom: 6 }}>
                    <path d="M6 29 A 20 20 0 0 1 46 29" fill="none" stroke="#222" strokeWidth="6" strokeLinecap="round"/>
                    <path d="M6 29 A 20 20 0 0 1 46 29" fill="none" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" strokeDasharray="63" strokeDashoffset="31"/>
                    <text x="26" y="27" textAnchor="middle" fill="white" fontSize="12" fontWeight="bold" fontFamily="Arial">49</text>
                  </svg>
                  <p style={{ color: "white", fontSize: 12, fontWeight: 700, margin: 0 }}>Mood</p>
                  <p style={{ color: "#666", fontSize: 10, margin: 0 }}>Neutral</p>
                </div>
                {MARKET_TOKENS.map(t => (
                  <button key={t.name} style={{ flexShrink: 0, background: "#141414", border: "1px solid #252525", borderRadius: 18, padding: 12, width: 88, cursor: "pointer", textAlign: "left" }}
                    onPointerDown={e => (e.currentTarget.style.opacity = "0.7")} onPointerUp={e => (e.currentTarget.style.opacity = "1")} onPointerLeave={e => (e.currentTarget.style.opacity = "1")}>
                    <div style={{ width: 38, height: 38, borderRadius: 12, background: t.color, display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: 900, fontSize: 14, marginBottom: 8 }}>{t.letter}</div>
                    <p style={{ color: "white", fontSize: 12, fontWeight: 700, margin: 0 }}>{t.name}</p>
                    <p style={{ color: t.change > 0 ? "#4ade80" : "#f87171", fontSize: 10, fontWeight: 600, margin: 0 }}>{t.change > 0 ? "+" : ""}{t.change.toFixed(2)}%</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Assets / Accounts tab */}
            <div style={{ padding: "20px 20px 0" }}>
              <div style={{ display: "flex", background: "#111", borderRadius: 18, padding: 4, marginBottom: 16 }}>
                {["Assets", "Accounts"].map(t => (
                  <button key={t} style={{ flex: 1, padding: "10px 0", borderRadius: 14, fontSize: 13, fontWeight: 700, cursor: "pointer", background: t === "Assets" ? "#1e1e1e" : "transparent", color: t === "Assets" ? "white" : "#555", border: "none", transition: "all 0.2s" }}>{t}</button>
                ))}
              </div>
              <div>
                {ASSETS.map((a, i) => (
                  <button key={a.id} onClick={() => openAsset(a)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "14px 0", borderBottom: i < ASSETS.length - 1 ? "1px solid #181818" : "none", cursor: "pointer", background: "none", border: i < ASSETS.length - 1 ? "none" : "none", borderBottomColor: "#181818", borderBottomStyle: i < ASSETS.length - 1 ? "solid" : "none", borderBottomWidth: i < ASSETS.length - 1 ? 1 : 0 }}
                    onPointerDown={e => (e.currentTarget.style.opacity = "0.7")} onPointerUp={e => (e.currentTarget.style.opacity = "1")} onPointerLeave={e => (e.currentTarget.style.opacity = "1")}>
                    <CoinIcon id={a.id} size={44}/>
                    <div style={{ flex: 1, textAlign: "left" }}>
                      <p style={{ color: "white", fontWeight: 700, fontSize: 14, margin: 0 }}>{a.name}</p>
                      <p style={{ color: "#555", fontSize: 12, margin: 0 }}>{a.amount} {a.ticker}</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ color: "white", fontWeight: 700, fontSize: 14, margin: 0 }}>${fmt(a.value)}</p>
                      <p style={{ color: a.change > 0 ? "#4ade80" : a.change < 0 ? "#f87171" : "#666", fontSize: 12, fontWeight: 600, margin: 0 }}>
                        {a.change > 0 ? "↗ +" : a.change < 0 ? "↘ " : "→ "}{a.change.toFixed(2)}%
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>}

          {screen === "activity" && <ActivityScreen/>}
          {screen === "earn"     && <EarnScreen/>}
          {screen === "card"     && <CardScreen onReceive={() => openModal("receive")}/>}
        </div>

        {/* ── BOTTOM NAV ── */}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "#0d0d0d", borderTop: "1px solid #1e1e1e", display: "flex", justifyContent: "space-around", padding: "12px 8px 24px" }}>
          {([
            { id: "home", label: "Home", icon: (a: boolean) => <HomeIcon active={a}/> },
            { id: "swap", label: "Swap", icon: (a: boolean) => <SwapNavIcon active={a}/> },
            { id: "activity", label: "Earn", icon: (a: boolean) => <EarnIcon active={a}/> },
            { id: "card", label: "Card", icon: (a: boolean) => <CardIcon active={a}/> },
          ] as { id: Screen; label: string; icon: (a: boolean) => JSX.Element }[]).map(tab => {
            const active = screen === tab.id || (tab.id === "swap" && screen === "home");
            const isSwap = tab.id === "swap";
            return (
              <button key={tab.id} onClick={() => isSwap ? (setSendStep("config"), openModal("swap")) : setScreen(tab.id as Screen)}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, background: "none", border: "none", cursor: "pointer", padding: "4px 16px" }}>
                {tab.icon(screen === tab.id)}
                <span style={{ fontSize: 10, fontWeight: 700, color: screen === tab.id ? "white" : "#555" }}>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ── MODALS ── */}
        {modal && (
          <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "flex-end", zIndex: 50 }} onClick={e => { if (e.target === e.currentTarget) closeModal(); }}>
            <div style={{ background: "#111", borderTop: "1px solid #222", width: "100%", borderRadius: "24px 24px 0 0", maxHeight: "92vh", overflowY: "auto", animation: "slideUp 0.3s cubic-bezier(0.32,0.72,0,1) both" }}>
              <div style={{ width: 36, height: 4, background: "#333", borderRadius: 99, margin: "12px auto 0" }}/>

              {/* SEND */}
              {modal === "send" && <>
                {sendStep === "asset" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <ModalTitle>Send Crypto</ModalTitle>
                    <p style={{ color: "#666", fontSize: 13, marginBottom: 16 }}>Select asset to send</p>
                    {ASSETS.map(a => (
                      <button key={a.id} onClick={() => { setSendAsset(a); setSendStep("details"); }}
                        style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 0", borderBottom: "1px solid #1a1a1a", background: "none", border: "none", borderBottomColor: "#1a1a1a", borderBottomStyle: "solid", borderBottomWidth: 1, cursor: "pointer", marginBottom: 2 }}
                        onPointerDown={e => (e.currentTarget.style.opacity = "0.7")} onPointerUp={e => (e.currentTarget.style.opacity = "1")} onPointerLeave={e => (e.currentTarget.style.opacity = "1")}>
                        <CoinIcon id={a.id} size={40}/>
                        <div style={{ flex: 1, textAlign: "left" }}>
                          <p style={{ color: "white", fontWeight: 700, fontSize: 14, margin: 0 }}>{a.name}</p>
                          <p style={{ color: "#555", fontSize: 12, margin: 0 }}>{a.amount} {a.ticker}</p>
                        </div>
                        <p style={{ color: "white", fontWeight: 700, fontSize: 14, margin: 0 }}>${fmt(a.value)}</p>
                      </button>
                    ))}
                  </div>
                )}
                {sendStep === "details" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                      <button onClick={() => setSendStep("asset")} style={{ background: "#1e1e1e", border: "none", borderRadius: 10, padding: "6px 10px", color: "#aaa", cursor: "pointer", fontSize: 12 }}>← Back</button>
                      <ModalTitle style={{ margin: 0 }}>Send {sendAsset.ticker}</ModalTitle>
                    </div>
                    <Label>Recipient Address</Label>
                    <input value={sendAddr} onChange={e => setSendAddr(e.target.value)} placeholder="0x... or ENS name" style={inputStyle}/>
                    <Label>Amount ({sendAsset.ticker})</Label>
                    <div style={{ position: "relative" }}>
                      <input value={sendAmt} onChange={e => setSendAmt(e.target.value)} placeholder="0.00" inputMode="decimal" style={inputStyle}/>
                      <button onClick={() => setSendAmt(sendAsset.amount.replace(/,/g,""))} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "#2a2a2a", border: "none", borderRadius: 8, color: "#aaa", padding: "4px 10px", fontSize: 12, cursor: "pointer" }}>MAX</button>
                    </div>
                    {sendAmt && <p style={{ color: "#666", fontSize: 12, marginBottom: 16 }}>≈ ${fmt(parseFloat(sendAmt.replace(/,/g,"") || "0") * sendAsset.price)}</p>}
                    <BtnPrimary onClick={() => { if (sendAddr && sendAmt) setSendStep("confirm"); }} disabled={!sendAddr || !sendAmt}>Continue</BtnPrimary>
                  </div>
                )}
                {sendStep === "confirm" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <ModalTitle>Confirm Transfer</ModalTitle>
                    <div style={{ background: "#1a1a1a", border: "1px solid #252525", borderRadius: 18, padding: 16, marginBottom: 16 }}>
                      <Row label="From" value={WALLET_ADDRESS}/>
                      <Row label="To" value={shortAddr(sendAddr)}/>
                      <Row label="Amount" value={`${sendAmt} ${sendAsset.ticker}`}/>
                      <Row label="USD Value" value={`$${fmt(parseFloat(sendAmt.replace(/,/g,"") || "0") * sendAsset.price)}`}/>
                      <Row label="Network Fee" value="~$2.14" last/>
                    </div>
                    <InfoBox>Double-check the recipient address. Transactions cannot be reversed.</InfoBox>
                    <BtnPrimary onClick={doSend}>Confirm & Send</BtnPrimary>
                    <BtnSecondary onClick={() => setSendStep("details")}>Go Back</BtnSecondary>
                  </div>
                )}
                {sendStep === "processing" && <Processing label="Sending…"/>}
                {sendStep === "success" && (
                  <SuccessScreen
                    title="Sent Successfully"
                    subtitle={`${sendAmt} ${sendAsset.ticker} sent to ${shortAddr(sendAddr)}`}
                    onDone={closeModal}
                  />
                )}
              </>}

              {/* SWAP */}
              {modal === "swap" && <>
                {swapStep === "config" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <ModalTitle>Swap</ModalTitle>
                    <Label>From</Label>
                    <AssetSelect value={swapFrom} assets={ASSETS} onChange={setSwapFrom}/>
                    <div style={{ position: "relative", margin: "10px 0" }}>
                      <input value={swapAmt} onChange={e => setSwapAmt(e.target.value)} placeholder="0.00" inputMode="decimal" style={inputStyle}/>
                      {swapAmt && <p style={{ color: "#666", fontSize: 12, marginTop: 4, marginBottom: 8 }}>≈ ${fmt(parseFloat(swapAmt || "0") * swapFrom.price)}</p>}
                    </div>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
                      <button onClick={() => { const tmp = swapFrom; setSwapFrom(swapTo); setSwapTo(tmp); }} style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 12, padding: "8px 16px", color: "#aaa", cursor: "pointer", fontSize: 13 }}>⇅ Flip</button>
                    </div>
                    <Label>To</Label>
                    <AssetSelect value={swapTo} assets={ASSETS} onChange={setSwapTo}/>
                    {swapAmt && (
                      <div style={{ background: "#1a1a1a", border: "1px solid #252525", borderRadius: 14, padding: "10px 14px", margin: "12px 0", display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#666", fontSize: 12 }}>You receive ~</span>
                        <span style={{ color: "white", fontSize: 12, fontWeight: 700 }}>{fmt((parseFloat(swapAmt || "0") * swapFrom.price) / swapTo.price, 4)} {swapTo.ticker}</span>
                      </div>
                    )}
                    <BtnPrimary onClick={() => { if (swapAmt && swapFrom.id !== swapTo.id) setSwapStep("confirm"); }} disabled={!swapAmt || swapFrom.id === swapTo.id}>Preview Swap</BtnPrimary>
                  </div>
                )}
                {swapStep === "confirm" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <ModalTitle>Confirm Swap</ModalTitle>
                    <div style={{ background: "#1a1a1a", border: "1px solid #252525", borderRadius: 18, padding: 16, marginBottom: 16 }}>
                      <Row label="You Pay" value={`${swapAmt} ${swapFrom.ticker}`}/>
                      <Row label="You Receive" value={`~${fmt((parseFloat(swapAmt||"0")*swapFrom.price)/swapTo.price,4)} ${swapTo.ticker}`}/>
                      <Row label="Rate" value={`1 ${swapFrom.ticker} = ${fmt(swapFrom.price/swapTo.price,4)} ${swapTo.ticker}`}/>
                      <Row label="Price Impact" value="<0.01%"/>
                      <Row label="Network Fee" value="~$1.88" last/>
                    </div>
                    <BtnPrimary onClick={doSwap}>Confirm Swap</BtnPrimary>
                    <BtnSecondary onClick={() => setSwapStep("config")}>Go Back</BtnSecondary>
                  </div>
                )}
                {swapStep === "processing" && <Processing label="Swapping…"/>}
                {swapStep === "success" && (
                  <SuccessScreen
                    title="Swap Complete"
                    subtitle={`${swapAmt} ${swapFrom.ticker} → ${fmt((parseFloat(swapAmt||"0")*swapFrom.price)/swapTo.price,4)} ${swapTo.ticker}`}
                    onDone={closeModal}
                  />
                )}
              </>}

              {/* BUY */}
              {modal === "buy" && <>
                {buyStep === "config" && (
                  <div style={{ padding: "16px 20px 32px" }}>
                    <ModalTitle>Buy Crypto</ModalTitle>
                    <Label>Select Asset</Label>
                    <AssetSelect value={buyAsset} assets={ASSETS} onChange={setBuyAsset}/>
                    <Label>USD Amount</Label>
                    <div style={{ position: "relative" }}>
                      <span style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: "#666", fontSize: 20, fontWeight: 700 }}>$</span>
                      <input value={buyAmt} onChange={e => setBuyAmt(e.target.value)} placeholder="0.00" inputMode="decimal" style={{ ...inputStyle, paddingLeft: 36 }}/>
                    </div>
                    {buyAmt && <p style={{ color: "#666", fontSize: 12, margin: "4px 0 12px" }}>≈ {fmt(parseFloat(buyAmt||"0")/buyAsset.price, 6)} {buyAsset.ticker}</p>}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8, marginBottom: 16 }}>
                      {["50","100","500","1000"].map(v => (
                        <button key={v} onClick={() => setBuyAmt(v)} style={{ background: buyAmt === v ? "#fff" : "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 12, padding: "8px 0", color: buyAmt === v ? "#000" : "#aaa", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>${v}</button>
                      ))}
                    </div>
                    <div style={{ background: "#1a1a1a", border: "1px solid #252525", borderRadius: 14, padding: "10px 14px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 20 }}>💳</span>
                        <div>
                          <p style={{ color: "white", fontSize: 13, fontWeight: 600, margin: 0 }}>Visa •••• 4821</p>
                          <p style={{ color: "#555", fontSize: 11, margin: 0 }}>Default payment method</p>
                        </div>
                      </div>
                      <ChevronR size={14} color="#555"/>
                    </div>
                    <BtnPrimary onClick={doBuy} disabled={!buyAmt || parseFloat(buyAmt) <= 0}>Buy {buyAsset.ticker}</BtnPrimary>
                  </div>
                )}
                {buyStep === "processing" && <Processing label="Processing payment…"/>}
                {buyStep === "success" && (
                  <SuccessScreen
                    title="Purchase Complete"
                    subtitle={`Bought ${fmt(parseFloat(buyAmt||"0")/buyAsset.price, 6)} ${buyAsset.ticker} for $${buyAmt}`}
                    onDone={closeModal}
                  />
                )}
              </>}

              {/* RECEIVE */}
              {modal === "receive" && (
                <div style={{ padding: "16px 20px 32px", textAlign: "center" }}>
                  <ModalTitle>Receive Crypto</ModalTitle>
                  <p style={{ color: "#666", fontSize: 13, marginBottom: 20 }}>Send to your wallet address below</p>
                  <div style={{ display: "inline-block", background: "white", borderRadius: 16, padding: 16, marginBottom: 16 }}>
                    <QRCode/>
                  </div>
                  <div style={{ background: "#1a1a1a", border: "1px solid #252525", borderRadius: 14, padding: "12px 16px", margin: "0 0 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ color: "#aaa", fontSize: 12, fontFamily: "monospace", wordBreak: "break-all", textAlign: "left", flex: 1 }}>{WALLET_FULL}</span>
                    <button onClick={copyAddr} style={{ background: copied ? "#4ade80" : "#2a2a2a", border: "none", borderRadius: 10, padding: "6px 12px", color: copied ? "#000" : "#aaa", fontSize: 12, fontWeight: 700, cursor: "pointer", marginLeft: 10, flexShrink: 0 }}>{copied ? "Copied!" : "Copy"}</button>
                  </div>
                  <InfoBox>Only send ERC-20 compatible assets to this address.</InfoBox>
                  <BtnSecondary onClick={closeModal}>Done</BtnSecondary>
                </div>
              )}

              {/* ASSET DETAIL */}
              {modal === "asset" && (
                <div style={{ padding: "16px 20px 32px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                    <CoinIcon id={detailAsset.id} size={48}/>
                    <div style={{ flex: 1 }}>
                      <h2 style={{ color: "white", fontWeight: 900, fontSize: 20, margin: 0 }}>{detailAsset.name}</h2>
                      <p style={{ color: "#555", fontSize: 13, margin: 0 }}>{detailAsset.ticker}</p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <p style={{ color: "white", fontWeight: 900, fontSize: 20, margin: 0 }}>${fmt(detailAsset.price)}</p>
                      <p style={{ color: detailAsset.change >= 0 ? "#4ade80" : "#f87171", fontSize: 13, fontWeight: 600, margin: 0 }}>{detailAsset.change >= 0 ? "+" : ""}{detailAsset.change.toFixed(2)}%</p>
                    </div>
                  </div>
                  <div style={{ margin: "0 -4px 16px" }}>
                    <Sparkline positive={detailAsset.change >= 0} width={340} height={90}/>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 20 }}>
                    <StatBox label="Holdings" value={`${detailAsset.amount.split(",")[0]}... ${detailAsset.ticker}`}/>
                    <StatBox label="Value" value={`$${(detailAsset.value/1000).toFixed(1)}K`}/>
                    <StatBox label="24h Change" value={`${detailAsset.change >= 0 ? "+" : ""}${detailAsset.change.toFixed(2)}%`} color={detailAsset.change >= 0 ? "#4ade80" : "#f87171"}/>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
                    <BtnSmall onClick={() => { closeModal(); setSendAsset(detailAsset); setSendStep("details"); openModal("send"); }}>Send</BtnSmall>
                    <BtnSmall onClick={() => { closeModal(); openModal("receive"); }}>Receive</BtnSmall>
                    <BtnSmall onClick={() => { closeModal(); setSwapFrom(detailAsset); setSwapAmt(""); setSwapStep("config"); openModal("swap"); }}>Swap</BtnSmall>
                  </div>
                  <BtnSecondary onClick={closeModal}>Close</BtnSecondary>
                </div>
              )}

              {/* NOTIFICATIONS */}
              {modal === "notifications" && (
                <div style={{ padding: "16px 20px 32px" }}>
                  <ModalTitle>Notifications</ModalTitle>
                  {NOTIFICATIONS.map(n => (
                    <div key={n.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 0", borderBottom: "1px solid #1a1a1a" }}>
                      <div style={{ width: 40, height: 40, borderRadius: 12, background: "#1e1e1e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{n.icon}</div>
                      <div style={{ flex: 1 }}>
                        <p style={{ color: "white", fontWeight: 700, fontSize: 13, margin: 0 }}>{n.title}</p>
                        <p style={{ color: "#666", fontSize: 12, margin: "2px 0 0" }}>{n.body}</p>
                      </div>
                      <span style={{ color: "#444", fontSize: 10, flexShrink: 0 }}>{n.time}</span>
                    </div>
                  ))}
                  <BtnSecondary onClick={closeModal} style={{ marginTop: 16 }}>Dismiss All</BtnSecondary>
                </div>
              )}

              {/* EDIT BALANCE (hidden) */}
              {modal === "editBalance" && (
                <div style={{ padding: "16px 20px 32px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                    <div style={{ width: 40, height: 40, borderRadius: 14, background: "#1e1e1e", border: "1px solid #2a2a2a", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ fontSize: 18 }}>✏️</span>
                    </div>
                    <div>
                      <h3 style={{ color: "white", fontWeight: 900, fontSize: 15, margin: 0 }}>Edit Balance</h3>
                      <p style={{ color: "#555", fontSize: 12, margin: 0 }}>Saved locally on this device</p>
                    </div>
                  </div>
                  <div style={{ position: "relative", marginBottom: 20 }}>
                    <span style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: "#555", fontSize: 22, fontWeight: 900 }}>$</span>
                    <input type="text" inputMode="decimal" value={editInput} onChange={e => setEditInput(e.target.value)}
                      style={{ ...inputStyle, fontSize: 28, fontWeight: 900, paddingLeft: 40 }}
                      autoFocus onFocus={e => e.target.select()} placeholder="0.00"/>
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button onClick={() => { setModal(null); setTapCount(0); }} style={{ flex: 1, padding: "16px 0", borderRadius: 18, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#aaa", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Cancel</button>
                    <button onClick={saveEdit} style={{ flex: 1, padding: "16px 0", borderRadius: 18, background: "white", border: "none", color: "black", fontWeight: 700, fontSize: 14, cursor: "pointer" }}>Save Balance</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-screens ───────────────────────────────────────────────────────────────
function ActivityScreen() {
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <h2 style={{ color: "white", fontWeight: 900, fontSize: 20, marginBottom: 20 }}>Transaction History</h2>
      {TX_HISTORY.map((tx, i) => (
        <div key={tx.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 0", borderBottom: i < TX_HISTORY.length - 1 ? "1px solid #181818" : "none" }}>
          <div style={{ width: 42, height: 42, borderRadius: 14, background: "#1a1a1a", border: "1px solid #222", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>{tx.icon}</div>
          <div style={{ flex: 1 }}>
            <p style={{ color: "white", fontWeight: 700, fontSize: 13, margin: 0 }}>{tx.type} · {tx.asset}</p>
            <p style={{ color: "#555", fontSize: 11, margin: "2px 0 0" }}>{tx.from} · {tx.date}</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p style={{ color: tx.color, fontWeight: 700, fontSize: 13, margin: 0 }}>{tx.amount}</p>
            <p style={{ color: "#555", fontSize: 11, margin: "2px 0 0" }}>{tx.usd}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function EarnScreen() {
  const pools = [
    { name: "ETH Staking", apy: "4.17%", min: "0.01 ETH", badge: "🔥 Popular", color: "#6366f1" },
    { name: "USDC Savings", apy: "5.83%", min: "$10 USDC", badge: "⚡ High Yield", color: "#2775CA" },
    { name: "BTC Yield", apy: "2.14%", min: "0.001 BTC", badge: "🛡 Secure", color: "#f59e0b" },
    { name: "SOL Staking", apy: "6.92%", min: "0.5 SOL", badge: "🌟 New", color: "#a855f7" },
  ];
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <h2 style={{ color: "white", fontWeight: 900, fontSize: 20, marginBottom: 6 }}>Earn</h2>
      <p style={{ color: "#555", fontSize: 13, marginBottom: 20 }}>Put your crypto to work</p>
      {pools.map(p => (
        <div key={p.name} style={{ background: "#141414", border: "1px solid #252525", borderRadius: 18, padding: 16, marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
            <div>
              <p style={{ color: "white", fontWeight: 700, fontSize: 15, margin: 0 }}>{p.name}</p>
              <p style={{ color: "#666", fontSize: 12, margin: "2px 0 0" }}>Min: {p.min}</p>
            </div>
            <span style={{ background: "#1e1e1e", border: "1px solid #2a2a2a", borderRadius: 99, padding: "4px 10px", color: "#aaa", fontSize: 11 }}>{p.badge}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <span style={{ color: "#555", fontSize: 11 }}>APY</span>
              <p style={{ color: "#4ade80", fontWeight: 900, fontSize: 22, margin: 0 }}>{p.apy}</p>
            </div>
            <button style={{ background: p.color, border: "none", borderRadius: 14, padding: "10px 20px", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>Stake</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CardScreen({ onReceive }: { onReceive: () => void }) {
  return (
    <div style={{ padding: "20px 20px 0" }}>
      <h2 style={{ color: "white", fontWeight: 900, fontSize: 20, marginBottom: 20 }}>My Card</h2>
      {/* Card Visual */}
      <div style={{ background: "linear-gradient(135deg,#1a1a2e,#16213e,#0f3460)", borderRadius: 22, padding: 24, marginBottom: 20, position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -30, right: -30, width: 140, height: 140, borderRadius: "50%", background: "rgba(99,102,241,0.15)" }}/>
        <div style={{ position: "absolute", bottom: -40, left: -20, width: 160, height: 160, borderRadius: "50%", background: "rgba(168,85,247,0.1)" }}/>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
          <span style={{ color: "white", fontWeight: 900, fontSize: 18, letterSpacing: -0.5 }}>Frauds</span>
          <div style={{ display: "flex" }}>
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#ef4444", opacity: 0.9 }}/>
            <div style={{ width: 30, height: 30, borderRadius: "50%", background: "#fbbf24", opacity: 0.9, marginLeft: -12 }}/>
          </div>
        </div>
        <p style={{ color: "#aaa", fontFamily: "monospace", fontSize: 16, letterSpacing: 3, margin: "0 0 20px" }}>•••• •••• •••• 4821</p>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <div>
            <p style={{ color: "#555", fontSize: 10, margin: 0, textTransform: "uppercase", letterSpacing: 1 }}>Expires</p>
            <p style={{ color: "white", fontSize: 14, fontWeight: 700, margin: 0 }}>09/29</p>
          </div>
          <div>
            <p style={{ color: "#555", fontSize: 10, margin: 0, textTransform: "uppercase", letterSpacing: 1 }}>Network</p>
            <p style={{ color: "white", fontSize: 14, fontWeight: 700, margin: 0 }}>Ethereum</p>
          </div>
          <div>
            <p style={{ color: "#555", fontSize: 10, margin: 0, textTransform: "uppercase", letterSpacing: 1 }}>Status</p>
            <p style={{ color: "#4ade80", fontSize: 14, fontWeight: 700, margin: 0 }}>Active</p>
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
        <button onClick={onReceive} style={{ background: "#141414", border: "1px solid #252525", borderRadius: 16, padding: "14px 0", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>📥 Receive</button>
        <button style={{ background: "#141414", border: "1px solid #252525", borderRadius: 16, padding: "14px 0", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>🔒 Freeze Card</button>
      </div>
      <div style={{ background: "#141414", border: "1px solid #252525", borderRadius: 18, padding: 16 }}>
        <p style={{ color: "white", fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Card Limits</p>
        {[
          { label: "Daily Spend", used: 2863.41, total: 15000 },
          { label: "Daily Transfer", used: 6214.87, total: 30000 },
        ].map(l => (
          <div key={l.label} style={{ marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ color: "#666", fontSize: 12 }}>{l.label}</span>
              <span style={{ color: "#aaa", fontSize: 12 }}>${fmt(l.used)} / ${fmt(l.total)}</span>
            </div>
            <div style={{ height: 6, background: "#1e1e1e", borderRadius: 99, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${(l.used/l.total)*100}%`, background: "linear-gradient(90deg,#6366f1,#a855f7)", borderRadius: 99 }}/>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Shared UI Primitives ──────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: "100%", background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 16,
  color: "white", fontSize: 16, fontWeight: 600, padding: "14px 16px", outline: "none",
  marginBottom: 12, boxSizing: "border-box",
};

function Btn({ icon, onClick, badge }: { icon: React.ReactNode; onClick?: () => void; badge?: boolean }) {
  return (
    <button onClick={onClick} style={{ width: 40, height: 40, borderRadius: 14, background: "#1a1a1a", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", position: "relative" }}>
      {icon}
      {badge && <span style={{ position: "absolute", top: 8, right: 8, width: 6, height: 6, borderRadius: "50%", background: "#ef4444" }}/>}
    </button>
  );
}

function ModalTitle({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <h2 style={{ color: "white", fontWeight: 900, fontSize: 20, marginBottom: 16, ...style }}>{children}</h2>;
}

function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ color: "#666", fontSize: 12, fontWeight: 600, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>{children}</p>;
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: last ? "none" : "1px solid #222" }}>
      <span style={{ color: "#666", fontSize: 13 }}>{label}</span>
      <span style={{ color: "white", fontSize: 13, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return <div style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 14, padding: "10px 14px", marginBottom: 14, color: "#666", fontSize: 12 }}>{children}</div>;
}

function BtnPrimary({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ width: "100%", padding: "16px 0", borderRadius: 18, background: disabled ? "#222" : "white", border: "none", color: disabled ? "#555" : "black", fontWeight: 700, fontSize: 15, cursor: disabled ? "default" : "pointer", marginBottom: 10 }}>
      {children}
    </button>
  );
}

function BtnSecondary({ children, onClick, style }: { children: React.ReactNode; onClick?: () => void; style?: React.CSSProperties }) {
  return (
    <button onClick={onClick} style={{ width: "100%", padding: "14px 0", borderRadius: 18, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "#aaa", fontWeight: 700, fontSize: 14, cursor: "pointer", ...style }}>
      {children}
    </button>
  );
}

function BtnSmall({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} style={{ padding: "12px 0", borderRadius: 14, background: "#1e1e1e", border: "1px solid #2a2a2a", color: "white", fontWeight: 700, fontSize: 13, cursor: "pointer", width: "100%" }}>
      {children}
    </button>
  );
}

function StatBox({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ background: "#1a1a1a", border: "1px solid #222", borderRadius: 14, padding: "10px 12px" }}>
      <p style={{ color: "#555", fontSize: 10, margin: 0, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</p>
      <p style={{ color: color || "white", fontWeight: 700, fontSize: 13, margin: "4px 0 0" }}>{value}</p>
    </div>
  );
}

function AssetSelect({ value, assets, onChange }: { value: Asset; assets: Asset[]; onChange: (a: Asset) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative", marginBottom: 8 }}>
      <button onClick={() => setOpen(o => !o)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 16, padding: "12px 16px", cursor: "pointer" }}>
        <CoinIcon id={value.id} size={32}/>
        <div style={{ flex: 1, textAlign: "left" }}>
          <p style={{ color: "white", fontWeight: 700, fontSize: 14, margin: 0 }}>{value.name}</p>
          <p style={{ color: "#555", fontSize: 11, margin: 0 }}>{value.ticker} · ${fmt(value.price)}</p>
        </div>
        <ChevronR size={14} color="#555"/>
      </button>
      {open && (
        <div style={{ position: "absolute", left: 0, right: 0, background: "#1a1a1a", border: "1px solid #2a2a2a", borderRadius: 16, zIndex: 10, overflow: "hidden", top: "calc(100% + 6px)" }}>
          {assets.map(a => (
            <button key={a.id} onClick={() => { onChange(a); setOpen(false); }} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "12px 16px", background: a.id === value.id ? "#222" : "transparent", border: "none", cursor: "pointer", borderBottom: "1px solid #222" }}>
              <CoinIcon id={a.id} size={30}/>
              <div style={{ flex: 1, textAlign: "left" }}>
                <p style={{ color: "white", fontWeight: 700, fontSize: 13, margin: 0 }}>{a.name}</p>
                <p style={{ color: "#555", fontSize: 11, margin: 0 }}>{a.ticker}</p>
              </div>
              <p style={{ color: "white", fontSize: 13, fontWeight: 600, margin: 0 }}>${fmt(a.price)}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Processing({ label }: { label: string }) {
  return (
    <div style={{ padding: "40px 20px 48px", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <Spinner/>
      <p style={{ color: "white", fontWeight: 700, fontSize: 16, margin: 0 }}>{label}</p>
      <p style={{ color: "#555", fontSize: 13, margin: 0 }}>Please wait, do not close the app</p>
    </div>
  );
}

function SuccessScreen({ title, subtitle, onDone }: { title: string; subtitle: string; onDone: () => void }) {
  return (
    <div style={{ padding: "40px 20px 40px", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <div style={{ width: 72, height: 72, borderRadius: "50%", background: "#0d2b1a", border: "2px solid #4ade80", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, marginBottom: 4 }}>✓</div>
      <h2 style={{ color: "white", fontWeight: 900, fontSize: 22, margin: 0 }}>{title}</h2>
      <p style={{ color: "#666", fontSize: 14, margin: 0, textAlign: "center" }}>{subtitle}</p>
      <button onClick={onDone} style={{ marginTop: 16, width: "100%", padding: "16px 0", borderRadius: 18, background: "white", border: "none", color: "black", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>Done</button>
    </div>
  );
}

// ── Inline SVG Icons ──────────────────────────────────────────────────────────
const iconProps = { width: 19, height: 19, fill: "none", stroke: "#888", strokeWidth: 2 } as const;
function ChatIcon()     { return <svg {...iconProps}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>; }
function GlobeIcon()    { return <svg {...iconProps}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>; }
function BellIcon()     { return <svg {...iconProps}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>; }
function CogIcon()      { return <svg {...iconProps}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>; }
function EyeIcon()      { return <svg width="13" height="13" fill="none" stroke="#777" strokeWidth="2" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>; }
function EyeOffIcon()   { return <svg width="13" height="13" fill="none" stroke="#777" strokeWidth="2" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>; }
function TransferIcon()  { return <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>; }
function SwapIcon()      { return <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>; }
function PlusIcon()      { return <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>; }
function ChevronR({ size = 16, color = "#aaa" }: { size?: number; color?: string }) { return <svg width={size} height={size} fill="none" stroke={color} strokeWidth="2.5" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg>; }
function HomeIcon({ active }: { active: boolean })      { return <svg width="22" height="22" fill={active?"white":"none"} stroke={active?"white":"#555"} strokeWidth="2" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>; }
function SwapNavIcon({ active }: { active: boolean })   { return <svg width="22" height="22" fill="none" stroke={active?"white":"#555"} strokeWidth="2" viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/><path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15"/></svg>; }
function EarnIcon({ active }: { active: boolean })      { return <svg width="22" height="22" fill="none" stroke={active?"white":"#555"} strokeWidth="2" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>; }
function CardIcon({ active }: { active: boolean })      { return <svg width="22" height="22" fill={active?"white":"none"} stroke={active?"white":"#555"} strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>; }
