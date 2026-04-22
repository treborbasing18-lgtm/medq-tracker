import { useState, useEffect, useCallback, useRef } from "react";

const WATCHLIST = [
  { symbol: "AAPL", name: "Apple Inc.", beta: 0.85, sector: "Tech" },
  { symbol: "MSFT", name: "Microsoft Corp.", beta: 0.78, sector: "Tech" },
  { symbol: "PG", name: "Procter & Gamble", beta: 0.52, sector: "Consumer" },
  { symbol: "JNJ", name: "Johnson & Johnson", beta: 0.55, sector: "Healthcare" },
  { symbol: "KO", name: "Coca-Cola Co.", beta: 0.48, sector: "Consumer" },
  { symbol: "WMT", name: "Walmart Inc.", beta: 0.59, sector: "Retail" },
];

const BASE_PRICES = { AAPL: 213.4, MSFT: 378.9, PG: 162.3, JNJ: 157.8, KO: 68.4, WMT: 91.2 };

function genPrice(base, beta) {
  return +(base * (1 + ((Math.random() - 0.495) * beta * 0.8) / 100)).toFixed(2);
}

function genRSI() { return +(25 + Math.random() * 55).toFixed(1); }

const HEADLINES = [
  "Strong earnings beat expectations","Analyst upgrades price target","Supply chain concerns linger",
  "CEO optimism drives investor sentiment","Regulatory scrutiny announced","New product launch imminent",
  "Dividend increase confirmed","Market share gains reported","Macro headwinds persist","Congressional trade alert filed",
];
const SOURCES = ["X/Twitter","SEC Filing","Reuters","Bloomberg","CNBC","Finnhub","Earnings Call","Cong. Alert","WSJ","FT"];

function genSentiment() {
  return Array.from({ length: 10 }, (_, i) => ({
    score: +(Math.random() * 2 - 1).toFixed(3),
    decay: +(1 / (1 + i * 0.4)).toFixed(3),
    headline: HEADLINES[i], source: SOURCES[i], age: `${i * 18 + 5}m ago`,
  }));
}

function computeConf(rsi, items, sector) {
  const w1 = sector === "Tech" ? 0.7 : 0.6, w2 = 1 - w1;
  const T = +(1 - rsi / 100).toFixed(4);
  const S = +(items.reduce((a, s) => a + s.score * s.decay, 0) / items.length).toFixed(4);
  return { C: +(w1 * T + w2 * S).toFixed(4), T, S, w1, w2 };
}

function getSignal(C, rsi, S) {
  if (C > 0.35 && rsi < 42 && S > 0.2) return { label: "STRONG BUY", color: "#00ff88", icon: "▲▲" };
  if (C > 0.2 && rsi < 55) return { label: "BUY", color: "#44ffaa", icon: "▲" };
  if (C < -0.25) return { label: "STRONG SELL", color: "#ff1144", icon: "▼▼" };
  if (C < -0.1 || rsi > 72) return { label: "SELL", color: "#ff4466", icon: "▼" };
  return { label: "HOLD", color: "#ffcc44", icon: "◆" };
}

function buildStock(s, prevPrice) {
  const price = genPrice(prevPrice || BASE_PRICES[s.symbol], s.beta);
  const prev = prevPrice || BASE_PRICES[s.symbol];
  const change = +(price - prev).toFixed(2);
  const changePct = +((change / prev) * 100).toFixed(3);
  const rsi = genRSI();
  const si = genSentiment();
  const avgS = +(si.reduce((a, b) => a + b.score * b.decay, 0) / si.length).toFixed(4);
  const conf = computeConf(rsi, si, s.sector);
  return { ...s, price, change, changePct, rsi, si, avgS, conf, signal: getSignal(conf.C, rsi, avgS) };
}

function Sparkline({ data, color }) {
  if (!data || data.length < 2) return <div style={{ height: 36 }} />;
  const min = Math.min(...data), max = Math.max(...data), r = max - min || 1;
  const W = 120, H = 36;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - ((v - min) / r) * (H - 6) - 3}`).join(" ");
  const id = `sg${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg width={W} height={H}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.3" /><stop offset="100%" stopColor={color} stopOpacity="0" />
      </linearGradient></defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill={`url(#${id})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Gauge({ v }) {
  const pct = Math.min(Math.max((v + 0.5), 0), 1);
  const ang = -135 + pct * 270;
  const c = v > 0.25 ? "#00ff88" : v > 0 ? "#ffcc44" : "#ff4466";
  return (
    <div style={{ width: 80, height: 52 }}>
      <svg width="80" height="52" viewBox="0 0 80 52">
        <path d="M8,48 A36,36 0 1,1 72,48" fill="none" stroke="#1a2035" strokeWidth="7" strokeLinecap="round" />
        <path d="M8,48 A36,36 0 1,1 72,48" fill="none" stroke={c} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${pct * 113} 113`} style={{ transition: "all 0.6s ease" }} />
        <g transform={`rotate(${ang},40,48)`}>
          <line x1="40" y1="48" x2="40" y2="18" stroke={c} strokeWidth="2" strokeLinecap="round" />
          <circle cx="40" cy="48" r="3" fill={c} />
        </g>
        <text x="40" y="50" textAnchor="middle" fill={c} fontSize="9" fontFamily="'DM Mono',monospace" fontWeight="700">
          {v > 0 ? "+" : ""}{(v * 100).toFixed(1)}
        </text>
      </svg>
    </div>
  );
}

