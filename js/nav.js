(() => {
  document.head.insertAdjacentHTML("beforeend", `<style>
    
    :root { --nav: 44px; --muted: #9aa5b2; --faint: #7a8693; --line: #27303a; --today: #3d2f10; }
    html { scrollbar-gutter: stable; }
    ::-webkit-scrollbar { width: 10px; height: 10px; } ::-webkit-scrollbar-track { background: #0a0d10; } ::-webkit-scrollbar-thumb { background: #232b35; border-radius: 5px; }
    #topnav { position: sticky; top: 0; z-index: 50; height: var(--nav); display: flex; align-items: stretch; gap: 24px; padding: 0 32px;
      background: #0f1318; border-bottom: 1px solid var(--line); font: 13px/1 "Segoe UI", "Microsoft JhengHei UI", "Microsoft JhengHei", sans-serif; white-space: nowrap; }
    #topnav a { color: var(--muted); background: none; text-decoration: none; }
    #topnav a:hover { color: #fff; }
    #topnav .tabs { display: flex; flex: none; margin-left: -12px; }
    #topnav .tabs a { display: flex; align-items: center; padding: 0 12px; border-bottom: 2px solid transparent; margin-bottom: -1px; }
    #topnav .tabs a:hover { background: #18202a; }
    #topnav .tabs a[aria-current] { color: #fff; font-weight: 600; background: #1b222b; border-bottom-color: #f0a830; }
    #topnav b { align-self: center; color: #fff; font-weight: 600; }
    #topnav .info { margin-left: auto; display: flex; align-items: center; gap: 18px; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; }
    #topnav .info a { color: #9cc2ff; }
    #topnav .info span:empty { display: none; }
    #topnav #clock { font-family: "Cascadia Mono", "Cascadia Code", Consolas, monospace; color: #d9dee4; }
    @media (max-width: 900px) { #topnav { padding: 0 16px; overflow-x: auto; scrollbar-width: none; } }
  </style>`);
  document.currentScript.insertAdjacentHTML("beforebegin", `<nav id="topnav" aria-label="頁面">
    <b>美伊戰爭 2026 時間軸</b>
    <div class="info"><span id="stamp">讀取中…</span></div>
  </nav>`);
})();
