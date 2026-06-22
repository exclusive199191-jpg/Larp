import { useState, useRef, useCallback, useEffect } from "react";

// ── Constants ─────────────────────────────────────────────────────────────────
const DEFAULT_BALANCE = 25567.52;
const STORAGE_KEY = "novapay_bal_v5";
const TAP_COUNT_NEEDED = 7;
const TAP_RESET_MS = 1800;

// ── Utils ─────────────────────────────────────────────────────────────────────
function loadBalance(): number {
  try { const s = localStorage.getItem(STORAGE_KEY); if (s) return parseFloat(s); } catch {}
  return DEFAULT_BALANCE;
}
function saveBalance(v: number) {
  try { localStorage.setItem(STORAGE_KEY, String(v)); } catch {}
}
function fmt(n: number, dec = 2) {
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function fmtWhole(n: number) {
  const [whole, dec] = n.toFixed(2).split(".");
  return { whole: parseInt(whole).toLocaleString("en-US"), dec };
}
function shortAddr(a: string) { return a.slice(0, 6) + "…" + a.slice(-4); }
function cls(...args: (string | undefined | false | null)[]) { return args.filter(Boolean).join(" "); }

// ── Types ─────────────────────────────────────────────────────────────────────
type Tab = "home" | "card" | "earn" | "activity" | "settings";
type Modal = null | "send" | "receive" | "swap" | "buy" | "asset" | "notifications" | "editBalance" | "qr";
type SendStep = "asset" | "details" | "confirm" | "processing" | "success";
type SwapStep = "config" | "confirm" | "processing" | "success";
type BuyStep = "config" | "processing" | "success";

// ── Static Data ───────────────────────────────────────────────────────────────
const WALLET_ADDRESS = "0x3fA8e61D942b4Cd7f09a1D88C02e43A5bF1c9D2";

interface Asset {
  id: string; name: string; ticker: string; amount: string; value: number;
  change: number; color: string; color2: string; price: number; network: string;
}
const ASSETS: Asset[] = [
  { id:"eth",  name:"Ethereum",  ticker:"ETH",  amount:"1.2847",   value:2970.93, change:-1.58, color:"#6366f1", color2:"#818cf8", price:2312.44,  network:"Ethereum" },
  { id:"btc",  name:"Bitcoin",   ticker:"BTC",  amount:"0.04821",  value:3095.53, change:-0.03, color:"#f59e0b", color2:"#fbbf24", price:64205.10, network:"Bitcoin"  },
  { id:"sol",  name:"Solana",    ticker:"SOL",  amount:"14.32",    value:2585.47, change:+4.21, color:"#a855f7", color2:"#c084fc", price:180.55,   network:"Solana"   },
  { id:"usdc", name:"USD Coin",  ticker:"USDC", amount:"492.81",   value:492.81,  change:+0.01, color:"#2775CA", color2:"#60a5fa", price:1.00,     network:"Ethereum" },
  { id:"matic",name:"Polygon",   ticker:"MATIC",amount:"284.12",   value:142.06,  change:+2.87, color:"#8b5cf6", color2:"#a78bfa", price:0.50,     network:"Polygon"  },
  { id:"avax", name:"Avalanche", ticker:"AVAX", amount:"3.87",     value:137.35,  change:+5.44, color:"#ef4444", color2:"#f87171", price:35.49,    network:"Avalanche"},
];

const MARKET_TOKENS = [
  { name:"TEL",  change:+22.36, color:"#38bdf8", letter:"T" },
  { name:"CRO",  change:+7.52,  color:"#6366f1", letter:"C" },
  { name:"INJ",  change:+7.09,  color:"#a855f7", letter:"I" },
  { name:"AVAX", change:+5.44,  color:"#ef4444", letter:"A" },
  { name:"MATIC",change:+3.18,  color:"#8b5cf6", letter:"M" },
  { name:"LINK", change:+1.90,  color:"#2775CA", letter:"L" },
  { name:"ARB",  change:-1.24,  color:"#22d3ee", letter:"A" },
];

const NOTIFICATIONS = [
  { id:1, title:"Transaction Confirmed", body:"Your ETH transfer of 0.0087 ETH has been confirmed on-chain.", time:"2m ago",   dot:"#4ade80" },
  { id:2, title:"Price Alert: BTC",      body:"Bitcoin crossed $65,000 — up 3.74% in the last hour.",         time:"18m ago",  dot:"#f59e0b" },
  { id:3, title:"Swap Complete",         body:"Swapped 50.00 USDC → 0.0216 ETH successfully.",                time:"1h ago",   dot:"#818cf8" },
  { id:4, title:"Security Notice",       body:"New device login detected from San Francisco, CA. Was this you?", time:"3h ago", dot:"#f87171" },
  { id:5, title:"Staking Reward",        body:"You earned 0.0004 ETH staking rewards. Keep staking to earn more.", time:"5h ago", dot:"#fbbf24" },
  { id:6, title:"Deposit Received",      body:"Received 0.0312 ETH from 0x9aB3…f12E.",                        time:"Yesterday",dot:"#4ade80" },
];

interface Tx {
  id: number; type: string; asset: string; amount: string; usd: string;
  from: string; date: string; dir: "in" | "out" | "neutral"; network: string;
}
const TX_HISTORY: Tx[] = [
  { id:1, type:"Received",       asset:"ETH",       amount:"+0.0312",   usd:"+$72.15",   from:"0x9aB3…f12E", date:"Today, 2:14 PM",      dir:"in",      network:"Ethereum"  },
  { id:2, type:"Sent",           asset:"USDC",      amount:"-25.00",    usd:"-$25.00",   from:"0xD4a7…88Bc", date:"Today, 9:41 AM",      dir:"out",     network:"Ethereum"  },
  { id:3, type:"Swap",           asset:"SOL → ETH", amount:"2.14 SOL",  usd:"-$386.38",  from:"Internal",    date:"Yesterday, 6:20 PM",  dir:"neutral", network:"Internal"  },
  { id:4, type:"Received",       asset:"SOL",       amount:"+5.00",     usd:"+$902.75",  from:"0xE21F…9aB1", date:"Jun 13, 4:05 PM",     dir:"in",      network:"Solana"    },
  { id:5, type:"Sent",           asset:"ETH",       amount:"-0.0087",   usd:"-$20.12",   from:"0x3Cc1…0042", date:"Jun 12, 11:30 AM",    dir:"out",     network:"Ethereum"  },
  { id:6, type:"Staking Reward", asset:"ETH",       amount:"+0.0004",   usd:"+$0.93",    from:"Staking Pool",date:"Jun 12, 7:14 AM",     dir:"in",      network:"Ethereum"  },
  { id:7, type:"Received",       asset:"USDC",      amount:"+150.00",   usd:"+$150.00",  from:"0xA88D…321F", date:"Jun 11, 3:15 PM",     dir:"in",      network:"Ethereum"  },
  { id:8, type:"Sent",           asset:"AVAX",      amount:"-0.75",     usd:"-$26.62",   from:"0xBb72…C32A", date:"Jun 10, 8:50 AM",     dir:"out",     network:"Avalanche" },
  { id:9, type:"Received",       asset:"MATIC",     amount:"+50.00",    usd:"+$25.00",   from:"0xF33A…210B", date:"Jun 9, 3:22 PM",      dir:"in",      network:"Polygon"   },
];

// ── Coin SVG Icons ────────────────────────────────────────────────────────────
function CoinIcon({ id, size = 44 }: { id: string; size?: number }) {
  const s = size;
  if (id === "eth") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <defs><radialGradient id="ethg" cx="35%" cy="30%"><stop offset="0%" stopColor="#818cf8"/><stop offset="100%" stopColor="#3730a3"/></radialGradient></defs>
      <circle cx="22" cy="22" r="22" fill="url(#ethg)"/>
      <polygon points="22,9 29,22 22,26.5 15,22" fill="white" opacity="0.92"/>
      <polygon points="22,28.5 29,23.5 22,36 15,23.5" fill="white" opacity="0.6"/>
    </svg>
  );
  if (id === "btc") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <defs><radialGradient id="btcg" cx="35%" cy="30%"><stop offset="0%" stopColor="#fcd34d"/><stop offset="100%" stopColor="#b45309"/></radialGradient></defs>
      <circle cx="22" cy="22" r="22" fill="url(#btcg)"/>
      <text x="22" y="30" textAnchor="middle" fill="white" fontSize="21" fontWeight="900" fontFamily="Arial">₿</text>
    </svg>
  );
  if (id === "sol") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <defs><linearGradient id="solg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#c084fc"/><stop offset="100%" stopColor="#6d28d9"/></linearGradient></defs>
      <circle cx="22" cy="22" r="22" fill="url(#solg)"/>
      <rect x="11" y="13" width="22" height="3.8" rx="1.9" fill="white" opacity="0.92"/>
      <rect x="11" y="20.1" width="22" height="3.8" rx="1.9" fill="white" opacity="0.72"/>
      <rect x="11" y="27.2" width="22" height="3.8" rx="1.9" fill="white" opacity="0.55"/>
    </svg>
  );
  if (id === "usdc") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <circle cx="22" cy="22" r="22" fill="#2775CA"/>
      <circle cx="22" cy="22" r="14" fill="none" stroke="white" strokeWidth="2.5" opacity="0.65"/>
      <text x="22" y="28" textAnchor="middle" fill="white" fontSize="15" fontWeight="900" fontFamily="Arial">$</text>
    </svg>
  );
  if (id === "matic") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <defs><linearGradient id="maticg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#a78bfa"/><stop offset="100%" stopColor="#5b21b6"/></linearGradient></defs>
      <circle cx="22" cy="22" r="22" fill="url(#maticg)"/>
      <polygon points="22,12 30,17 30,27 22,32 14,27 14,17" fill="none" stroke="white" strokeWidth="2.5" opacity="0.85"/>
      <polygon points="22,16 27,19 27,25 22,28 17,25 17,19" fill="white" opacity="0.35"/>
    </svg>
  );
  if (id === "avax") return (
    <svg width={s} height={s} viewBox="0 0 44 44" style={{ borderRadius: "50%", flexShrink: 0 }}>
      <defs><radialGradient id="avaxg" cx="35%" cy="30%"><stop offset="0%" stopColor="#f87171"/><stop offset="100%" stopColor="#991b1b"/></radialGradient></defs>
      <circle cx="22" cy="22" r="22" fill="url(#avaxg)"/>
      <polygon points="22,11 33,31 11,31" fill="none" stroke="white" strokeWidth="2.8" strokeLinejoin="round" opacity="0.9"/>
      <line x1="22" y1="31" x2="22" y2="20" stroke="white" strokeWidth="2.8" strokeLinecap="round" opacity="0.9"/>
    </svg>
  );
  const asset = ASSETS.find(a => a.id === id);
  const color = asset?.color ?? "#444";
  return (
    <div style={{ width: s, height: s, borderRadius: "50%", background: color, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:900, fontSize: s * 0.4, flexShrink: 0 }}>
      {id[0].toUpperCase()}
    </div>
  );
}