function AlertItem({ a, dismiss }) {
  const cols = { "STRONG BUY": "#00ff88", BUY: "#44ffaa", SELL: "#ff4466", "STRONG SELL": "#ff1144", "CIRCUIT BREAKER": "#ff6600", INFO: "#6699cc" };
  const c = cols[a.type] || "#6699cc";
  return (
    <div style={{ display: "flex", gap: 10, padding: "9px 14px", borderLeft: `3px solid ${c}`, background: `${c}09`, marginBottom: 6, borderRadius: "0 6px 6px 0", animation: "slideIn 0.3s ease" }}>
      <div style={{ fontSize: 14, minWidth: 24 }}>{a.icon}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 10, color: c, fontFamily: "'DM Mono',monospace", fontWeight: 700 }}>{a.type} · {a.symbol}</div>
        <div style={{ fontSize: 10, color: "#778899", marginTop: 2 }}>{a.msg}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
        <span style={{ fontSize: 9, color: "#334455", fontFamily: "'DM Mono',monospace" }}>{a.time}</span>
        <button onClick={() => dismiss(a.id)} style={{ background: "none", border: "none", color: "#334455", cursor: "pointer", fontSize: 10 }}>✕</button>
      </div>
    </div>
  );
}

function StockCard({ s, sel, onClick }) {
  const up = s.change >= 0;
  const c = s.signal.color;
  return (
    <div onClick={onClick} style={{ background: sel ? "#0c1828" : "#070d19", border: `1px solid ${sel ? c + "55" : "#0c1828"}`, borderRadius: 10, padding: "13px 15px", cursor: "pointer", transition: "all 0.2s", position: "relative", overflow: "hidden" }}>
      {sel && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,transparent,${c},transparent)` }} />}
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#ddeeff", fontFamily: "'DM Mono',monospace", letterSpacing: 1 }}>{s.symbol}</div>
          <div style={{ fontSize: 9, color: "#334466", marginTop: 1 }}>{s.name}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#ddeeff", fontFamily: "'DM Mono',monospace" }}>${s.price.toFixed(2)}</div>
          <div style={{ fontSize: 9, color: up ? "#00ff88" : "#ff4466", fontFamily: "'DM Mono',monospace" }}>{up ? "▲" : "▼"} {Math.abs(s.changePct).toFixed(3)}%</div>
        </div>
      </div>
      <div style={{ marginTop: 10, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <Sparkline data={s.hist} color={up ? "#00ff88" : "#ff4466"} />
        <div style={{ fontSize: 9, fontWeight: 800, color: c, background: c + "18", border: `1px solid ${c}44`, borderRadius: 4, padding: "3px 7px", fontFamily: "'DM Mono',monospace" }}>{s.signal.icon} {s.signal.label}</div>
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
        {[["RSI", s.rsi, s.rsi < 40 ? "#00ff88" : s.rsi > 70 ? "#ff4466" : "#ffcc44"], ["β", s.beta, s.beta < 1 ? "#00ff88" : "#ff4466"], ["C", (s.conf.C > 0 ? "+" : "") + (s.conf.C * 100).toFixed(1), c]].map(([l, v, col]) => (
          <div key={l} style={{ fontSize: 9, color: "#334455" }}>{l} <span style={{ color: col, fontFamily: "'DM Mono',monospace" }}>{v}</span></div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [stocks, setStocks] = useState(() =>
    WATCHLIST.map(s => { const st = buildStock(s, null); return { ...st, hist: [st.price] }; })
  );
  const [sel, setSel] = useState("AAPL");
  const [alerts, setAlerts] = useState([]);
  const [broken, setBroken] = useState(false);
  const [dayLoss, setDayLoss] = useState(0);
  const [notif, setNotif] = useState({ imessage: true, messenger: false, pushover: true });
  const [paper, setPaper] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [aiText, setAiText] = useState("");
  const [aiLoad, setAiLoad] = useState(false);
  const aidRef = useRef(0);
  const priceRef = useRef({});
  WATCHLIST.forEach(s => { if (!priceRef.current[s.symbol]) priceRef.current[s.symbol] = BASE_PRICES[s.symbol]; });

  const pushAlert = useCallback((type, symbol, msg, icon = "🔔") => {
    const id = ++aidRef.current;
    const time = new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setAlerts(prev => [{ id, type, symbol, msg, icon, time }, ...prev].slice(0, 60));
  }, []);

  useEffect(() => {
    if (broken) return;
    const iv = setInterval(() => {
      setStocks(prev => prev.map(s => {
        const ns = buildStock(s, priceRef.current[s.symbol]);
        priceRef.current[s.symbol] = ns.price;
        const hist = [...(s.hist || []), ns.price].slice(-32);
        if (ns.changePct < -1.5) {
          setDayLoss(dl => {
            const next = +(dl + Math.abs(ns.changePct) * 0.012).toFixed(3);
            if (next >= 2.0) { setBroken(true); pushAlert("CIRCUIT BREAKER", "ALL", "Daily loss ≥ 2%. Bot halted. Manual intervention required.", "🛑"); }
            return next;
          });
        }
        if (ns.signal.label === "STRONG BUY" && ns.conf.C > 0.38) pushAlert("STRONG BUY", ns.symbol, `$${ns.price} · RSI ${ns.rsi} · Conf +${(ns.conf.C * 100).toFixed(1)}`, "🌟");
        else if (ns.signal.label === "STRONG SELL") pushAlert("STRONG SELL", ns.symbol, `$${ns.price} · RSI ${ns.rsi} · Conf ${(ns.conf.C * 100).toFixed(1)}`, "⚠️");
        return { ...ns, hist };
      }));
    }, 2800);
    return () => clearInterval(iv);
  }, [broken, pushAlert]);

  const stock = stocks.find(s => s.symbol === sel) || stocks[0];

  const runAI = async () => {
    if (!stock) return;
    setAiLoad(true); setTab("ai"); setAiText("");
    try {
      const prompt = `You are a quantitative analyst using the MEDQ Framework (Modular Event-Driven Quant). Analyze this live stock data:

Stock: ${stock.symbol} (${stock.name}) | Sector: ${stock.sector} | Beta: ${stock.beta}
Price: $${stock.price} | Change: ${stock.changePct > 0 ? "+" : ""}${stock.changePct}%
RSI: ${stock.rsi} | Signal: ${stock.signal.label}
Confidence Score C = ${stock.conf.w1}×T + ${stock.conf.w2}×S = ${stock.conf.C > 0 ? "+" : ""}${(stock.conf.C * 100).toFixed(2)}
  Technical Momentum T: ${(stock.conf.T * 100).toFixed(2)} [weight ${stock.conf.w1}]
  Weighted Sentiment S: ${(stock.conf.S * 100).toFixed(2)} [weight ${stock.conf.w2}]
Top News (FinBERT-scored):
${stock.si.slice(0, 4).map((n, i) => `  ${i + 1}. [${n.source}] "${n.headline}" → ${n.score > 0 ? "+" : ""}${(n.score * 100).toFixed(0)}% (decay: ${n.decay})`).join("\n")}
Mode: ${paper ? "Paper Trading (safe)" : "LIVE"} | Circuit Breaker: ${broken ? "TRIGGERED" : "Active (2% limit)"}

Write a structured 3-section report:

1. TECHNICAL VERDICT
Interpret the RSI level, momentum score, and confidence formula result. Is the stock oversold/overbought?

2. SENTIMENT ANALYSIS  
Interpret the weighted FinBERT news scores. Which sources are most market-moving?

3. RECOMMENDATION
Specific buy/hold/sell advice for a stability-focused investor (Beta < 1.0 preference). Include price action suggestion and risk note.

Be direct, concise, and quantitative. Format each section with its heading.`;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, messages: [{ role: "user", content: prompt }] })
      });
      const data = await res.json();
      setAiText(data.content?.map(b => b.text || "").join("\n") || "Analysis unavailable.");
    } catch { setAiText("⚠️ AI analysis unavailable. Check connectivity."); }
    setAiLoad(false);
  };

  const TABS = ["dashboard", "sentiment", "alerts", "ai", "settings"];
  const up = stock?.change >= 0;

  return (
    <div style={{ minHeight: "100vh", background: "#030912", color: "#c0d4f0", fontFamily: "'DM Sans','Segoe UI',sans-serif", backgroundImage: "radial-gradient(ellipse at 15% 0%,#091628 0%,transparent 55%),radial-gradient(ellipse at 85% 100%,#091220 0%,transparent 55%)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;700&family=DM+Sans:wght@300;400;600;700;800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:#030912}::-webkit-scrollbar-thumb{background:#182030;border-radius:2px}
        @keyframes slideIn{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:translateX(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.3}}
        @keyframes scanline{0%{transform:translateY(-200%)}100%{transform:translateY(200vh)}}
        button:hover{opacity:0.85}
      `}</style>

      {/* Scan line effect */}
      <div style={{ position:"fixed",top:0,left:0,right:0,height:1,background:"linear-gradient(90deg,transparent,#00ff8812,transparent)",animation:"scanline 10s linear infinite",pointerEvents:"none",zIndex:999 }} />

      {/* HEADER */}
      <header style={{ borderBottom:"1px solid #0c1828",padding:"13px 22px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,background:"#030912ee",backdropFilter:"blur(14px)",zIndex:100 }}>
        <div style={{ display:"flex",alignItems:"center",gap:11 }}>
          <div style={{ width:34,height:34,borderRadius:9,background:"linear-gradient(135deg,#00ff88,#0077ff)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:900,color:"#030912" }}>◈</div>
          <div>
            <div style={{ fontSize:13,fontWeight:800,color:"#ddeeff",letterSpacing:1.5,fontFamily:"'DM Mono',monospace" }}>MEDQ TRACKER</div>
            <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5 }}>MODULAR EVENT-DRIVEN QUANT · 2026</div>
          </div>
        </div>
        <div style={{ display:"flex",alignItems:"center",gap:14 }}>
          {broken && <div style={{ fontSize:10,color:"#ff6600",fontWeight:800,background:"#ff660012",border:"1px solid #ff660040",borderRadius:6,padding:"4px 10px",animation:"pulse 1.4s infinite" }}>🛑 CIRCUIT BREAKER</div>}
          <div style={{ fontSize:10,color:paper?"#ffcc44":"#00ff88",fontWeight:700,background:paper?"#ffcc4412":"#00ff8812",border:`1px solid ${paper?"#ffcc4440":"#00ff8840"}`,borderRadius:6,padding:"4px 10px" }}>
            {paper ? "📄 PAPER MODE" : "⚡ LIVE MODE"}
          </div>
          <div style={{ display:"flex",alignItems:"center",gap:5 }}>
            <div style={{ width:6,height:6,borderRadius:"50%",background:broken?"#ff4466":"#00ff88",animation:broken?"none":"pulse 2s infinite" }} />
            <span style={{ fontSize:8,color:"#334455",fontFamily:"'DM Mono',monospace" }}>{broken?"HALTED":"LIVE"}</span>
          </div>
        </div>
      </header>

      {/* NAV */}
      <nav style={{ display:"flex",gap:2,padding:"10px 22px 0",borderBottom:"1px solid #0c1828" }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ background:tab===t?"#0c1828":"none",border:"none",borderRadius:"6px 6px 0 0",padding:"7px 14px",fontSize:10,fontWeight:700,color:tab===t?"#00ff88":"#334455",cursor:"pointer",textTransform:"uppercase",letterSpacing:1.2,borderBottom:tab===t?"2px solid #00ff88":"2px solid transparent",transition:"all 0.15s" }}>{t}</button>
        ))}
        <div style={{ marginLeft:"auto",display:"flex",alignItems:"center",gap:8,paddingBottom:6 }}>
          <span style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace" }}>DAY LOSS</span>
          <span style={{ fontSize:11,color:dayLoss>1.5?"#ff4466":"#ffcc44",fontFamily:"'DM Mono',monospace",fontWeight:700 }}>{dayLoss.toFixed(3)}%</span>
          <div style={{ width:54,height:4,background:"#0c1828",borderRadius:2 }}>
            <div style={{ width:`${Math.min(dayLoss/2*100,100)}%`,height:"100%",background:dayLoss>1.5?"#ff4466":"#ffcc44",borderRadius:2,transition:"width 0.4s" }} />
          </div>
          <span style={{ fontSize:8,color:"#1a2a3a",fontFamily:"'DM Mono',monospace" }}>/ 2%</span>
        </div>
      </nav>

      <main style={{ padding:22 }}>

        {/* ─── DASHBOARD ─── */}
        {tab === "dashboard" && (
          <div style={{ display:"grid",gridTemplateColumns:"248px 1fr",gap:18 }}>
            <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
              <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5,marginBottom:4,paddingLeft:2 }}>STABILITY LIST · β &lt; 1.0</div>
              {stocks.map(s => <StockCard key={s.symbol} s={s} sel={sel===s.symbol} onClick={() => setSel(s.symbol)} />)}
            </div>

            {stock && (
              <div>
                {/* Title row */}
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18 }}>
                  <div>
                    <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                      <h1 style={{ fontSize:26,fontWeight:800,color:"#ddeeff",fontFamily:"'DM Mono',monospace" }}>{stock.symbol}</h1>
                      <div style={{ fontSize:11,fontWeight:800,color:stock.signal.color,background:stock.signal.color+"18",border:`1px solid ${stock.signal.color}44`,borderRadius:6,padding:"4px 10px" }}>
                        {stock.signal.icon} {stock.signal.label}
                      </div>
                    </div>
                    <div style={{ fontSize:11,color:"#334455",marginTop:3 }}>{stock.name} · {stock.sector} · β {stock.beta}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:28,fontWeight:800,color:"#ddeeff",fontFamily:"'DM Mono',monospace" }}>${stock.price.toFixed(2)}</div>
                    <div style={{ fontSize:12,color:up?"#00ff88":"#ff4466",fontFamily:"'DM Mono',monospace" }}>
                      {up?"▲":"▼"} ${Math.abs(stock.change).toFixed(2)} ({stock.changePct>0?"+":""}{stock.changePct.toFixed(3)}%)
                    </div>
                  </div>
                </div>

                {/* Price chart */}
                <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"14px 18px",marginBottom:14 }}>
                  <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5,marginBottom:8 }}>LIVE PRICE FEED · {stock.hist?.length || 0} TICKS</div>
                  <svg width="100%" height="80" viewBox="0 0 400 80" preserveAspectRatio="none" style={{ display:"block" }}>
                    {stock.hist?.length > 1 && (() => {
                      const mn=Math.min(...stock.hist),mx=Math.max(...stock.hist),rng=mx-mn||1;
                      const pts=stock.hist.map((v,i)=>`${(i/(stock.hist.length-1))*400},${80-((v-mn)/rng)*72-4}`).join(" ");
                      const c=up?"#00ff88":"#ff4466";
                      return (<><defs><linearGradient id="bg" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={c} stopOpacity="0.22"/><stop offset="100%" stopColor={c} stopOpacity="0"/></linearGradient></defs>
                        <polygon points={`0,80 ${pts} 400,80`} fill="url(#bg)"/>
                        <polyline points={pts} fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></>);
                    })()}
                  </svg>
                </div>

                {/* Metrics */}
                <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:14 }}>
                  {[
                    { l:"RSI", v:stock.rsi, c:stock.rsi<40?"#00ff88":stock.rsi>70?"#ff4466":"#ffcc44", note:stock.rsi<40?"Oversold":stock.rsi>70?"Overbought":"Neutral" },
                    { l:"Beta β", v:stock.beta, c:stock.beta<1?"#00ff88":"#ff4466", note:stock.beta<1?"Stable":"Volatile" },
                    { l:"Sentiment S", v:(stock.avgS*100).toFixed(1)+"%", c:stock.avgS>0?"#00ff88":"#ff4466", note:stock.avgS>0.15?"Bullish":stock.avgS<-0.1?"Bearish":"Mixed" },
                    { l:"Momentum T", v:(stock.conf.T*100).toFixed(1), c:"#4488ff", note:`w₁=${stock.conf.w1}` },
                  ].map(m => (
                    <div key={m.l} style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:8,padding:"12px 14px" }}>
                      <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:1 }}>{m.l}</div>
                      <div style={{ fontSize:20,fontWeight:800,color:m.c,fontFamily:"'DM Mono',monospace",marginTop:4 }}>{m.v}</div>
                      <div style={{ fontSize:9,color:"#334455",marginTop:2 }}>{m.note}</div>
                    </div>
                  ))}
                </div>

                {/* Confidence formula */}
                <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px",marginBottom:14 }}>
                  <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5,marginBottom:12 }}>CONFIDENCE SCORE · C = w₁T + w₂·Σ(sᵢ/dᵢ)</div>
                  <div style={{ display:"flex",alignItems:"center",gap:18 }}>
                    <Gauge v={stock.conf.C} />
                    <div style={{ flex:1 }}>
                      <div style={{ fontFamily:"'DM Mono',monospace",fontSize:12,color:"#445577",lineHeight:2.2 }}>
                        <span style={{ color:"#334455" }}>C = </span>
                        <span style={{ color:"#4488ff" }}>{stock.conf.w1}</span><span style={{ color:"#334455" }}>×</span><span style={{ color:"#4488ff" }}>{(stock.conf.T*100).toFixed(2)}</span>
                        <span style={{ color:"#334455" }}> + </span>
                        <span style={{ color:"#ffcc44" }}>{stock.conf.w2}</span><span style={{ color:"#334455" }}>×</span><span style={{ color:"#ffcc44" }}>{(stock.conf.S*100).toFixed(2)}</span>
                        <span style={{ color:"#334455" }}> = </span>
                        <span style={{ color:stock.signal.color,fontWeight:800,fontSize:15 }}>{stock.conf.C>0?"+":""}{(stock.conf.C*100).toFixed(2)}</span>
                      </div>
                      <div style={{ fontSize:9,color:"#334455",marginTop:2 }}>Tech weight {stock.conf.w1*100}% · Sentiment weight {stock.conf.w2*100}% · 10 news items · time-decay applied</div>
                    </div>
                    <button onClick={runAI} style={{ background:"linear-gradient(135deg,#00ff8820,#0077ff20)",border:"1px solid #00ff8844",borderRadius:8,padding:"10px 16px",color:"#00ff88",fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>⚡ AI ANALYSIS</button>
                  </div>
                </div>

                {/* Alert channels */}
                <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"14px 18px" }}>
                  <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5,marginBottom:10 }}>OFFLINE ALERT CHANNELS</div>
                  <div style={{ display:"flex",gap:10 }}>
                    {[
                      { k:"imessage",l:"iMessage",icon:"💬",desc:"BlueBubbles / OpenClaw API" },
                      { k:"messenger",l:"Messenger",icon:"📘",desc:"Meta Graph API" },
                      { k:"pushover",l:"Pushover",icon:"🔔",desc:"Overrides Silent / DND" },
                    ].map(ch => (
                      <div key={ch.k} onClick={() => setNotif(n=>({...n,[ch.k]:!n[ch.k]}))} style={{ flex:1,padding:"10px 12px",borderRadius:8,cursor:"pointer",background:notif[ch.k]?"#00ff8812":"#09121e",border:`1px solid ${notif[ch.k]?"#00ff8840":"#0c1828"}`,transition:"all 0.2s" }}>
                        <div style={{ fontSize:16,marginBottom:4 }}>{ch.icon}</div>
                        <div style={{ fontSize:11,fontWeight:700,color:notif[ch.k]?"#00ff88":"#334455" }}>{ch.l}</div>
                        <div style={{ fontSize:9,color:"#223344",marginTop:2 }}>{ch.desc}</div>
                        <div style={{ fontSize:8,color:notif[ch.k]?"#00ff88":"#1a2a3a",marginTop:5,fontFamily:"'DM Mono',monospace" }}>{notif[ch.k]?"● ACTIVE":"○ OFF"}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── SENTIMENT TAB ─── */}
        {tab === "sentiment" && stock && (
          <div style={{ maxWidth:880 }}>
            <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:16 }}>
              <h2 style={{ fontSize:17,fontWeight:800,color:"#ddeeff" }}>{stock.symbol} · FinBERT Sentiment Feed</h2>
              <div style={{ fontSize:9,color:"#334455",background:"#0c1828",borderRadius:6,padding:"4px 10px",fontFamily:"'DM Mono',monospace" }}>10 sources · time-decayed</div>
              <div style={{ marginLeft:"auto",fontSize:11,fontWeight:700,color:stock.avgS>0?"#00ff88":"#ff4466",fontFamily:"'DM Mono',monospace" }}>
                AVG S: {stock.avgS>0?"+":""}{(stock.avgS*100).toFixed(2)}%
              </div>
            </div>
            <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px",marginBottom:14 }}>
              <div style={{ display:"grid",gridTemplateColumns:"62px 1fr 64px 50px 46px",gap:8,paddingBottom:8,borderBottom:"1px solid #0a1422",marginBottom:4 }}>
                {["SOURCE","HEADLINE","SCORE","DECAY","AGE"].map(h => <span key={h} style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:1.5 }}>{h}</span>)}
              </div>
              {stock.si.map((item,i) => {
                const c=item.score>0.1?"#00ff88":item.score<-0.1?"#ff4466":"#ffcc44";
                return (
                  <div key={i} style={{ display:"grid",gridTemplateColumns:"62px 1fr 64px 50px 46px",gap:8,padding:"7px 0",borderBottom:"1px solid #080f1c",alignItems:"center" }}>
                    <span style={{ fontSize:8,color:"#334455",fontFamily:"'DM Mono',monospace" }}>{item.source}</span>
                    <span style={{ fontSize:10,color:"#667799" }}>{item.headline}</span>
                    <div style={{ display:"flex",alignItems:"center",gap:5 }}>
                      <div style={{ flex:1,height:4,background:"#0a1422",borderRadius:2 }}><div style={{ width:`${Math.abs(item.score)*100}%`,height:"100%",background:c,borderRadius:2 }} /></div>
                      <span style={{ fontSize:9,color:c,fontFamily:"'DM Mono',monospace",minWidth:32,textAlign:"right" }}>{item.score>0?"+":""}{(item.score*100).toFixed(0)}%</span>
                    </div>
                    <span style={{ fontSize:9,color:"#334455",fontFamily:"'DM Mono',monospace" }}>{item.decay.toFixed(2)}</span>
                    <span style={{ fontSize:9,color:"#223344" }}>{item.age}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"14px 18px" }}>
              <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2,marginBottom:8 }}>FORMULA</div>
              <div style={{ fontFamily:"'DM Mono',monospace",fontSize:12,color:"#445577" }}>S = Σᵢ₌₁¹⁰ (sᵢ × dᵢ) / 10 &nbsp;·&nbsp; dᵢ = 1/(1 + i×0.4) &nbsp;·&nbsp; sᵢ ∈ [−1, 1]</div>
              <div style={{ fontSize:9,color:"#223344",marginTop:6 }}>Sources: X/Twitter · SEC Filings · Reuters · Bloomberg · CNBC · Finnhub · Earnings · Congressional Alerts · WSJ · FT</div>
            </div>
          </div>
        )}

        {/* ─── ALERTS TAB ─── */}
        {tab === "alerts" && (
          <div style={{ maxWidth:760 }}>
            <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:16 }}>
              <h2 style={{ fontSize:17,fontWeight:800,color:"#ddeeff" }}>Alert Center</h2>
              <div style={{ fontSize:9,color:"#445566",background:"#0c1828",borderRadius:6,padding:"4px 10px",fontFamily:"'DM Mono',monospace" }}>{alerts.length} events</div>
              <button onClick={() => setAlerts([])} style={{ marginLeft:"auto",background:"none",border:"1px solid #182030",borderRadius:6,color:"#334455",fontSize:10,padding:"4px 10px",cursor:"pointer" }}>Clear All</button>
            </div>
            {broken && (
              <div style={{ background:"#ff660010",border:"1px solid #ff660040",borderRadius:10,padding:"14px 18px",marginBottom:14,display:"flex",alignItems:"center",gap:12 }}>
                <span style={{ fontSize:22 }}>🛑</span>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13,fontWeight:800,color:"#ff6600" }}>CIRCUIT BREAKER TRIGGERED</div>
                  <div style={{ fontSize:10,color:"#664433",marginTop:2 }}>Daily loss ≥ 2% reached. All orders halted. Alerts dispatched to configured channels. Manual reset required.</div>
                </div>
                <button onClick={() => { setBroken(false); setDayLoss(0); pushAlert("INFO","BOT","Circuit breaker manually reset. Monitoring resumed.","✅"); }} style={{ background:"#ff660018",border:"1px solid #ff660055",borderRadius:8,color:"#ff8833",fontSize:11,fontWeight:700,padding:"8px 14px",cursor:"pointer" }}>RESET</button>
              </div>
            )}
            {alerts.length === 0
              ? <div style={{ textAlign:"center",color:"#1a2a3a",padding:52,fontFamily:"'DM Mono',monospace",fontSize:12 }}>— No alerts yet. Bot is live monitoring... —</div>
              : alerts.map(a => <AlertItem key={a.id} a={a} dismiss={id => setAlerts(p=>p.filter(x=>x.id!==id))} />)
            }
          </div>
        )}

        {/* ─── AI TAB ─── */}
        {tab === "ai" && (
          <div style={{ maxWidth:760 }}>
            <div style={{ display:"flex",alignItems:"center",gap:12,marginBottom:16 }}>
              <h2 style={{ fontSize:17,fontWeight:800,color:"#ddeeff" }}>AI Analysis · {stock?.symbol}</h2>
              <button onClick={runAI} disabled={aiLoad} style={{ marginLeft:"auto",background:aiLoad?"#0c1828":"linear-gradient(135deg,#00ff8820,#0077ff20)",border:"1px solid #00ff8840",borderRadius:8,padding:"8px 16px",color:aiLoad?"#334455":"#00ff88",fontSize:11,fontWeight:700,cursor:aiLoad?"not-allowed":"pointer" }}>
                {aiLoad ? "⏳ Analyzing..." : "⚡ Re-Analyze"}
              </button>
            </div>
            {!aiText && !aiLoad && (
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:36,textAlign:"center" }}>
                <div style={{ fontSize:36,marginBottom:14 }}>⚡</div>
                <div style={{ fontSize:13,color:"#334455",marginBottom:18 }}>Run a full MEDQ quantitative report on the selected stock</div>
                <button onClick={runAI} style={{ background:"linear-gradient(135deg,#00ff8820,#0077ff20)",border:"1px solid #00ff8840",borderRadius:8,padding:"10px 22px",color:"#00ff88",fontSize:12,fontWeight:700,cursor:"pointer" }}>Analyze {stock?.symbol}</button>
              </div>
            )}
            {aiLoad && (
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:48,textAlign:"center" }}>
                <div style={{ fontSize:11,color:"#223344",fontFamily:"'DM Mono',monospace",animation:"pulse 1.4s infinite",letterSpacing:2 }}>◈ INTELLIGENCE ENGINE · {stock?.symbol}</div>
                <div style={{ fontSize:9,color:"#1a2a3a",marginTop:10 }}>Computing confidence · FinBERT scoring · generating MEDQ report…</div>
              </div>
            )}
            {aiText && !aiLoad && (
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"20px 24px" }}>
                <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace",letterSpacing:2.5,marginBottom:14 }}>MEDQ INTELLIGENCE REPORT · {new Date().toLocaleString()}</div>
                <div style={{ whiteSpace:"pre-wrap",fontSize:13,color:"#7799bb",lineHeight:1.85,fontFamily:"'DM Sans',sans-serif" }}>{aiText}</div>
              </div>
            )}
          </div>
        )}

        {/* ─── SETTINGS TAB ─── */}
        {tab === "settings" && (
          <div style={{ maxWidth:680 }}>
            <h2 style={{ fontSize:17,fontWeight:800,color:"#ddeeff",marginBottom:18 }}>Bot Configuration</h2>
            <div style={{ display:"flex",flexDirection:"column",gap:12 }}>

              {/* Paper mode */}
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px" }}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                  <div>
                    <div style={{ fontSize:12,fontWeight:700,color:"#ddeeff" }}>Paper Trading Mode</div>
                    <div style={{ fontSize:10,color:"#334455",marginTop:3 }}>Simulate with Alpaca Paper Trading for 30 days before committing real capital. Let the AI learn volatility patterns first.</div>
                  </div>
                  <div onClick={() => setPaper(p=>!p)} style={{ width:44,height:24,borderRadius:12,background:paper?"#ffcc44":"#0c1828",border:`1px solid ${paper?"#ffcc4470":"#182030"}`,cursor:"pointer",position:"relative",transition:"all 0.2s",flexShrink:0 }}>
                    <div style={{ position:"absolute",top:3,left:paper?22:3,width:16,height:16,borderRadius:"50%",background:paper?"#030912":"#334455",transition:"left 0.2s" }} />
                  </div>
                </div>
              </div>

              {/* Stability guardrails */}
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px" }}>
                <div style={{ fontSize:12,fontWeight:700,color:"#ddeeff",marginBottom:10 }}>Stability Guardrails (MEDQ Tier 4)</div>
                <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8 }}>
                  {[
                    { l:"Beta Threshold", v:"< 1.0", c:"#00ff88", s:"Active" },
                    { l:"Debt/Equity", v:"< 2.0", c:"#00ff88", s:"Active" },
                    { l:"Order Type", v:"Limit Only", c:"#4488ff", s:"Enforced" },
                    { l:"Circuit Breaker", v:"≥ 2% loss", c:"#ffcc44", s:"Active" },
                  ].map(f => (
                    <div key={f.l} style={{ background:"#050c17",borderRadius:8,padding:"10px 12px" }}>
                      <div style={{ fontSize:8,color:"#223344",fontFamily:"'DM Mono',monospace" }}>{f.l}</div>
                      <div style={{ fontSize:12,color:f.c,fontWeight:800,fontFamily:"'DM Mono',monospace",marginTop:4 }}>{f.v}</div>
                      <div style={{ fontSize:8,color:"#223344",marginTop:3 }}>● {f.s}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Infrastructure */}
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px" }}>
                <div style={{ fontSize:12,fontWeight:700,color:"#ddeeff",marginBottom:10 }}>Infrastructure (MEDQ Tier 1 & 2)</div>
                {[
                  { icon:"☁️", l:"Compute", v:"AWS Fargate / Cloudflare Sandboxes (Durable Agent)" },
                  { icon:"⚡", l:"Tick Data", v:"Polygon.io WebSockets · sub-10ms price updates" },
                  { icon:"📋", l:"Context", v:"Finnhub.io · SEC filings, earnings, congressional alerts" },
                  { icon:"🗄️", l:"Database", v:"Supabase (PostgreSQL) · trade logs & watchlist" },
                  { icon:"🌐", l:"VPS Option", v:"Vultr High Frequency · London / New York (low latency)" },
                  { icon:"🧠", l:"AI Model", v:"FinBERT (fine-tuned) · sentiment scoring · Claude analysis" },
                ].map(r => (
                  <div key={r.l} style={{ display:"flex",alignItems:"center",gap:10,padding:"6px 0",borderBottom:"1px solid #08111e" }}>
                    <span style={{ fontSize:14 }}>{r.icon}</span>
                    <span style={{ fontSize:9,color:"#223344",fontFamily:"'DM Mono',monospace",minWidth:90 }}>{r.l}</span>
                    <span style={{ fontSize:10,color:"#556677" }}>{r.v}</span>
                  </div>
                ))}
              </div>

              {/* Alert channels */}
              <div style={{ background:"#070d19",border:"1px solid #0c1828",borderRadius:10,padding:"16px 20px" }}>
                <div style={{ fontSize:12,fontWeight:700,color:"#ddeeff",marginBottom:12 }}>Offline Alert Channels (MEDQ Tier 3)</div>
                {[
                  { k:"imessage",l:"iMessage",icon:"💬",desc:"BlueBubbles Bridge or OpenClaw iMessage API · requires Mac Mini relay at home" },
                  { k:"messenger",l:"Facebook Messenger",icon:"📘",desc:"Meta Graph API · Long-Lived Page Access Token" },
                  { k:"pushover",l:"Pushover (Emergency)",icon:"🔔",desc:"High-priority — overrides iPhone Silent & Do Not Disturb mode" },
                ].map(ch => (
                  <div key={ch.k} style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 0",borderBottom:"1px solid #08111e" }}>
                    <span style={{ fontSize:20 }}>{ch.icon}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:12,fontWeight:700,color:notif[ch.k]?"#ddeeff":"#334455" }}>{ch.l}</div>
                      <div style={{ fontSize:9,color:"#223344",marginTop:2 }}>{ch.desc}</div>
                    </div>
                    <div onClick={() => setNotif(n=>({...n,[ch.k]:!n[ch.k]}))} style={{ width:44,height:24,borderRadius:12,background:notif[ch.k]?"#00ee44":"#0c1828",border:`1px solid ${notif[ch.k]?"#00ee4460":"#182030"}`,cursor:"pointer",position:"relative",transition:"all 0.2s",flexShrink:0 }}>
                      <div style={{ position:"absolute",top:3,left:notif[ch.k]?22:3,width:16,height:16,borderRadius:"50%",background:notif[ch.k]?"#030912":"#334455",transition:"left 0.2s" }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
