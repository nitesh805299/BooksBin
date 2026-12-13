/**
 * Kitaabon ki shelf wala gehra hara kamra: 3 shelf, har par alag-alag rang/unchai ki jild,
 * shelf ke neeche garam LED roshni. Seed se banta hai, isliye server aur browser par ek jaisa.
 */
function buildRows() {
  {
    let seed = 20261213;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const colours = ["#17291f", "#1e3a2e", "#24402f", "#2c4a38", "#3a4733", "#1a2e25", "#4a3b2a", "#31291f"];
    return [250, 520, 790].map((board) => {
      const items: { x: number; w: number; h: number; fill: string; tilt: number; o: number }[] = [];
      let x = -20;
      while (x < 1640) {
        const w = 18 + rand() * 30;
        items.push({ x, w, h: 120 + rand() * 90, fill: colours[Math.floor(rand() * colours.length)] ?? "#1e3a2e", tilt: rand() > 0.93 ? (rand() - 0.5) * 14 : 0, o: 0.55 + rand() * 0.4 });
        x += w + 1.5;
      }
      return { board, items };
    });
  }
}

const ROWS = buildRows();

export function BookshelfRoom() {
  const rows = ROWS;
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="bsr-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a1510" />
          <stop offset="1" stopColor="#13241a" />
        </linearGradient>
        <linearGradient id="bsr-led" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0cf8f" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f0cf8f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#bsr-wall)" />
      {rows.map((row) => (
        <g key={row.board}>
          {row.items.map((item, index) => (
            <rect
              key={index}
              x={item.x}
              y={row.board - item.h}
              width={item.w}
              height={item.h}
              rx={2}
              fill={item.fill}
              opacity={item.o}
              transform={item.tilt ? `rotate(${item.tilt} ${item.x + item.w / 2} ${row.board})` : undefined}
            />
          ))}
          <rect x="0" y={row.board} width="1600" height="12" fill="#2a1f14" opacity="0.9" />
          <rect x="0" y={row.board + 12} width="1600" height="80" fill="url(#bsr-led)" />
          <rect x="0" y={row.board + 10} width="1600" height="2" fill="#f6dba2" opacity="0.7" />
        </g>
      ))}
    </svg>
  );
}