// ── QR Code (real pattern) ────────────────────────────────────────────────────
function QRCode({ size = 210 }: { size?: number }) {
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
  const cell = size / 21;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ borderRadius: 12, display: "block" }}>
      <rect width={size} height={size} fill="white" rx="12"/>
      {pattern.map((row, r) =>
        row.map((v, c) => v ? (
          <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill="#111"/>
        ) : null)
      )}
    </svg>
  );
}

// ── Sparkline ─────────────────────────────────────────────────────────────────
function Sparkline({ positive, width = 80, height = 36 }: { positive: boolean; width?: number; height?: number }) {
  const pts = positive
    ? [45,38,50,35,42,28,20,30,18,25,12,8,15,5,10,2]
    : [5,10,8,15,20,12,18,25,22,30,28,35,40,32,42,38];
  const n = pts.length;
  const max = Math.max(...pts), min = Math.min(...pts);
  const xStep = width / (n - 1);
  const coords = pts.map((p, i) => ({ x: i * xStep, y: height - ((p - min) / (max - min + 0.01)) * (height - 4) - 2 }));
  const d = coords.map((c, i) => (i === 0 ? `M${c.x},${c.y}` : `L${c.x},${c.y}`)).join(" ");
  const fill = d + ` L${width},${height} L0,${height} Z`;
  const color = positive ? "#4ade80" : "#f87171";
  const gid = `sg${positive ? 1 : 0}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35"/>
          <stop offset="100%" stopColor={color} stopOpacity="0.02"/>
        </linearGradient>
      </defs>
      <path d={fill} fill={`url(#${gid})`}/>
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={coords[n-1].x} cy={coords[n-1].y} r="3" fill={color}/>
    </svg>
  );
}

// ── BigSparkline (asset detail chart) ────────────────────────────────────────
function BigSparkline({ positive }: { positive: boolean }) {
  const pts = positive
    ? [42,35,48,32,40,25,18,28,15,22,10,5,12,3,8,0,4,7,2,5,1]
    : [2,6,4,9,14,8,16,22,18,28,24,32,38,30,40,36,42,38,44,40,46];
  const n = pts.length;
  const w = 340, h = 100;
  const max = Math.max(...pts), min = Math.min(...pts);
  const xStep = w / (n - 1);
  const coords = pts.map((p, i) => ({ x: i * xStep, y: h - ((p - min) / (max - min + 0.01)) * (h - 8) - 4 }));
  const d = coords.map((c, i) => (i === 0 ? `M${c.x},${c.y}` : `L${c.x},${c.y}`)).join(" ");
  const fill = d + ` L${w},${h} L0,${h} Z`;
  const color = positive ? "#4ade80" : "#f87171";
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block" }}>
      <defs>
        <linearGradient id="bsg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      <path d={fill} fill="url(#bsg)"/>
      <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={coords[n-1].x} cy={coords[n-1].y} r="4" fill={color}/>
      <circle cx={coords[n-1].x} cy={coords[n-1].y} r="8" fill={color} opacity="0.2"/>
    </svg>
  );
}

// ── Processing spinner ────────────────────────────────────────────────────────
function Processing({ label }: { label: string }) {
  return (
    <div style={{ padding: "60px 20px 80px", display:"flex", flexDirection:"column", alignItems:"center", gap: 20 }}>
      <div style={{ position:"relative", width:64, height:64 }}>
        <svg width="64" height="64" viewBox="0 0 64 64" className="spin-anim">
          <circle cx="32" cy="32" r="28" fill="none" stroke="#1e1e1e" strokeWidth="5"/>
          <path d="M 32 4 A 28 28 0 0 1 60 32" fill="none" stroke="#818cf8" strokeWidth="5" strokeLinecap="round"/>
        </svg>
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div style={{ width:24, height:24, borderRadius:"50%", background:"linear-gradient(135deg,#818cf8,#a855f7)" }}/>
        </div>
      </div>
      <p style={{ color:"white", fontWeight:700, fontSize:17, margin:0, letterSpacing:"-0.3px" }}>{label}</p>
      <p style={{ color:"#555", fontSize:13, margin:0 }}>This usually takes a few seconds</p>
    </div>
  );
}

// ── Success screen ────────────────────────────────────────────────────────────
function SuccessScreen({ title, subtitle, onDone }: { title: string; subtitle: string; onDone: () => void }) {
  return (
    <div style={{ padding:"60px 20px 48px", display:"flex", flexDirection:"column", alignItems:"center", gap:16 }}>
      <div className="success-pop" style={{ width:80, height:80, borderRadius:"50%", background:"linear-gradient(135deg,#22c55e,#16a34a)", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 0 40px rgba(34,197,94,0.35)" }}>
        <CheckIcon size={38}/>
      </div>
      <div style={{ textAlign:"center" }}>
        <p style={{ color:"white", fontWeight:800, fontSize:22, margin:"0 0 8px", letterSpacing:"-0.5px" }}>{title}</p>
        <p style={{ color:"#666", fontSize:14, margin:0, lineHeight:1.5 }}>{subtitle}</p>
      </div>
      <PrimaryBtn onClick={onDone} style={{ marginTop:8 }}>Done</PrimaryBtn>
    </div>
  );
}

// ── Shared UI ─────────────────────────────────────────────────────────────────
function PrimaryBtn({ children, onClick, disabled, style }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; style?: React.CSSProperties }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ width:"100%", padding:"16px", borderRadius:14, background: disabled ? "#1e1e1e" : "linear-gradient(135deg,#818cf8,#6366f1)", border:"none", color: disabled ? "#444" : "white", fontWeight:700, fontSize:16, cursor: disabled ? "not-allowed" : "pointer", letterSpacing:"-0.3px", transition:"opacity 0.15s", ...style }}>
      {children}
    </button>
  );
}
function GhostBtn({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button onClick={onClick} style={{ width:"100%", padding:"14px", borderRadius:14, background:"transparent", border:"1px solid #2a2a2a", color:"#888", fontWeight:600, fontSize:15, cursor:"pointer", letterSpacing:"-0.2px" }}>
      {children}
    </button>
  );
}
function Label({ children }: { children: React.ReactNode }) {
  return <p style={{ color:"#555", fontSize:12, fontWeight:600, letterSpacing:"0.05em", textTransform:"uppercase", margin:"0 0 8px" }}>{children}</p>;
}
function InputField({ value, onChange, placeholder, inputMode, style: s }: { value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]; style?: React.CSSProperties }) {
  return (
    <input
      value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      inputMode={inputMode}
      style={{ width:"100%", padding:"14px 16px", borderRadius:14, background:"#111", border:"1px solid #232323", color:"white", fontSize:16, fontFamily:"inherit", fontWeight:500, boxSizing:"border-box", ...s }}
    />
  );
}
function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0", borderBottom: last ? "none" : "1px solid #1e1e1e" }}>
      <span style={{ color:"#666", fontSize:13 }}>{label}</span>
      <span style={{ color:"white", fontSize:13, fontWeight:600 }}>{value}</span>
    </div>
  );
}
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p style={{ color:"white", fontSize:17, fontWeight:700, margin:"0 0 16px", letterSpacing:"-0.4px" }}>{children}</p>;
}
function InfoBadge({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ background:"rgba(251,191,36,0.08)", border:"1px solid rgba(251,191,36,0.18)", borderRadius:12, padding:"10px 14px", marginBottom:16 }}>
      <p style={{ color:"#fbbf24", fontSize:12, margin:0, lineHeight:1.5 }}>⚠️ {children}</p>
    </div>
  );
}
function AssetSelectDrop({ value, assets, onChange }: { value: Asset; assets: Asset[]; onChange: (a: Asset) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position:"relative", marginBottom:12 }}>
      <button onClick={() => setOpen(o => !o)} style={{ width:"100%", display:"flex", alignItems:"center", gap:12, padding:"12px 16px", borderRadius:14, background:"#111", border:"1px solid #232323", cursor:"pointer" }}>
        <CoinIcon id={value.id} size={32}/>
        <span style={{ color:"white", fontWeight:700, fontSize:15 }}>{value.ticker}</span>
        <span style={{ color:"#555", fontSize:13, flex:1, textAlign:"left" }}>{value.name}</span>
        <ChevronDownIcon/>
      </button>
      {open && (
        <div style={{ position:"absolute", top:"calc(100% + 6px)", left:0, right:0, background:"#161616", border:"1px solid #232323", borderRadius:14, zIndex:100, overflow:"hidden", boxShadow:"0 16px 40px rgba(0,0,0,0.6)" }}>
          {assets.map(a => (
            <button key={a.id} onClick={() => { onChange(a); setOpen(false); }}
              style={{ width:"100%", display:"flex", alignItems:"center", gap:12, padding:"12px 16px", background: a.id === value.id ? "#1e1e1e" : "transparent", border:"none", cursor:"pointer", borderBottom:"1px solid #1a1a1a" }}>
              <CoinIcon id={a.id} size={30}/>
              <span style={{ color:"white", fontWeight:600, fontSize:14 }}>{a.ticker}</span>
              <span style={{ color:"#555", fontSize:12, flex:1, textAlign:"left" }}>{a.name}</span>
              <span style={{ color:"#888", fontSize:13 }}>${fmt(a.price)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────
function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M3 10.5L12 3L21 10.5V21H15V15H9V21H3V10.5Z" fill={active?"#818cf8":"none"} stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinejoin="round"/>
    </svg>
  );
}
function TokensIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke={active?"#818cf8":"#555"} strokeWidth="2"/>
      <path d="M9 12H15M12 9V15" stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}
function SwapIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M7 16V4M7 4L4 7M7 4L10 7" stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17 8V20M17 20L14 17M17 20L20 17" stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function ActivityIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path d="M12 2V6M12 18V22M6 12H2M22 12H18" stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinecap="round"/>
      <circle cx="12" cy="12" r="4" fill={active?"#818cf8":"none"} stroke={active?"#818cf8":"#555"} strokeWidth="2"/>
    </svg>
  );
}
function SettingsIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="3" stroke={active?"#818cf8":"#555"} strokeWidth="2"/>
      <path d="M12 2V4M12 20V22M4.22 4.22L5.64 5.64M18.36 18.36L19.78 19.78M2 12H4M20 12H22M4.22 19.78L5.64 18.36M18.36 5.64L19.78 4.22" stroke={active?"#818cf8":"#555"} strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}
