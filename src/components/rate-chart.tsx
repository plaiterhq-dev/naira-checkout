"use client";

import { useEffect, useMemo, useRef, useState } from "react";

/**
 * The merchant's currency per USDC over time (one purple line) with their stablecoin payments as green
 * markers at the rate they were paid at. Colours checked with the dataviz validator against the dark surface.
 */
export type ChartPayment = { t: number; rate: number; price: number };

const LINE = "#8A57CD";
const DOT = "#16B17F";
const SURFACE = "#201F1D";
const H = 260;
const PAD = { top: 16, right: 16, bottom: 28, left: 64 };

const money = (sym: string, v: number) =>
  `${sym}${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(v)}`;
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function RateChart({
  history,
  payments,
  symbol,
  currencyName,
}: {
  history: [number, number][];
  payments: ChartPayment[];
  symbol: string;
  currencyName: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(700);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => {
    const t0 = history[0]?.[0] ?? 0;
    const t1 = history.at(-1)?.[0] ?? 1;
    const vals = [...history.map((h) => h[1]), ...payments.map((p) => p.rate)];
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const pad = Math.max((hi - lo) * 0.15, hi * 0.002);
    const y0 = lo - pad;
    const y1 = hi + pad;
    const x = (t: number) => PAD.left + ((t - t0) / (t1 - t0 || 1)) * (w - PAD.left - PAD.right);
    const y = (v: number) => PAD.top + (1 - (v - y0) / (y1 - y0 || 1)) * (H - PAD.top - PAD.bottom);
    const path = history.map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(1)},${y(v).toFixed(1)}`).join("");
    const ticks = [0, 0.5, 1].map((f) => y0 + f * (y1 - y0));
    const dates = [t0, t0 + (t1 - t0) / 2, t1];
    const dots = payments.filter((p) => p.t * 1000 >= t0 && p.t * 1000 <= t1 + 3600_000);
    return { x, y, path, ticks, dates, dots, t0, t1 };
  }, [history, payments, w]);

  if (history.length < 2) return <p className="p-6 text-[15px] text-faint">No rate history yet.</p>;

  // Crosshair: snap to the nearest point in time.
  function move(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const t = geo.t0 + ((e.clientX - box.left) / box.width) * (geo.t1 - geo.t0);
    let best = 0;
    for (let i = 1; i < history.length; i++) if (Math.abs(history[i][0] - t) < Math.abs(history[best][0] - t)) best = i;
    setHover(best);
  }

  const hp = hover !== null ? history[hover] : null;
  const near = hp ? geo.dots.find((p) => Math.abs(p.t * 1000 - hp[0]) < 12 * 3600_000) : undefined;
  const hx = hp ? geo.x(hp[0]) : 0;

  return (
    <div className="px-6 pt-5 pb-6 space-y-4">
      <div className="flex flex-wrap items-center gap-5 text-[13px] text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-4 h-0.5 rounded" style={{ background: LINE }} /> Coingecko rate, {currencyName.toLowerCase()} per USDC
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block w-2 h-2 rounded-full" style={{ background: DOT }} /> Your payments
        </span>
      </div>
      <div ref={wrap} className="relative">
        <svg width={w} height={H} className="block" role="img" aria-label={`${currencyName} per USDC over time with your payments marked`}>
          {geo.ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={w - PAD.right} y1={geo.y(v)} y2={geo.y(v)} stroke="rgb(255 255 255 / 0.06)" />
              <text x={PAD.left - 10} y={geo.y(v) + 4} textAnchor="end" fontSize="12" fill="#706D66">
                {Math.round(v).toLocaleString("en-NG")}
              </text>
            </g>
          ))}
          {geo.dates.map((t, i) => (
            <text
              key={t}
              x={geo.x(t)}
              y={H - 8}
              textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}
              fontSize="12"
              fill="#706D66"
            >
              {day(t)}
            </text>
          ))}
          <path d={geo.path} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {geo.dots.map((p) => (
            <circle key={p.t} cx={geo.x(p.t * 1000)} cy={geo.y(p.rate)} r="5" fill={DOT} stroke={SURFACE} strokeWidth="2" />
          ))}
          {hp && (
            <g pointerEvents="none">
              <line x1={hx} x2={hx} y1={PAD.top} y2={H - PAD.bottom} stroke="rgb(255 255 255 / 0.2)" />
              <circle cx={hx} cy={geo.y(hp[1])} r="4" fill={LINE} stroke={SURFACE} strokeWidth="2" />
            </g>
          )}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={w - PAD.left - PAD.right}
            height={H - PAD.top - PAD.bottom}
            fill="transparent"
            onPointerMove={move}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
        {hp && (
          <div
            className="pointer-events-none absolute top-2 rounded-lg border border-line bg-card px-3 py-2 text-[13px] shadow-lg"
            style={{ left: Math.min(Math.max(hx - 90, 0), w - 180), width: 180 }}
          >
            <div className="text-ink text-[15px]">{money(symbol, hp[1])}</div>
            <div className="text-faint">{new Date(hp[0]).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</div>
            {near && (
              <div className="mt-1.5 pt-1.5 border-t border-line">
                <span className="text-ink">{money(symbol, near.price).replace(/\.00$/, "")}</span>{" "}
                <span className="text-faint">paid at {money(symbol, near.rate)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
