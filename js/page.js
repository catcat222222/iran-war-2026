"use strict";
const $ = id => document.getElementById(id);
// ── 大地圖縮到右欄。st＝要縮的那塊，hero＝它原本佔的空白，above＝釘在它上方那塊的高度，ratio＝右欄佔幾成寬，peek＝開頭在地圖下面露出多少內文。
// 前半段往右縮，底邊跟著內文一起上移，所以不會蓋到左邊的字；後半段往下長到滿。視窗窄於 1080px 放不下兩欄，就不動。
// WIDE＝現在是兩欄版面，P＝縮到哪（0 滿版、1 右欄）。html 會掛上 wide／side 兩個 class 給各頁的樣式用
let WIDE = false, P = 0;
const SUBS = 0, NAV = 44, clamp01 = x => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t;
function dock(st, hero, above = 0, ratio = .44, peek = 118) {
  const root = document.documentElement, W1 = root.clientWidth, vh = innerHeight, w = W1 >= 1080 && vh >= 560;
  if (w !== WIDE) {
    WIDE = w; root.classList.toggle("wide", w);
    if (!w) { root.classList.toggle("side", false); st.style.cssText = ""; hero.style.height = "0px"; P = 0; }
  }
  if (!w) return;
  const col = Math.round(Math.max(480, Math.min(780, W1 * ratio))), top0 = NAV + SUBS + above, h0 = Math.max(260, vh - top0 - peek), b0 = top0 + h0;
  const d1 = Math.min(340, h0 * .55), d2 = 280, s = Math.max(0, scrollY), u = clamp01(s / d1);
  root.style.setProperty("--col", col + "px"); hero.style.height = h0 + "px";
  P = u * u * (3 - 2 * u);
  const x = Math.round((W1 - col) * P), top = NAV + above + Math.max(0, SUBS - s), bot = s <= d1 ? b0 - s : mix(b0 - d1, vh, clamp01((s - d1) / d2));
  root.classList.toggle("side", P > .6);
  Object.assign(st.style, { top: top + "px", left: x + "px", width: W1 - x + "px", height: Math.round(bot - top) + "px" });
}

document.head.insertAdjacentHTML("afterbegin", `<style>
  :root { --bg: #0a0d10; --panel: #0f1318; --ink: #d9dee4; --amber: #f0a830; --link: #9cc2ff; --live: #2fd07a; --mono: "Cascadia Mono", "Cascadia Code", Consolas, "Microsoft JhengHei UI", monospace; }
  * { box-sizing: border-box; }
  html { color-scheme: dark; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 14px/1.65 "Segoe UI", "Microsoft JhengHei UI", "Microsoft JhengHei", sans-serif; }
  ::selection { background: var(--amber); color: #000; }
  a { color: var(--link); text-decoration: none; } a:hover { color: #fff; }
  button, input { font: inherit; color: inherit; }
  :focus-visible { outline: 1px solid var(--amber); outline-offset: 2px; }
  #map { height: clamp(220px, 40vh, 400px); border-bottom: 1px solid var(--line); }
  main { padding: 26px 32px 80px; max-width: 1500px; }
  .st { font: 11px/18px var(--mono); border: 1px solid var(--line); border-radius: 2px; padding: 0 6px; color: var(--muted); white-space: nowrap; }
  .st.on { color: var(--live); border-color: var(--live); }
  .meta { font-size: 12.5px; color: var(--muted); }
  .nt { font-size: 14.5px; font-weight: 600; }
  .one { color: #b8c0ca; font-size: 13.5px; max-width: 58em; }
  #err { padding: 40px 32px; color: #ff7b7b; white-space: pre-wrap; }
  @media (max-width: 760px) { main { padding-left: 16px; padding-right: 16px; } }
</style>`);