function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M12 2C8.13 2 5 5.13 5 9V15L3 17V18H21V17L19 15V9C19 5.13 15.87 2 12 2Z" stroke="#aaa" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M12 22C13.1 22 14 21.1 14 20H10C10 21.1 10.9 22 12 22Z" fill="#aaa"/>
    </svg>
  );
}
function ScanIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <path d="M3 7V3H7M17 3H21V7M21 17V21H17M7 21H3V17" stroke="#aaa" strokeWidth="2" strokeLinecap="round"/>
      <rect x="7" y="7" width="10" height="10" rx="2" stroke="#aaa" strokeWidth="2"/>
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M2 12C5 5 19 5 22 12C19 19 5 19 2 12Z" stroke="#666" strokeWidth="2"/>
      <circle cx="12" cy="12" r="3" stroke="#666" strokeWidth="2"/>
    </svg>
  );
}
function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path d="M3 3L21 21M10.5 10.6C10.2 11 10 11.5 10 12C10 13.1 10.9 14 12 14C12.5 14 13 13.8 13.4 13.5M7.4 7.5C5.4 8.8 4 10.3 3 12C5.3 15.9 8.4 18 12 18C13.8 18 15.5 17.4 17 16.4M9.9 5.2C10.6 5.1 11.3 5 12 5C15.6 5 18.7 7.1 21 11C20.4 12 19.6 13 18.7 13.8" stroke="#666" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}
function CheckIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M5 12L10 17L19 8" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function CopyIcon({ copied }: { copied: boolean }) {
  return copied ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M5 12L10 17L19 8" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" stroke="#888" strokeWidth="2"/><path d="M5 15H4C2.9 15 2 14.1 2 13V4C2 2.9 2.9 2 4 2H13C14.1 2 15 2.9 15 4V5" stroke="#888" strokeWidth="2"/></svg>
  );
}
function ChevronRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M9 18L15 12L9 6" stroke="#555" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}
function CardNavIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <rect x="2" y="5" width="20" height="14" rx="3" stroke={active ? "#818cf8" : "#555"} strokeWidth="2" fill={active ? "rgba(129,140,248,0.12)" : "none"}/>
      <path d="M2 10H22" stroke={active ? "#818cf8" : "#555"} strokeWidth="2"/>
      <rect x="5" y="14" width="4" height="2" rx="1" fill={active ? "#818cf8" : "#555"}/>
    </svg>
  );
}
function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 9L12 15L18 9" stroke="#888" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}
function ArrowUpIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 19V5M5 12L12 5L19 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}
function ArrowDownIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 5V19M19 12L12 19L5 12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}
function ArrowSwapIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M7 16V4M7 4L4 7M7 4L10 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M17 8V20M17 20L14 17M17 20L20 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
  );
}
function PlusCircleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2"/><path d="M12 8V16M8 12H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
  );
}

// ── Action Button (circular) ──────────────────────────────────────────────────
function ActionBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:8, background:"none", border:"none", cursor:"pointer", padding:0 }}>
      <div style={{ width:56, height:56, borderRadius:"50%", background:"#141414", border:"1px solid #252525", display:"flex", alignItems:"center", justifyContent:"center", color:"#a78bfa" }}>
        {icon}
      </div>
      <span style={{ color:"#888", fontSize:12, fontWeight:600, letterSpacing:"-0.1px" }}>{label}</span>
    </button>
  );
}

// ── Modal Shell ───────────────────────────────────────────────────────────────
function ModalShell({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.7)", display:"flex", alignItems:"flex-end", zIndex:80, backdropFilter:"blur(8px)", WebkitBackdropFilter:"blur(8px)" }}
    >
      <div className="slide-up" style={{ background:"#0e0e0e", borderTop:"1px solid #222", width:"100%", borderRadius:"24px 24px 0 0", maxHeight:"92vh", overflowY:"auto" }}>
        <div style={{ width:36, height:4, background:"#2a2a2a", borderRadius:99, margin:"12px auto 4px" }}/>
        {children}
      </div>
    </div>
  );
}
function ModalHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"12px 20px 4px" }}>
      {onBack && (
        <button onClick={onBack} style={{ background:"#1a1a1a", border:"none", borderRadius:10, padding:"6px 12px", color:"#aaa", cursor:"pointer", fontSize:13, fontWeight:600 }}>← Back</button>
      )}
      <p style={{ color:"white", fontWeight:800, fontSize:20, margin:0, letterSpacing:"-0.5px", flex:1 }}>{title}</p>
    </div>
  );
}

// ── SCREENS ───────────────────────────────────────────────────────────────────

