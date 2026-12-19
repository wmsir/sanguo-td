/**
 * Installs a spec-compliant CanvasRenderingContext2D.roundRect polyfill on contexts
 * that lack native `roundRect` (older Safari, Android WebView < 99, and older WeChat MiniGame runtimes).
 */
export function ensureRoundRectPolyfill(ctx: CanvasRenderingContext2D | null | undefined): void {
  if (!ctx || typeof ctx.roundRect === 'function') return;

  const polyfill = function (
    this: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | DOMPointInit | Iterable<number | DOMPointInit> = 0
  ): void {
    let tl = 0;
    let tr = 0;
    let br = 0;
    let bl = 0;

    const toNum = (v: number | DOMPointInit | undefined): number => {
      if (typeof v === 'number') return Number.isFinite(v) ? Math.max(0, v) : 0;
      if (v && typeof v === 'object' && typeof v.x === 'number') {
        return Number.isFinite(v.x) ? Math.max(0, v.x) : 0;
      }
      return 0;
    };

    if (typeof radii === 'number') {
      tl = tr = br = bl = toNum(radii);
    } else if (Array.isArray(radii)) {
      if (radii.length === 1) {
        tl = tr = br = bl = toNum(radii[0]);
      } else if (radii.length === 2) {
        tl = br = toNum(radii[0]);
        tr = bl = toNum(radii[1]);
      } else if (radii.length === 3) {
        tl = toNum(radii[0]);
        tr = bl = toNum(radii[1]);
        br = toNum(radii[2]);
      } else if (radii.length >= 4) {
        tl = toNum(radii[0]);
        tr = toNum(radii[1]);
        br = toNum(radii[2]);
        bl = toNum(radii[3]);
      }
    } else if (radii && typeof (radii as Iterable<number>)[Symbol.iterator] === 'function') {
      const arr = Array.from(radii as Iterable<number | DOMPointInit>);
      tl = toNum(arr[0]);
      tr = toNum(arr[1] ?? arr[0]);
      br = toNum(arr[2] ?? arr[0]);
      bl = toNum(arr[3] ?? arr[1] ?? arr[0]);
    } else {
      tl = tr = br = bl = toNum(radii as DOMPointInit);
    }

    const aw = Math.abs(w);
    const ah = Math.abs(h);
    const sx = w < 0 ? x + w : x;
    const sy = h < 0 ? y + h : y;
    const maxR = Math.min(aw * 0.5, ah * 0.5);
    tl = Math.min(tl, maxR);
    tr = Math.min(tr, maxR);
    br = Math.min(br, maxR);
    bl = Math.min(bl, maxR);

    this.moveTo(sx + tl, sy);
    this.lineTo(sx + aw - tr, sy);
    if (tr > 0) this.quadraticCurveTo(sx + aw, sy, sx + aw, sy + tr);
    this.lineTo(sx + aw, sy + ah - br);
    if (br > 0) this.quadraticCurveTo(sx + aw, sy + ah, sx + aw - br, sy + ah);
    this.lineTo(sx + bl, sy + ah);
    if (bl > 0) this.quadraticCurveTo(sx, sy + ah, sx, sy + ah - bl);
    this.lineTo(sx, sy + tl);
    if (tl > 0) this.quadraticCurveTo(sx, sy, sx + tl, sy);
    this.closePath();
  };

  (ctx as unknown as { roundRect: typeof polyfill }).roundRect = polyfill;
}
