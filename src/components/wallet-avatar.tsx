/**
 * A mosaic "display picture" for a wallet: a grid of tiles in shades of one or two hues,
 * all drawn from the address. The same wallet always gets the same mosaic, so buyers and
 * sellers can recognise an address at a glance. No network, no storage.
 */

const GRID = 6;

/** FNV-1a: a stable 32-bit hash of the address. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small seeded random generator (mulberry32), so tiles are random-looking but repeatable. */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function walletPalette(address: string) {
  const r = rng(hash(address));
  const hue = Math.floor(r() * 360);
  const second = (hue + 20 + Math.floor(r() * 40)) % 360; // a close neighbour, for a little variety
  const sat = 55 + Math.floor(r() * 20);
  // Five shades from deep to light, like the reference tile.
  return [
    `hsl(${hue} ${sat}% 28%)`,
    `hsl(${hue} ${sat}% 42%)`,
    `hsl(${second} ${sat}% 56%)`,
    `hsl(${hue} ${sat}% 68%)`,
    `hsl(${second} ${sat - 10}% 80%)`,
  ];
}

export function WalletAvatar({
  address,
  size = 20,
  className = "",
  cover = false,
}: {
  address: string;
  size?: number;
  className?: string;
  /** Fill the parent box (cropping the mosaic) instead of a fixed square. */
  cover?: boolean;
}) {
  const colors = walletPalette(address);
  const r = rng(hash(address) ^ 0x9e3779b9);
  const tiles: string[] = [];
  for (let i = 0; i < GRID * GRID; i++) tiles.push(colors[Math.floor(r() * colors.length)]);

  return (
    <svg
      width={cover ? "100%" : size}
      height={cover ? "100%" : size}
      viewBox={`0 0 ${GRID} ${GRID}`}
      preserveAspectRatio={cover ? "xMidYMid slice" : undefined}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 ${cover ? "" : "rounded-[22%]"} ${className}`}
    >
      {tiles.map((fill, i) => (
        <rect key={i} x={i % GRID} y={Math.floor(i / GRID)} width="1" height="1" fill={fill} />
      ))}
    </svg>
  );
}

/** Avatar plus shortened address, the standard way to show a wallet. */
export function WalletChip({ address, size = 20, className = "" }: { address: string; size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <WalletAvatar address={address} size={size} />
      <span>
        {address.slice(0, 4)}…{address.slice(-4)}
      </span>
    </span>
  );
}