function ActivityScreen({ txs }: { txs: Tx[] }) {
  const [filter, setFilter] = useState<"All" | "Sent" | "Received" | "Swap">("All");
  const filters = ["All", "Sent", "Received", "Swap"] as const;
  const txns = txs.filter(t =>
    filter === "All" ? true :
    filter === "Sent" ? t.dir === "out" :
    filter === "Received" ? t.dir === "in" :
    t.type === "Swap"
  );
  return (
    <div style={{ padding:"20px 0 0" }}>
      <div style={{ padding:"0 20px 16px" }}>
        <SectionTitle>Activity</SectionTitle>
        <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:4 }}>
          {filters.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ flexShrink:0, padding:"7px 16px", borderRadius:99, fontSize:13, fontWeight:600, cursor:"pointer", background: f === filter ? "#818cf8" : "#141414", color: f === filter ? "white" : "#666", border: f === filter ? "none" : "1px solid #252525", transition:"all 0.18s" }}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <div>
        {txns.map((tx, i) => (
          <div key={tx.id} style={{ display:"flex", alignItems:"center", gap:14, padding:"14px 20px", borderBottom: i < txns.length - 1 ? "1px solid #111" : "none" }}>
            <div style={{ width:44, height:44, borderRadius:"50%", background: tx.dir==="in"?"rgba(74,222,128,0.12)":tx.dir==="out"?"rgba(248,113,113,0.12)":"rgba(167,139,250,0.12)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <span style={{ color: tx.dir==="in"?"#4ade80":tx.dir==="out"?"#f87171":"#a78bfa", fontSize:16 }}>
                {tx.dir==="in" ? "↙" : tx.dir==="out" ? "↗" : "⇄"}
              </span>
            </div>
            <div style={{ flex:1 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                <div>
                  <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0, letterSpacing:"-0.2px" }}>{tx.type}</p>
                  <p style={{ color:"#555", fontSize:12, margin:"3px 0 0" }}>{tx.asset}</p>
                </div>
                <div style={{ textAlign:"right" }}>
                  <p style={{ color: tx.dir==="in"?"#4ade80":tx.dir==="out"?"#f87171":"#a78bfa", fontWeight:700, fontSize:14, margin:0 }}>{tx.usd}</p>
                  <p style={{ color:"#444", fontSize:11, margin:"3px 0 0" }}>{tx.amount}</p>
                </div>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", marginTop:5 }}>
                <span style={{ color:"#444", fontSize:11 }}>{tx.from}</span>
                <span style={{ color:"#333", fontSize:11 }}>{tx.date}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EarnScreen() {
  const pools = [
    { id:"eth", apr:"4.2%",  lock:"Flexible",   tvl:"$2.4B",  min:"0.01 ETH"  },
    { id:"sol", apr:"6.8%",  lock:"Flexible",   tvl:"$890M",  min:"0.1 SOL"   },
    { id:"usdc",apr:"8.1%",  lock:"30d lock",   tvl:"$1.1B",  min:"100 USDC"  },
    { id:"matic",apr:"11.4%",lock:"90d lock",   tvl:"$340M",  min:"500 MATIC" },
    { id:"avax",apr:"5.9%",  lock:"Flexible",   tvl:"$520M",  min:"0.5 AVAX"  },
  ];
  const totalEarned = 1284.37;
  return (
    <div style={{ padding:"20px 20px 0" }}>
      <SectionTitle>Earn</SectionTitle>
      <div style={{ background:"linear-gradient(135deg, rgba(129,140,248,0.15), rgba(168,85,247,0.1))", border:"1px solid rgba(129,140,248,0.2)", borderRadius:20, padding:"20px", marginBottom:20 }}>
        <p style={{ color:"#888", fontSize:12, fontWeight:600, letterSpacing:"0.05em", textTransform:"uppercase", margin:"0 0 6px" }}>Total Earned</p>
        <p style={{ color:"white", fontSize:32, fontWeight:800, margin:"0 0 2px", letterSpacing:"-1px" }}>${fmt(totalEarned)}</p>
        <p style={{ color:"#4ade80", fontSize:13, fontWeight:600, margin:0 }}>+$28.40 this month</p>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        {pools.map(p => {
          const asset = ASSETS.find(a => a.id === p.id)!;
          return (
            <div key={p.id} style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, padding:"16px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:14 }}>
                <CoinIcon id={p.id} size={40}/>
                <div style={{ flex:1 }}>
                  <p style={{ color:"white", fontWeight:700, fontSize:15, margin:0 }}>{asset.name}</p>
                  <p style={{ color:"#555", fontSize:12, margin:"2px 0 0" }}>{p.lock} · Min {p.min}</p>
                </div>
                <div style={{ textAlign:"right" }}>
                  <p style={{ color:"#4ade80", fontWeight:800, fontSize:18, margin:0 }}>{p.apr}</p>
                  <p style={{ color:"#555", fontSize:11, margin:"2px 0 0" }}>APR</p>
                </div>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:12 }}>
                <span style={{ color:"#555", fontSize:12 }}>TVL: {p.tvl}</span>
                <span style={{ color:"#555", fontSize:12 }}>Your balance: {asset.amount} {asset.ticker}</span>
              </div>
              <button style={{ width:"100%", padding:"12px", borderRadius:12, background:"rgba(129,140,248,0.1)", border:"1px solid rgba(129,140,248,0.2)", color:"#818cf8", fontWeight:700, fontSize:14, cursor:"pointer" }}>
                Stake {asset.ticker}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CardScreen({ onReceive }: { onReceive: () => void }) {
  const [frozen, setFrozen] = useState(false);
  const [showNum, setShowNum] = useState(false);

  const cardTxns = [
    { id:1, name:"Apple Store",         cat:"Apps & Games",  amount:"-$4.99",    date:"Today, 11:02 AM",     icon:"🍎" },
    { id:2, name:"Spotify Premium",     cat:"Subscriptions", amount:"-$9.99",    date:"Today, 7:30 AM",      icon:"🎵" },
    { id:3, name:"Uber",                cat:"Transport",     amount:"-$24.18",   date:"Yesterday, 10:44 PM", icon:"🚗" },
    { id:4, name:"Amazon",              cat:"Shopping",      amount:"-$147.62",  date:"Jun 20, 3:12 PM",     icon:"📦" },
    { id:5, name:"Coinbase Exchange",   cat:"Crypto",        amount:"+$500.00",  date:"Jun 19, 9:01 AM",     icon:"💸" },
  ];

  return (
    <div style={{ padding:"20px 20px 0" }}>
      <SectionTitle>My Card</SectionTitle>

      {/* Card Visual */}
      <div style={{ background:"linear-gradient(135deg,#1a1a2e 0%,#16213e 50%,#0f3460 100%)", borderRadius:24, padding:"24px", marginBottom:16, position:"relative", overflow:"hidden" }}>
        <div style={{ position:"absolute", top:-40, right:-40, width:160, height:160, borderRadius:"50%", background:"rgba(99,102,241,0.18)", pointerEvents:"none" }}/>
        <div style={{ position:"absolute", bottom:-50, left:-30, width:180, height:180, borderRadius:"50%", background:"rgba(168,85,247,0.12)", pointerEvents:"none" }}/>
        {frozen && (
          <div style={{ position:"absolute", inset:0, background:"rgba(0,0,0,0.55)", backdropFilter:"blur(3px)", borderRadius:24, display:"flex", alignItems:"center", justifyContent:"center", zIndex:2 }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:40, marginBottom:8 }}>🔒</div>
              <p style={{ color:"white", fontWeight:800, fontSize:16, margin:0 }}>Card Frozen</p>
              <p style={{ color:"#aaa", fontSize:13, margin:"4px 0 0" }}>Tap unfreeze to reactivate</p>
            </div>
          </div>
        )}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:32, position:"relative", zIndex:1 }}>
          <span style={{ color:"white", fontWeight:900, fontSize:20, letterSpacing:-0.5 }}>NovaPay</span>
          <div style={{ display:"flex" }}>
            <div style={{ width:32, height:32, borderRadius:"50%", background:"#ef4444", opacity:0.9 }}/>
            <div style={{ width:32, height:32, borderRadius:"50%", background:"#fbbf24", opacity:0.9, marginLeft:-14 }}/>
          </div>
        </div>
        <p style={{ color:"rgba(255,255,255,0.55)", fontFamily:"monospace", fontSize:17, letterSpacing:4, margin:"0 0 22px", position:"relative", zIndex:1 }}>
          {showNum ? "4821  7743  9912  4821" : "••••  ••••  ••••  4821"}
        </p>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end", position:"relative", zIndex:1 }}>
          <div>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:10, margin:0, textTransform:"uppercase", letterSpacing:1 }}>Card Holder</p>
            <p style={{ color:"white", fontSize:14, fontWeight:700, margin:"2px 0 0" }}>My Wallet</p>
          </div>
          <div style={{ textAlign:"center" }}>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:10, margin:0, textTransform:"uppercase", letterSpacing:1 }}>Expires</p>
            <p style={{ color:"white", fontSize:14, fontWeight:700, margin:"2px 0 0" }}>09/29</p>
          </div>
          <div style={{ textAlign:"right" }}>
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:10, margin:0, textTransform:"uppercase", letterSpacing:1 }}>Status</p>
            <p style={{ color: frozen ? "#f87171" : "#4ade80", fontSize:14, fontWeight:700, margin:"2px 0 0" }}>{frozen ? "Frozen" : "Active"}</p>
          </div>
        </div>
      </div>

      {/* Card Actions */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:20 }}>
        {[
          { label:"Top Up",   icon:"📥", action: onReceive },
          { label: frozen ? "Unfreeze" : "Freeze", icon: frozen ? "🔓" : "🔒", action: () => setFrozen(f => !f) },
          { label: showNum ? "Hide" : "Show #", icon:"👁", action: () => setShowNum(s => !s) },
        ].map(btn => (
          <button key={btn.label} onClick={btn.action} style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:16, padding:"14px 6px", display:"flex", flexDirection:"column", alignItems:"center", gap:6, cursor:"pointer" }}>
            <span style={{ fontSize:22 }}>{btn.icon}</span>
            <span style={{ color:"#aaa", fontSize:12, fontWeight:600 }}>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Spending Limits */}
      <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, padding:16, marginBottom:16 }}>
        <p style={{ color:"white", fontWeight:700, fontSize:15, margin:"0 0 14px" }}>Spending Limits</p>
        {[
          { label:"Daily Spend",    used: 142.18,  total: 1000 },
          { label:"Daily Transfer", used: 285.00,  total: 2500  },
          { label:"Monthly",        used: 1247.50, total: 5000  },
        ].map(l => (
          <div key={l.label} style={{ marginBottom:14 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <span style={{ color:"#666", fontSize:12 }}>{l.label}</span>
              <span style={{ color:"#aaa", fontSize:12, fontFamily:"monospace" }}>${fmt(l.used)} / ${fmt(l.total)}</span>
            </div>
            <div style={{ height:5, background:"#1e1e1e", borderRadius:99, overflow:"hidden" }}>
              <div style={{ height:"100%", width:`${Math.min((l.used/l.total)*100, 100)}%`, background:"linear-gradient(90deg,#818cf8,#a855f7)", borderRadius:99 }}/>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Card Transactions */}
      <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, overflow:"hidden", marginBottom:8 }}>
        <p style={{ color:"white", fontWeight:700, fontSize:15, margin:0, padding:"16px 16px 12px" }}>Recent Transactions</p>
        {cardTxns.map((tx, i) => (
          <div key={tx.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 16px", borderTop:"1px solid #161616" }}>
            <div style={{ width:40, height:40, borderRadius:12, background:"#1a1a1a", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>{tx.icon}</div>
            <div style={{ flex:1 }}>
              <p style={{ color:"white", fontWeight:600, fontSize:13, margin:0 }}>{tx.name}</p>
              <p style={{ color:"#444", fontSize:11, margin:"2px 0 0" }}>{tx.cat} · {tx.date}</p>
            </div>
            <span style={{ color: tx.amount.startsWith("+") ? "#4ade80" : "#aaa", fontSize:13, fontWeight:700 }}>{tx.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TokensScreen({ onAsset }: { onAsset: (a: Asset) => void }) {
  const [search, setSearch] = useState("");
  const filtered = ASSETS.filter(a =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.ticker.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <div style={{ padding:"20px 20px 0" }}>
      <SectionTitle>Tokens</SectionTitle>
      <div style={{ position:"relative", marginBottom:16 }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ position:"absolute", left:14, top:"50%", transform:"translateY(-50%)" }}>
          <circle cx="11" cy="11" r="7" stroke="#555" strokeWidth="2"/>
          <path d="M20 20L16.7 16.7" stroke="#555" strokeWidth="2" strokeLinecap="round"/>
        </svg>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search tokens..."
          style={{ width:"100%", padding:"12px 16px 12px 38px", borderRadius:14, background:"#111", border:"1px solid #232323", color:"white", fontSize:15, fontFamily:"inherit", boxSizing:"border-box" }}/>
      </div>
      <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, overflow:"hidden" }}>
        {filtered.map((a, i) => (
          <button key={a.id} onClick={() => onAsset(a)}
            style={{ width:"100%", display:"flex", alignItems:"center", gap:14, padding:"14px 16px", background:"none", border:"none", borderBottom: i < filtered.length - 1 ? "1px solid #161616" : "none", cursor:"pointer" }}>
            <CoinIcon id={a.id} size={42}/>
            <div style={{ flex:1, textAlign:"left" }}>
              <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0, letterSpacing:"-0.2px" }}>{a.name}</p>
              <p style={{ color:"#555", fontSize:12, margin:"2px 0 0" }}>{a.amount} {a.ticker}</p>
            </div>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
              <Sparkline positive={a.change >= 0} width={60} height={28}/>
              <span style={{ color: a.change >= 0 ? "#4ade80" : "#f87171", fontSize:12, fontWeight:700 }}>
                {a.change >= 0 ? "+" : ""}{a.change.toFixed(2)}%
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsScreen() {
  const [haptics, setHaptics] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [testnet, setTestnet] = useState(false);

  const Toggle = ({ on, onToggle }: { on: boolean; onToggle: () => void }) => (
    <button onClick={onToggle} style={{ width:48, height:28, borderRadius:99, background: on ? "#818cf8" : "#2a2a2a", border:"none", cursor:"pointer", position:"relative", transition:"background 0.2s" }}>
      <div style={{ position:"absolute", top:3, left: on ? 23 : 3, width:22, height:22, borderRadius:"50%", background:"white", transition:"left 0.2s", boxShadow:"0 2px 6px rgba(0,0,0,0.3)" }}/>
    </button>
  );
  const SettingRow = ({ label, sub, right }: { label: string; sub?: string; right: React.ReactNode }) => (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 0", borderBottom:"1px solid #111" }}>
      <div>
        <p style={{ color:"white", fontSize:15, fontWeight:600, margin:0 }}>{label}</p>
        {sub && <p style={{ color:"#555", fontSize:12, margin:"3px 0 0" }}>{sub}</p>}
      </div>
      {right}
    </div>
  );
  return (
    <div style={{ padding:"20px" }}>
      <SectionTitle>Settings</SectionTitle>

      <div style={{ background:"linear-gradient(135deg,rgba(99,102,241,0.12),rgba(168,85,247,0.08))", border:"1px solid rgba(99,102,241,0.2)", borderRadius:20, padding:20, marginBottom:24, display:"flex", alignItems:"center", gap:14 }}>
        <div style={{ width:52, height:52, borderRadius:"50%", background:"linear-gradient(135deg,#818cf8,#6366f1)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:24 }}>👤</div>
        <div>
          <p style={{ color:"white", fontWeight:800, fontSize:16, margin:0 }}>My Wallet</p>
          <p style={{ color:"#555", fontSize:12, margin:"3px 0 0", fontFamily:"monospace" }}>{WALLET_ADDRESS.slice(0,14)}…{WALLET_ADDRESS.slice(-6)}</p>
        </div>
      </div>

      <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, padding:"0 16px", marginBottom:16 }}>
        <SettingRow label="Haptic Feedback" sub="Vibrate on interactions" right={<Toggle on={haptics} onToggle={() => setHaptics(h => !h)}/>}/>
        <SettingRow label="Push Notifications" sub="Price alerts & transactions" right={<Toggle on={notifications} onToggle={() => setNotifications(n => !n)}/>}/>
        <SettingRow label="Testnet Mode" sub="Show test networks" right={<Toggle on={testnet} onToggle={() => setTestnet(t => !t)}/>}/>
      </div>

      <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:18, overflow:"hidden", marginBottom:16 }}>
        {[
          { label:"Security & Privacy", icon:"🔐" },
          { label:"Connected Apps",     icon:"🔗" },
          { label:"Networks",           icon:"🌐" },
          { label:"Currency",           icon:"💱" },
          { label:"Recovery Phrase",    icon:"🗝️" },
        ].map((item, i, arr) => (
          <button key={item.label} style={{ width:"100%", display:"flex", alignItems:"center", gap:14, padding:"15px 16px", background:"none", border:"none", borderBottom: i < arr.length - 1 ? "1px solid #161616" : "none", cursor:"pointer" }}>
            <span style={{ fontSize:20 }}>{item.icon}</span>
            <span style={{ color:"white", fontSize:15, fontWeight:600, flex:1, textAlign:"left" }}>{item.label}</span>
            <ChevronRightIcon/>
          </button>
        ))}
      </div>

      <p style={{ color:"#333", fontSize:12, textAlign:"center", margin:"20px 0 0" }}>NovaPay v1.0.0 · Simulator</p>
    </div>
  );
}

// ── Asset Detail Modal ────────────────────────────────────────────────────────
function AssetDetailModal({ asset, onClose, onSend, onReceive }: { asset: Asset; onClose: () => void; onSend: () => void; onReceive: () => void }) {
  const ranges = ["1H","1D","1W","1M","1Y"] as const;
  const [range, setRange] = useState<typeof ranges[number]>("1W");
  return (
    <ModalShell onClose={onClose}>
      <div style={{ padding:"16px 20px 40px" }}>
        <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:20 }}>
          <CoinIcon id={asset.id} size={48}/>
          <div style={{ flex:1 }}>
            <p style={{ color:"white", fontWeight:800, fontSize:20, margin:0, letterSpacing:"-0.5px" }}>{asset.name}</p>
            <p style={{ color:"#555", fontSize:13, margin:"2px 0 0" }}>{asset.network}</p>
          </div>
          <div style={{ textAlign:"right" }}>
            <p style={{ color: asset.change >= 0 ? "#4ade80" : "#f87171", fontSize:14, fontWeight:700, margin:0 }}>
              {asset.change >= 0 ? "+" : ""}{asset.change.toFixed(2)}%
            </p>
            <p style={{ color:"#555", fontSize:12, margin:"2px 0 0" }}>24h</p>
          </div>
        </div>

        <div style={{ marginBottom:20 }}>
          <p style={{ color:"white", fontSize:34, fontWeight:900, margin:"0 0 2px", letterSpacing:"-1.5px" }}>${fmt(asset.value)}</p>
          <p style={{ color:"#555", fontSize:13, margin:0 }}>{asset.amount} {asset.ticker} · ${ fmt(asset.price) } per {asset.ticker}</p>
        </div>

        <div style={{ borderRadius:16, overflow:"hidden", marginBottom:12, background:"#0a0a0a", padding:"16px 0 8px" }}>
          <BigSparkline positive={asset.change >= 0}/>
        </div>

        <div style={{ display:"flex", gap:8, marginBottom:20 }}>
          {ranges.map(r => (
            <button key={r} onClick={() => setRange(r)} style={{ flex:1, padding:"7px 0", borderRadius:10, fontSize:12, fontWeight:700, cursor:"pointer", background: r === range ? "#1e1e1e" : "transparent", color: r === range ? "white" : "#555", border: "none", transition:"all 0.18s" }}>{r}</button>
          ))}
        </div>

        <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:16, padding:"0 16px", marginBottom:20 }}>
          <Row label="Holdings" value={`${asset.amount} ${asset.ticker}`}/>
          <Row label="Value" value={`$${fmt(asset.value)}`}/>
          <Row label="Price" value={`$${fmt(asset.price)}`}/>
          <Row label="Network" value={asset.network} last/>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
          <button onClick={onSend} style={{ padding:"14px", borderRadius:14, background:"rgba(248,113,113,0.1)", border:"1px solid rgba(248,113,113,0.2)", color:"#f87171", fontWeight:700, fontSize:15, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
            <ArrowUpIcon/> Send
          </button>
          <button onClick={onReceive} style={{ padding:"14px", borderRadius:14, background:"rgba(74,222,128,0.1)", border:"1px solid rgba(74,222,128,0.2)", color:"#4ade80", fontWeight:700, fontSize:15, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8 }}>
            <ArrowDownIcon/> Receive
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

// ── Send Modal ────────────────────────────────────────────────────────────────
function SendModal({ initialAsset, onClose, onSent }: { initialAsset?: Asset; onClose: () => void; onSent: (asset: Asset, amt: string, addr: string, usdValue: number) => void }) {
  const [step, setStep] = useState<SendStep>(initialAsset ? "details" : "asset");
  const [asset, setAsset] = useState<Asset>(initialAsset ?? ASSETS[0]);
  const [addr, setAddr] = useState("");
  const [amt, setAmt] = useState("");

  const doSend = () => {
    setStep("processing");
    setTimeout(() => {
      onSent(asset, amt, addr, (parseFloat(amt) || 0) * asset.price);
      setStep("success");
    }, 2400);
  };
  const reset = () => { setStep("asset"); setAddr(""); setAmt(""); };

  if (step === "processing") return <ModalShell onClose={() => {}}><Processing label="Sending transaction…"/></ModalShell>;
  if (step === "success") return (
    <ModalShell onClose={onClose}>
      <SuccessScreen title="Sent Successfully" subtitle={`${amt} ${asset.ticker} → ${shortAddr(addr)}`} onDone={onClose}/>
    </ModalShell>
  );
  return (
    <ModalShell onClose={onClose}>
      {step === "asset" && (
        <div style={{ padding:"16px 20px 40px" }}>
          <ModalHeader title="Send Crypto"/>
          <p style={{ color:"#555", fontSize:13, padding:"4px 20px 12px" }}>Select asset to send</p>
          {ASSETS.map(a => (
            <button key={a.id} onClick={() => { setAsset(a); setStep("details"); }}
              style={{ width:"100%", display:"flex", alignItems:"center", gap:12, padding:"14px 20px", background:"none", border:"none", borderBottom:"1px solid #111", cursor:"pointer" }}>
              <CoinIcon id={a.id} size={42}/>
              <div style={{ flex:1, textAlign:"left" }}>
                <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0 }}>{a.name}</p>
                <p style={{ color:"#555", fontSize:12, margin:"2px 0 0" }}>{a.amount} {a.ticker}</p>
              </div>
              <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0 }}>${fmt(a.value)}</p>
            </button>
          ))}
        </div>
      )}
      {step === "details" && (
        <div style={{ padding:"16px 20px 40px" }}>
          <ModalHeader title={`Send ${asset.ticker}`} onBack={() => { reset(); }}/>
          <div style={{ padding:"4px 0 16px" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16, padding:"10px 14px", background:"#111", border:"1px solid #1e1e1e", borderRadius:14 }}>
              <CoinIcon id={asset.id} size={32}/>
              <div>
                <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0 }}>{asset.name}</p>
                <p style={{ color:"#555", fontSize:12, margin:0 }}>Balance: {asset.amount} {asset.ticker}</p>
              </div>
            </div>
            <Label>Recipient Address</Label>
            <InputField value={addr} onChange={setAddr} placeholder="0x… or ENS name"/>
            <div style={{ height:12 }}/>
            <Label>Amount ({asset.ticker})</Label>
            <div style={{ position:"relative" }}>
              <InputField value={amt} onChange={setAmt} placeholder="0.00" inputMode="decimal"/>
              <button onClick={() => setAmt(asset.amount.replace(/,/g,""))} style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", background:"#2a2a2a", border:"none", borderRadius:8, color:"#aaa", padding:"5px 10px", fontSize:12, fontWeight:700, cursor:"pointer" }}>MAX</button>
            </div>
            {amt && <p style={{ color:"#555", fontSize:12, margin:"6px 0 0" }}>≈ ${fmt(parseFloat(amt)||0 * asset.price)}</p>}
            <div style={{ height:20 }}/>
            <PrimaryBtn onClick={() => { if (addr && amt) setStep("confirm"); }} disabled={!addr || !amt}>Continue</PrimaryBtn>
          </div>
        </div>
      )}
      {step === "confirm" && (
        <div style={{ padding:"16px 20px 40px" }}>
          <ModalHeader title="Confirm Transfer" onBack={() => setStep("details")}/>
          <div style={{ padding:"4px 0 0" }}>
            <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:16, padding:"0 16px", marginBottom:16 }}>
              <Row label="From" value={shortAddr(WALLET_ADDRESS)}/>
              <Row label="To" value={shortAddr(addr)}/>
              <Row label="Amount" value={`${amt} ${asset.ticker}`}/>
              <Row label="USD Value" value={`$${fmt((parseFloat(amt)||0) * asset.price)}`}/>
              <Row label="Network" value={asset.network}/>
              <Row label="Est. Gas Fee" value="~$2.14" last/>
            </div>
            <InfoBadge>Double-check the recipient address. Blockchain transactions cannot be reversed.</InfoBadge>
            <PrimaryBtn onClick={doSend}>Confirm & Send</PrimaryBtn>
            <div style={{ height:10 }}/>
            <GhostBtn onClick={() => setStep("details")}>Go Back</GhostBtn>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

// ── Receive Modal ─────────────────────────────────────────────────────────────
function ReceiveModal({ onClose }: { onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [selAsset, setSelAsset] = useState<Asset>(ASSETS[0]);
  const copy = () => {
    navigator.clipboard?.writeText(WALLET_ADDRESS).catch(() => {});
    setCopied(true); setTimeout(() => setCopied(false), 2200);
  };
  return (
    <ModalShell onClose={onClose}>
      <div style={{ padding:"16px 20px 48px" }}>
        <ModalHeader title="Receive"/>
        <div style={{ padding:"4px 0 0" }}>
          <div style={{ marginBottom:16 }}>
            <Label>Select Network</Label>
            <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:4 }}>
              {ASSETS.slice(0,4).map(a => (
                <button key={a.id} onClick={() => setSelAsset(a)}
                  style={{ flexShrink:0, display:"flex", alignItems:"center", gap:8, padding:"8px 14px", borderRadius:99, background: selAsset.id === a.id ? "rgba(129,140,248,0.15)" : "#141414", border: selAsset.id === a.id ? "1px solid rgba(129,140,248,0.35)" : "1px solid #252525", cursor:"pointer" }}>
                  <CoinIcon id={a.id} size={20}/>
                  <span style={{ color: selAsset.id === a.id ? "#818cf8" : "#888", fontSize:13, fontWeight:700 }}>{a.ticker}</span>
                </button>
              ))}
            </div>
          </div>
          <div style={{ display:"flex", justifyContent:"center", marginBottom:20 }}>
            <div style={{ background:"white", padding:16, borderRadius:20 }}>
              <QRCode size={180}/>
            </div>
          </div>
          <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:14, padding:"12px 16px", marginBottom:16 }}>
            <p style={{ color:"#555", fontSize:11, fontWeight:600, letterSpacing:"0.05em", textTransform:"uppercase", margin:"0 0 6px" }}>Your {selAsset.ticker} Address</p>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
              <p style={{ color:"white", fontSize:13, fontWeight:500, margin:0, fontFamily:"monospace", wordBreak:"break-all", flex:1, lineHeight:1.5 }}>{WALLET_ADDRESS}</p>
              <button onClick={copy} style={{ background:"none", border:"none", cursor:"pointer", padding:"4px 4px 0 16px", flexShrink:0 }}>
                <CopyIcon copied={copied}/>
              </button>
            </div>
            {copied && <p style={{ color:"#4ade80", fontSize:12, fontWeight:600, margin:"6px 0 0" }}>✓ Copied!</p>}
          </div>
          <p style={{ color:"#444", fontSize:12, textAlign:"center", lineHeight:1.6, margin:"0 0 16px" }}>
            Only send {selAsset.ticker} to this address.<br/>Sending other assets may result in permanent loss.
          </p>
          <PrimaryBtn onClick={copy}>{copied ? "✓ Copied!" : "Copy Address"}</PrimaryBtn>
        </div>
      </div>
    </ModalShell>
  );
}

// ── Swap Modal ────────────────────────────────────────────────────────────────
function SwapModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<SwapStep>("config");
  const [from, setFrom] = useState<Asset>(ASSETS[0]);
  const [to, setTo] = useState<Asset>(ASSETS[1]);
  const [amt, setAmt] = useState("");
  const receiveAmt = amt ? fmt((parseFloat(amt)||0) * from.price / to.price, 4) : "";
  const doSwap = () => { setStep("processing"); setTimeout(() => setStep("success"), 2600); };

  if (step === "processing") return <ModalShell onClose={() => {}}><Processing label="Swapping tokens…"/></ModalShell>;
  if (step === "success") return (
    <ModalShell onClose={onClose}>
      <SuccessScreen title="Swap Complete" subtitle={`${amt} ${from.ticker} → ${receiveAmt} ${to.ticker}`} onDone={onClose}/>
    </ModalShell>
  );
  return (
    <ModalShell onClose={onClose}>
      {step === "config" && (
        <div style={{ padding:"16px 20px 40px" }}>
          <ModalHeader title="Swap"/>
          <div style={{ padding:"4px 0 0" }}>
            <Label>From</Label>
            <AssetSelectDrop value={from} assets={ASSETS} onChange={setFrom}/>
            <InputField value={amt} onChange={setAmt} placeholder="0.00" inputMode="decimal"/>
            {amt && <p style={{ color:"#555", fontSize:12, margin:"6px 0 0" }}>≈ ${fmt((parseFloat(amt)||0) * from.price)}</p>}
            <div style={{ display:"flex", justifyContent:"center", margin:"14px 0" }}>
              <button onClick={() => { const t = from; setFrom(to); setTo(t); }} style={{ width:40, height:40, borderRadius:"50%", background:"#1a1a1a", border:"1px solid #2a2a2a", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
                <ArrowSwapIcon/>
              </button>
            </div>
            <Label>To</Label>
            <AssetSelectDrop value={to} assets={ASSETS} onChange={setTo}/>
            {receiveAmt && (
              <div style={{ background:"rgba(129,140,248,0.08)", border:"1px solid rgba(129,140,248,0.15)", borderRadius:12, padding:"10px 14px", margin:"12px 0", display:"flex", justifyContent:"space-between" }}>
                <span style={{ color:"#555", fontSize:13 }}>You receive ~</span>
                <span style={{ color:"white", fontSize:13, fontWeight:700 }}>{receiveAmt} {to.ticker}</span>
              </div>
            )}
            <div style={{ height:16 }}/>
            <PrimaryBtn onClick={() => { if (amt && from.id !== to.id) setStep("confirm"); }} disabled={!amt || from.id === to.id}>Preview Swap</PrimaryBtn>
          </div>
        </div>
      )}
      {step === "confirm" && (
        <div style={{ padding:"16px 20px 40px" }}>
          <ModalHeader title="Confirm Swap" onBack={() => setStep("config")}/>
          <div style={{ padding:"4px 0 0" }}>
            <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:16, padding:"0 16px", marginBottom:16 }}>
              <Row label="You Pay" value={`${amt} ${from.ticker}`}/>
              <Row label="You Receive" value={`~${receiveAmt} ${to.ticker}`}/>
              <Row label="Rate" value={`1 ${from.ticker} = ${fmt(from.price/to.price,4)} ${to.ticker}`}/>
              <Row label="Price Impact" value="<0.01%"/>
              <Row label="Slippage" value="0.5%"/>
              <Row label="Est. Gas Fee" value="~$1.88" last/>
            </div>
            <InfoBadge>Rates are indicative. Final amount may vary slightly based on market conditions.</InfoBadge>
            <PrimaryBtn onClick={doSwap}>Confirm Swap</PrimaryBtn>
            <div style={{ height:10 }}/>
            <GhostBtn onClick={() => setStep("config")}>Go Back</GhostBtn>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

// ── Buy Modal ─────────────────────────────────────────────────────────────────
function BuyModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<BuyStep>("config");
  const [asset, setAsset] = useState<Asset>(ASSETS[0]);
  const [usdAmt, setUsdAmt] = useState("100");
  const presets = ["50","100","250","500","1000","2500"];
  const cryptoAmt = usdAmt ? fmt((parseFloat(usdAmt)||0) / asset.price, 6) : "";
  const doBuy = () => { setStep("processing"); setTimeout(() => setStep("success"), 2200); };

  if (step === "processing") return <ModalShell onClose={() => {}}><Processing label="Processing payment…"/></ModalShell>;
  if (step === "success") return (
    <ModalShell onClose={onClose}>
      <SuccessScreen title="Purchase Complete" subtitle={`Bought ${cryptoAmt} ${asset.ticker} for $${usdAmt}`} onDone={onClose}/>
    </ModalShell>
  );
  return (
    <ModalShell onClose={onClose}>
      <div style={{ padding:"16px 20px 40px" }}>
        <ModalHeader title="Buy Crypto"/>
        <div style={{ padding:"4px 0 0" }}>
          <Label>Select Asset</Label>
          <AssetSelectDrop value={asset} assets={ASSETS} onChange={setAsset}/>
          <Label>Amount (USD)</Label>
          <div style={{ position:"relative", marginBottom: cryptoAmt ? 4 : 16 }}>
            <span style={{ position:"absolute", left:16, top:"50%", transform:"translateY(-50%)", color:"#555", fontSize:20, fontWeight:700 }}>$</span>
            <InputField value={usdAmt} onChange={setUsdAmt} placeholder="0.00" inputMode="decimal" style={{ paddingLeft:34 }}/>
          </div>
          {cryptoAmt && <p style={{ color:"#555", fontSize:12, margin:"0 0 12px" }}>≈ {cryptoAmt} {asset.ticker}</p>}
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:16 }}>
            {presets.map(v => (
              <button key={v} onClick={() => setUsdAmt(v)} style={{ padding:"9px 0", borderRadius:12, background: usdAmt===v ? "#818cf8" : "#141414", border: usdAmt===v ? "none" : "1px solid #252525", color: usdAmt===v ? "white" : "#666", fontWeight:700, fontSize:13, cursor:"pointer" }}>${v}</button>
            ))}
          </div>
          <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:14, padding:"12px 16px", marginBottom:20, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:36, height:24, borderRadius:4, background:"#1a1a6e", display:"flex", alignItems:"center", justifyContent:"center" }}>
                <span style={{ color:"white", fontSize:10, fontWeight:900 }}>VISA</span>
              </div>
              <div>
                <p style={{ color:"white", fontSize:13, fontWeight:600, margin:0 }}>Visa •••• 4821</p>
                <p style={{ color:"#555", fontSize:11, margin:"2px 0 0" }}>Default payment method</p>
              </div>
            </div>
            <ChevronRightIcon/>
          </div>
          <PrimaryBtn onClick={doBuy} disabled={!usdAmt || parseFloat(usdAmt) <= 0}>Buy {asset.ticker}</PrimaryBtn>
        </div>
      </div>
    </ModalShell>
  );
}

// ── Notifications Drawer ──────────────────────────────────────────────────────
function NotificationsModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell onClose={onClose}>
      <div style={{ padding:"16px 0 40px" }}>
        <ModalHeader title="Notifications"/>
        <div style={{ marginTop:12 }}>
          {NOTIFICATIONS.map((n, i) => (
            <div key={n.id} style={{ display:"flex", gap:14, padding:"14px 20px", borderBottom: i < NOTIFICATIONS.length - 1 ? "1px solid #111" : "none" }}>
              <div style={{ width:10, height:10, borderRadius:"50%", background:n.dot, marginTop:5, flexShrink:0 }}/>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:4 }}>
                  <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0 }}>{n.title}</p>
                  <span style={{ color:"#444", fontSize:11, flexShrink:0, marginLeft:8 }}>{n.time}</span>
                </div>
                <p style={{ color:"#666", fontSize:13, margin:0, lineHeight:1.5 }}>{n.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ModalShell>
  );
}

// ── Edit Balance Modal ────────────────────────────────────────────────────────
function EditBalanceModal({ current, onSave, onClose }: { current: number; onSave: (v: number) => void; onClose: () => void }) {
  const [val, setVal] = useState(current.toFixed(2));
  const save = () => {
    const n = parseFloat(val.replace(/[^0-9.]/g, ""));
    if (!isNaN(n) && n >= 0) onSave(n);
    onClose();
  };
  return (
    <ModalShell onClose={onClose}>
      <div style={{ padding:"16px 20px 48px" }}>
        <ModalHeader title="Edit Balance"/>
        <div style={{ padding:"12px 0 0" }}>
          <p style={{ color:"#555", fontSize:13, margin:"0 0 20px", lineHeight:1.6 }}>
            Set your displayed portfolio balance. This is for simulation purposes only.
          </p>
          <Label>Balance (USD)</Label>
          <div style={{ position:"relative", marginBottom:20 }}>
            <span style={{ position:"absolute", left:16, top:"50%", transform:"translateY(-50%)", color:"#555", fontSize:20, fontWeight:700 }}>$</span>
            <InputField value={val} onChange={setVal} placeholder="0.00" inputMode="decimal" style={{ paddingLeft:34 }}/>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:20 }}>
            {["10000","100000","1000000","5000000","10000000","19847109"].map(v => (
              <button key={v} onClick={() => setVal(parseFloat(v).toFixed(2))} style={{ padding:"9px 4px", borderRadius:12, background:"#141414", border:"1px solid #252525", color:"#888", fontWeight:600, fontSize:11, cursor:"pointer" }}>
                ${parseInt(v).toLocaleString()}
              </button>
            ))}
          </div>
          <PrimaryBtn onClick={save}>Save Balance</PrimaryBtn>
          <div style={{ height:10 }}/>
          <GhostBtn onClick={onClose}>Cancel</GhostBtn>
        </div>
      </div>
    </ModalShell>
  );
}

// ── Portfolio Donut ───────────────────────────────────────────────────────────
function PortfolioDonut({ assets }: { assets: Asset[] }) {
  const total = assets.reduce((s, a) => s + a.value, 0);
  let angle = -90;
  const slices = assets.map(a => {
    const pct = a.value / total;
    const start = angle;
    angle += pct * 360;
    return { ...a, pct, startAngle: start, endAngle: angle };
  });
  const toXY = (deg: number, r: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: 50 + r * Math.cos(rad), y: 50 + r * Math.sin(rad) };
  };
  const arc = (s: typeof slices[0]) => {
    const p1 = toXY(s.startAngle, 38);
    const p2 = toXY(s.endAngle, 38);
    const p3 = toXY(s.endAngle, 26);
    const p4 = toXY(s.startAngle, 26);
    const large = s.pct > 0.5 ? 1 : 0;
    return `M ${p1.x} ${p1.y} A 38 38 0 ${large} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A 26 26 0 ${large} 0 ${p4.x} ${p4.y} Z`;
  };
  return (
    <svg width="100" height="100" viewBox="0 0 100 100">
      <defs>
        <filter id="glow"><feGaussianBlur stdDeviation="2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      {slices.map(s => (
        <path key={s.id} d={arc(s)} fill={s.color} opacity="0.85" filter="url(#glow)"/>
      ))}
    </svg>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [balance, setBalance] = useState(loadBalance);
  const [txHistory, setTxHistory] = useState<Tx[]>(TX_HISTORY);
  const [tab, setTab] = useState<Tab>("home");
  const [modal, setModal] = useState<Modal>(null);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [detailAsset, setDetailAsset] = useState<Asset>(ASSETS[0]);
  const [notifCount] = useState(3);

  const handleSent = useCallback((asset: Asset, amt: string, addr: string, usdValue: number) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit", hour12:true });
    const newTx: Tx = {
      id: Date.now(),
      type: "Sent",
      asset: asset.ticker,
      amount: `-${parseFloat(amt).toFixed(asset.ticker === "USDC" ? 2 : 6)} ${asset.ticker}`,
      usd: `-$${fmt(usdValue)}`,
      from: shortAddr(addr),
      date: `Today, ${timeStr}`,
      dir: "out",
      network: asset.network,
    };
    setTxHistory(prev => [newTx, ...prev]);
    setBalance(prev => {
      const next = Math.max(0, prev - usdValue);
      saveBalance(next);
      return next;
    });
  }, []);

  const tapCountRef = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBalanceTap = useCallback(() => {
    tapCountRef.current += 1;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    if (tapCountRef.current >= TAP_COUNT_NEEDED) {
      tapCountRef.current = 0;
      setModal("editBalance");
    } else {
      tapTimer.current = setTimeout(() => { tapCountRef.current = 0; }, TAP_RESET_MS);
    }
  }, []);

  const close = () => setModal(null);
  const openAsset = (a: Asset) => { setDetailAsset(a); setModal("asset"); };

  const { whole, dec } = fmtWhole(balance);
  const totalChange = -1.35;

  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <div style={{ minHeight:"100vh", background:"#000", display:"flex", flexDirection:"column", alignItems:"center" }}>
      <div style={{ width:"100%", maxWidth:430, minHeight:"100dvh", background:"#000", display:"flex", flexDirection:"column", position:"relative", overflow:"hidden" }}>

        {/* ── STATUS BAR SPACER ── */}
        <div style={{ height:"env(safe-area-inset-top, 44px)", background:"#000" }}/>

        {/* ── TOP BAR ── */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 20px 8px", flexShrink:0 }}>
          <button style={{ display:"flex", alignItems:"center", gap:8, background:"none", border:"none", cursor:"pointer" }}>
            <div style={{ width:32, height:32, borderRadius:"50%", background:"linear-gradient(135deg,#818cf8,#6366f1)", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <span style={{ color:"white", fontSize:14, fontWeight:800 }}>N</span>
            </div>
            <div>
              <p style={{ color:"white", fontSize:14, fontWeight:700, margin:0, letterSpacing:"-0.3px" }}>My Wallet</p>
              <p style={{ color:"#555", fontSize:11, margin:0, fontFamily:"monospace" }}>0x3fA8…c9D2</p>
            </div>
          </button>
          <div style={{ display:"flex", gap:10, alignItems:"center" }}>
            <button onClick={() => setModal("notifications")} style={{ position:"relative", width:36, height:36, borderRadius:"50%", background:"#141414", border:"1px solid #252525", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
              <BellIcon/>
              {notifCount > 0 && (
                <div style={{ position:"absolute", top:1, right:1, width:16, height:16, borderRadius:"50%", background:"#f87171", display:"flex", alignItems:"center", justifyContent:"center" }}>
                  <span style={{ color:"white", fontSize:9, fontWeight:900 }}>{notifCount}</span>
                </div>
              )}
            </button>
            <button onClick={() => setModal("qr")} style={{ width:36, height:36, borderRadius:"50%", background:"#141414", border:"1px solid #252525", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
              <ScanIcon/>
            </button>
          </div>
        </div>

        {/* ── SCROLLABLE CONTENT ── */}
        <div style={{ flex:1, overflowY:"auto", paddingBottom:100, WebkitOverflowScrolling:"touch" }}>

          {/* ── HOME ── */}
          {tab === "home" && (
            <>
              {/* Balance Hero */}
              <div style={{ textAlign:"center", padding:"20px 20px 0", position:"relative" }}>
                <div style={{ position:"absolute", top:0, left:"50%", transform:"translateX(-50%)", width:380, height:240, background:"radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.18) 0%, rgba(168,85,247,0.1) 40%, transparent 70%)", pointerEvents:"none", borderRadius:"0 0 50% 50%" }}/>
                <button onClick={handleBalanceTap} style={{ background:"none", border:"none", cursor:"pointer", display:"inline-flex", alignItems:"flex-start", gap:2, position:"relative" }}>
                  <span style={{ color:"#888", fontSize:18, fontWeight:700, marginTop:12 }}>$</span>
                  <span style={{ color:"white", fontSize:58, fontWeight:900, lineHeight:1, letterSpacing:"-3px" }}>
                    {balanceVisible ? whole : "••,•••,•••"}
                  </span>
                  <span style={{ color:"#444", fontSize:34, fontWeight:900, marginTop:18, letterSpacing:"-1px" }}>
                    .{balanceVisible ? dec : "••"}
                  </span>
                </button>
                <div style={{ display:"flex", justifyContent:"center", alignItems:"center", gap:8, marginTop:10, marginBottom:24 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:6, background:"rgba(248,113,113,0.1)", border:"1px solid rgba(248,113,113,0.2)", borderRadius:99, padding:"6px 12px" }}>
                    <span style={{ color:"#f87171", fontSize:13, fontWeight:700 }}>▾ {Math.abs(totalChange).toFixed(2)}%</span>
                    <span style={{ color:"#444", fontSize:12 }}>today</span>
                  </div>
                  <button onClick={() => setBalanceVisible(v => !v)} style={{ width:32, height:32, borderRadius:"50%", background:"#141414", border:"1px solid #252525", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" }}>
                    {balanceVisible ? <EyeIcon/> : <EyeOffIcon/>}
                  </button>
                </div>
              </div>

              {/* Portfolio Chart strip */}
              <div style={{ padding:"0 20px 24px", display:"flex", alignItems:"center", gap:16 }}>
                <PortfolioDonut assets={ASSETS}/>
                <div style={{ flex:1 }}>
                  {ASSETS.slice(0,4).map(a => (
                    <div key={a.id} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                      <div style={{ width:8, height:8, borderRadius:"50%", background:a.color, flexShrink:0 }}/>
                      <span style={{ color:"#888", fontSize:11, flex:1 }}>{a.ticker}</span>
                      <span style={{ color:"#555", fontSize:11 }}>{((a.value / ASSETS.reduce((s,x)=>s+x.value,0))*100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ padding:"0 20px 28px" }}>
                <div style={{ display:"flex", justifyContent:"space-around" }}>
                  <ActionBtn icon={<ArrowUpIcon/>}   label="Send"    onClick={() => setModal("send")}/>
                  <ActionBtn icon={<ArrowDownIcon/>} label="Receive" onClick={() => setModal("receive")}/>
                  <ActionBtn icon={<ArrowSwapIcon/>} label="Swap"    onClick={() => setModal("swap")}/>
                  <ActionBtn icon={<PlusCircleIcon/>}label="Buy"     onClick={() => setModal("buy")}/>
                </div>
              </div>

              {/* Market Strip */}
              <div style={{ padding:"0 0 4px" }}>
                <div style={{ display:"flex", alignItems:"center", gap:4, padding:"0 20px", marginBottom:10 }}>
                  <span style={{ color:"white", fontSize:15, fontWeight:700, letterSpacing:"-0.3px" }}>Market</span>
                  <ChevronRightIcon/>
                </div>
                <div style={{ display:"flex", gap:10, overflowX:"auto", padding:"0 20px 8px" }}>
                  {/* Fear/Greed gauge */}
                  <div style={{ flexShrink:0, background:"#111", border:"1px solid #1e1e1e", borderRadius:18, padding:"12px 14px", width:90 }}>
                    <svg width="58" height="36" viewBox="0 0 58 36" style={{ marginBottom:6, display:"block" }}>
                      <path d="M7 32 A 22 22 0 0 1 51 32" fill="none" stroke="#1e1e1e" strokeWidth="6" strokeLinecap="round"/>
                      <path d="M7 32 A 22 22 0 0 1 51 32" fill="none" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" strokeDasharray="69.1" strokeDashoffset="34.6"/>
                      <text x="29" y="30" textAnchor="middle" fill="white" fontSize="12" fontWeight="900" fontFamily="inherit">49</text>
                    </svg>
                    <p style={{ color:"white", fontSize:11, fontWeight:700, margin:0 }}>Mood</p>
                    <p style={{ color:"#555", fontSize:10, margin:0 }}>Neutral</p>
                  </div>
                  {MARKET_TOKENS.map(t => (
                    <button key={t.name} style={{ flexShrink:0, background:"#111", border:"1px solid #1e1e1e", borderRadius:18, padding:"12px 14px", width:90, cursor:"pointer", textAlign:"left" }}>
                      <div style={{ width:40, height:40, borderRadius:12, background:t.color, display:"flex", alignItems:"center", justifyContent:"center", color:"white", fontWeight:900, fontSize:16, marginBottom:8 }}>{t.letter}</div>
                      <p style={{ color:"white", fontSize:12, fontWeight:700, margin:0 }}>{t.name}</p>
                      <p style={{ color: t.change > 0 ? "#4ade80" : "#f87171", fontSize:11, fontWeight:700, margin:"2px 0 0" }}>{t.change > 0 ? "+" : ""}{t.change.toFixed(2)}%</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Assets List */}
              <div style={{ padding:"20px 20px 0" }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
                  <SectionTitle>Assets</SectionTitle>
                  <button onClick={() => setTab("activity")} style={{ background:"none", border:"none", cursor:"pointer", color:"#818cf8", fontSize:13, fontWeight:600 }}>History</button>
                </div>
                <div style={{ background:"#111", border:"1px solid #1e1e1e", borderRadius:20, overflow:"hidden" }}>
                  {ASSETS.map((a, i) => (
                    <button key={a.id} onClick={() => openAsset(a)}
                      style={{ width:"100%", display:"flex", alignItems:"center", gap:14, padding:"14px 16px", background:"none", border:"none", borderBottom: i < ASSETS.length - 1 ? "1px solid #161616" : "none", cursor:"pointer" }}>
                      <CoinIcon id={a.id} size={44}/>
                      <div style={{ flex:1, textAlign:"left" }}>
                        <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0, letterSpacing:"-0.2px" }}>{a.name}</p>
                        <p style={{ color:"#555", fontSize:12, margin:"3px 0 0" }}>{a.amount} {a.ticker}</p>
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                          <Sparkline positive={a.change >= 0}/>
                          <div style={{ textAlign:"right" }}>
                            <p style={{ color:"white", fontWeight:700, fontSize:14, margin:0, letterSpacing:"-0.2px" }}>${fmt(a.value)}</p>
                            <p style={{ color: a.change >= 0 ? "#4ade80" : "#f87171", fontSize:12, fontWeight:700, margin:"3px 0 0" }}>
                              {a.change >= 0 ? "+" : ""}{a.change.toFixed(2)}%
                            </p>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "card"     && <CardScreen onReceive={() => setModal("receive")}/>}
          {tab === "earn"     && <EarnScreen/>}
          {tab === "activity" && <ActivityScreen txs={txHistory}/>}
          {tab === "settings" && <SettingsScreen/>}

        </div>

        {/* ── BOTTOM NAV ── */}
        <div style={{ position:"absolute", bottom:0, left:0, right:0, background:"rgba(8,8,8,0.95)", borderTop:"1px solid #1a1a1a", backdropFilter:"blur(20px)", WebkitBackdropFilter:"blur(20px)", display:"flex", justifyContent:"space-around", padding:"10px 8px", paddingBottom:"calc(10px + env(safe-area-inset-bottom, 16px))" }}>
          {([
            { id:"home",     label:"Home",     Icon:HomeIcon     },
            { id:"card",     label:"Card",     Icon:CardNavIcon  },
            { id:"earn",     label:"Earn",     Icon:SwapIcon     },
            { id:"activity", label:"Activity", Icon:ActivityIcon },
            { id:"settings", label:"Settings", Icon:SettingsIcon },
          ] as { id: Tab; label: string; Icon: React.ComponentType<{active:boolean}> }[]).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button key={id} onClick={() => setTab(id)} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4, background:"none", border:"none", cursor:"pointer", padding:"4px 10px", position:"relative" }}>
                {active && <div style={{ position:"absolute", top:-10, left:"50%", transform:"translateX(-50%)", width:32, height:3, borderRadius:99, background:"#818cf8" }}/>}
                <Icon active={active}/>
                <span style={{ fontSize:10, fontWeight:700, color: active ? "#818cf8" : "#444", letterSpacing:"-0.1px" }}>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ── MODALS ── */}
        {modal === "send"          && <SendModal onClose={close} onSent={handleSent}/>}
        {modal === "receive"       && <ReceiveModal onClose={close}/>}
        {modal === "swap"          && <SwapModal onClose={close}/>}
        {modal === "buy"           && <BuyModal onClose={close}/>}
        {modal === "notifications" && <NotificationsModal onClose={close}/>}
        {modal === "editBalance"   && <EditBalanceModal current={balance} onSave={v => { setBalance(v); saveBalance(v); }} onClose={close}/>}
        {modal === "qr"            && <ReceiveModal onClose={close}/>}
        {modal === "asset"         && (
          <AssetDetailModal
            asset={detailAsset}
            onClose={close}
            onSend={() => { close(); setTimeout(() => setModal("send"), 120); }}
            onReceive={() => { close(); setTimeout(() => setModal("receive"), 120); }}
          />
        )}
      </div>
    </div>
  );
}
