/* Единая формула 0.15.0 — оформление ручного и автоматического режима. */
(() => {
    'use strict';
    const VERSION=APP_VERSION;
    if(typeof checkRender!=='function'||typeof checkPanel==='undefined'||typeof openPage!=='function')return;
    const prev=checkRender, oldPage=openPage;
    let observer=null, layoutObserver=null;
    const E=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
    const add=(parent,tag,cls,text)=>{const e=E(tag,cls,text);parent.appendChild(e);return e;};
    const skip=e=>{e.dataset.reportSkip='1';return e;};
    const btn=(p,label,fn,cls='ef-secondary')=>{const b=add(p,'button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
    const icons={logo:'M3 8l9-5 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',search:'M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z M16 16l5 5',database:'M3 6c0-2 4-3 9-3s9 1 9 3-4 3-9 3-9-1-9-3z M3 6v12c0 2 4 3 9 3s9-1 9-3V6 M3 12c0 2 4 3 9 3s9-1 9-3',history:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M12 7v5l3 2',docs:'M8 3h8v3h4v15H4V6h4z M8 3v5h8V3 M8 13h8 M8 17h8',sources:'M4 5h16v14H4z M8 9h8 M8 13h8',settings:'M4 7h16 M4 17h16 M8 4v6 M16 14v6',help:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M9 9a3 3 0 1 1 4 3l-1 2 M12 17h.01',building:'M3 21h18 M5 21V7l9-4v18 M14 10h5v11 M8 9h2 M8 13h2 M8 17h2',staff:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-2a7 7 0 0 1 14 0v2 M17 4a3 3 0 0 1 0 6 M18 14a5 5 0 0 1 4 5v2',money:'M4 7c0-2 3-3 8-3s8 1 8 3-3 3-8 3-8-1-8-3z M4 7v10c0 2 3 3 8 3s8-1 8-3V7 M4 12c0 2 3 3 8 3s8-1 8-3',trend:'M3 17l6-6 4 4 7-8 M15 7h5v5',chart:'M4 20V4 M4 20h17 M8 16v-4 M13 16V8 M18 16V5',check:'M5 12l4 4 10-10',alert:'M12 3l10 18H2z M12 9v5 M12 17h.01',menu:'M4 6h16 M4 12h16 M4 18h16'};
    function icon(name){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.75');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');s.classList.add('ef-icon');const p=document.createElementNS(ns,'path');p.setAttribute('d',icons[name]||icons.docs);s.appendChild(p);return s;}
    const style=document.createElement('style');style.textContent=`
:root{--ef-bg:#f3f4fa;--ef-card:#fff;--ef-ink:#191a35;--ef-muted:#62677f;--ef-line:#dfe1ed;--ef-primary:#5940a0;--ef-deep:#282047;--ef-green:#237747;--ef-amber:#93620c;--ef-red:#a61b1b;--ef-shadow:0 3px 14px rgba(37,32,79,.055)}
body.ef-theme{margin:0;padding:24px 24px 40px 266px;background:var(--ef-bg);color:var(--ef-ink);font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;font-size:15px;line-height:1.55;min-height:100vh;box-sizing:border-box;overflow-wrap:anywhere;-webkit-text-size-adjust:100%}
.ef-theme *, .ef-theme *::before,.ef-theme *::after{box-sizing:border-box}.ef-theme h1,.ef-theme h2,.ef-theme h3,.ef-theme h4{line-height:1.25;color:var(--ef-ink);margin:0 0 14px}.ef-theme h2{font-size:25px;letter-spacing:-.45px}.ef-theme h3{font-size:18px}.ef-theme p{margin:8px 0}.ef-theme a{color:#5940a0;text-underline-offset:3px}.ef-theme button,.ef-theme input,.ef-theme select,.ef-theme textarea{font:inherit;border:1px solid #d5d7e5;border-radius:9px;color:var(--ef-ink);background:#fff;max-width:100%;padding:11px 13px;margin:6px 0;min-height:42px}.ef-theme button{font-weight:600;cursor:pointer;background:#f6f5fb;color:#443282;transition:background .15s,box-shadow .15s}.ef-theme button:hover:not(:disabled){background:#eae5f8}.ef-theme button:disabled{opacity:.55;cursor:not-allowed}.ef-theme button:focus-visible,.ef-theme input:focus-visible,.ef-theme textarea:focus-visible,.ef-theme select:focus-visible,.ef-theme summary:focus-visible,.ef-theme a:focus-visible{outline:3px solid #9985dd;outline-offset:3px}.ef-theme input,.ef-theme textarea,.ef-theme select{width:100%;font-size:16px}.ef-theme label{color:var(--ef-muted)}.ef-theme hr{border:0;border-top:1px solid var(--ef-line);margin:14px 0}.ef-theme .page.active{max-width:1580px;margin:0 auto}.ef-theme [hidden]{display:none!important}.ef-theme .ef-icon{width:22px;height:22px;flex-shrink:0;vertical-align:middle}.ef-theme .ef-primary,.ef-theme #checkButton{background:linear-gradient(115deg,#6750b0,#4c358e);color:white;border-color:#554093;box-shadow:0 3px 8px #4c358e21}.ef-theme .ef-primary:hover:not(:disabled),.ef-theme #checkButton:hover:not(:disabled){background:#4b348d}
.ef-sidebar{position:fixed;inset:0 auto 0 0;width:242px;background:linear-gradient(165deg,#262041,#30234f 65%,#403169);color:#fff;padding:22px 14px 18px;display:flex;flex-direction:column;z-index:20;overflow:auto;box-shadow:4px 0 18px #241b4a12}.ef-brand{display:flex;align-items:center;gap:12px;padding:4px 8px 24px}.ef-brand .ef-icon{width:40px;height:40px;color:#b29ae9}.ef-brand-title{font-size:19px;font-weight:750;line-height:1.18;color:white}.ef-brand-sub{font-size:11px;color:#d9ceee;display:block;margin-top:6px}.ef-nav{display:flex;flex-direction:column;gap:4px}.ef-theme .ef-nav button{display:flex;align-items:center;gap:11px;text-align:left;background:transparent;color:#e8e2fa;border:0;border-radius:10px;font-size:14px;padding:12px 10px;margin:0;white-space:normal;min-height:44px}.ef-theme .ef-nav button:hover,.ef-theme .ef-nav button[aria-current=page]{background:#6650a3;color:white}.ef-side-footer{margin-top:auto;padding:24px 10px 0;color:#d4c7ee;font-size:12px}.ef-side-footer strong{display:block;color:white;font-size:13px;margin:8px 0}.ef-side-decoration{opacity:.5;width:100%;height:92px;margin-top:30px;color:#b6a2e3}.ef-theme #back{display:none!important}
.ef-search-head{display:flex;align-items:center;gap:20px;justify-content:space-between;margin-bottom:16px}.ef-search-head h2{margin:0;flex-shrink:0}.ef-search-head .ef-search-form{display:grid;grid-template-columns:minmax(180px,1fr) auto;gap:9px;align-items:center;max-width:680px;flex:1}.ef-search-form label{grid-column:1/-1;font-size:12px;margin-bottom:-9px}.ef-search-form input,.ef-search-form button{margin:0!important;height:46px}.ef-search-form button{width:auto;padding-inline:22px}.ef-theme #result{color:var(--ef-muted);font-size:13px;min-height:18px;margin:10px 0}.ef-theme #result:empty{display:none}.ef-empty{padding:42px 28px;background:#fff;border:1px solid var(--ef-line);border-radius:16px;box-shadow:var(--ef-shadow);text-align:center;margin-top:18px}.ef-empty .ef-icon{width:50px;height:50px;color:#6951ad;margin-bottom:14px}.ef-empty p{max-width:480px;margin:0 auto;color:var(--ef-muted)}
.ef-theme details.ef-party{background:#f6f3fd;border:1px solid #e3dcf6;border-radius:10px;padding:10px 12px;margin:12px 0 0;font-size:14px;line-height:1.45;color:#393453}
.ef-party summary{cursor:pointer;color:#513993;font-weight:600}
.ef-theme .ef-party p{margin:6px 0}
.ef-theme .ef-party details{border:0;padding:0;margin:6px 0;background:none}
.ef-theme .ef-party summary{font-size:14px;line-height:1.4;padding:0}
.ef-theme .ef-party details summary{font-weight:500;text-decoration:underline;text-underline-offset:3px}
.ef-party-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.ef-theme .ef-party-actions button{margin:0;padding:7px 11px;font-size:13px;min-height:36px;width:auto}
.ef-sources{margin-top:12px;font-size:14px;line-height:1.45;overflow-wrap:anywhere}.ef-sources summary{cursor:pointer;color:#5930aa;font-weight:600}.ef-sources p,.ef-source-note{margin:8px 0}.ef-source-note{font-size:14px;color:#865608}.ef-sources a{color:#5930aa;text-decoration:underline}
.ef-theme #checkPanel{display:flow-root;min-width:0}.ef-hero,.ef-metric,.ef-chart,.ef-side-card,.ef-theme #checkPanel>details,.ef-theme #checkPanel>.ef-rating,.ef-theme #checkPanel>.ef-meta-toggle,.ef-conclusion-card{background:var(--ef-card);border:1px solid var(--ef-line);border-radius:13px;box-shadow:var(--ef-shadow)}.ef-hero{display:flex;align-items:center;gap:20px;padding:22px 24px;margin:0 0 18px!important;clear:both}.ef-hero-icon{width:74px;height:74px;background:#efebfa;color:#574197;border-radius:50%;display:grid;place-items:center;flex-shrink:0}.ef-hero-icon .ef-icon{width:42px;height:42px}.ef-hero-main{flex:1;min-width:0}.ef-hero-kicker{font-size:11px;letter-spacing:.065em;text-transform:uppercase;font-weight:700;color:var(--ef-muted);margin-bottom:5px}.ef-hero h2{font-size:24px;margin:0 0 7px}.ef-hero-ids{display:flex;flex-wrap:wrap;gap:7px 16px;font-size:13px;color:var(--ef-muted)}.ef-hero-status{display:inline-block;margin-top:9px;background:#efeff5;color:#535970;font-size:12px;padding:4px 10px;border-radius:20px;font-weight:600}.ef-hero-status[data-known=true]{background:#e7f2eb;color:#286540}.ef-hero-info{flex:0 1 40%;border-left:1px solid var(--ef-line);padding-left:22px;font-size:13px;color:var(--ef-muted)}.ef-hero-info b{color:var(--ef-ink);font-weight:600}.ef-hero-info p{margin:4px 0}.ef-theme #checkPanel.ef-dashboard{position:relative}.ef-side{position:absolute;top:var(--ef-side-top,150px);right:0;width:308px;margin:0}.ef-side-card{padding:19px;margin:0 0 16px}.ef-side-card h3{display:flex;align-items:center;gap:9px;font-size:17px;border-bottom:1px solid var(--ef-line);padding-bottom:12px;margin-bottom:12px}.ef-side-card h3 .ef-icon{color:#655498}.ef-side-card small,.ef-theme small{font-size:12px;color:var(--ef-muted);line-height:1.45}.ef-doc-preview{display:flex;flex-direction:column;gap:5px}.ef-theme .ef-doc-preview button{display:flex;align-items:flex-start;gap:8px;text-align:left;font-size:13px;font-weight:500;line-height:1.4;background:transparent;border:0;padding:6px 0;min-height:30px;margin:0}.ef-doc-ind{font-size:15px;font-weight:800;line-height:1.25;color:#81869a;flex-shrink:0}.ef-doc-ind[data-state=done]{color:var(--ef-green)}.ef-doc-ind[data-state=issue]{color:var(--ef-red)}.ef-doc-ind[data-state=requested]{color:var(--ef-amber)}.ef-progress{height:8px;background:#e6e5f0;border-radius:20px;overflow:hidden;margin:10px 0}.ef-progress>span{display:block;height:100%;background:#61ad83;border-radius:20px;transition:width .2s}.ef-actions button{margin:5px 0!important}.ef-action-message{font-size:12px;color:var(--ef-muted);white-space:pre-wrap}
.ef-theme #checkPanel.ef-dashboard>:not(.ef-hero):not(.ef-side){margin-right:326px!important}.ef-theme #checkPanel>.ef-rating{padding:18px 20px!important;margin-top:0!important;margin-bottom:16px!important;border:1px solid #eddfbb!important;background:#fff9e9}.ef-theme #checkPanel>.ef-rating[data-level=red]{background:#fff0ef;border-color:#edc8c6!important}.ef-theme #checkPanel>.ef-rating[data-level=gray]{background:#f8f8fb;border-color:var(--ef-line)!important}.ef-theme .ef-rating h3{font-size:15px;color:var(--ef-muted);margin-bottom:8px}.ef-theme .ef-rating>p:first-of-type{font-size:22px;line-height:1.3;margin:3px 0 8px;display:flex;align-items:center;gap:11px}.ef-theme .ef-rating>p:first-of-type:before{content:'';width:25px;height:25px;border-radius:50%;flex:none;background:#efba3f;box-shadow:0 0 0 4px #efba3f26}.ef-theme .ef-rating[data-level=red]>p:first-of-type:before{background:#cb4a46;box-shadow:0 0 0 4px #cb4a4620}.ef-theme .ef-rating[data-level=gray]>p:first-of-type:before{background:#999bad;box-shadow:0 0 0 4px #999bad20}.ef-theme .ef-rating>p:nth-of-type(2){font-size:13px;color:#5d5062}.ef-key-factors{border-top:1px solid #d9cfe0;padding-top:10px;margin-top:12px;font-size:13px}.ef-key-factors h4{font-size:13px;margin:0 0 6px}.ef-key-factors ul{padding-left:17px;margin:0}.ef-key-factors li{margin:4px 0}@media(min-width:1371px){.ef-theme #checkPanel>.ef-rating{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);column-gap:18px}.ef-rating>h3,.ef-rating>p,.ef-rating>small{grid-column:1}.ef-key-factors{grid-column:2;grid-row:1/span 5;border-top:0;border-left:1px solid #d9cfe0;padding:0 0 0 16px;margin:0}}.ef-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}.ef-metric{padding:13px;display:flex;gap:10px;align-items:flex-start;min-width:0}.ef-metric>.ef-icon{color:#64548a;margin-top:3px;width:23px;height:23px}.ef-metric-label{font-size:11px;color:var(--ef-muted);line-height:1.3}.ef-metric-value{font-size:19px;line-height:1.25;font-weight:750;margin:4px 0 2px;letter-spacing:-.4px}.ef-metric-note{font-size:11px;color:var(--ef-muted);line-height:1.35}.ef-chart{padding:16px 18px;margin-bottom:14px;min-width:0}.ef-chart h3{font-size:15px;margin-bottom:4px}.ef-chart small{display:block}.ef-chart svg{width:100%;height:auto;max-height:180px;display:block;margin-top:5px}.ef-chart-legend{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--ef-muted)}.ef-chart-legend span:before{content:'';display:inline-block;width:10px;height:10px;background:#7763b4;margin-right:6px;border-radius:2px}.ef-chart-legend span+span:before{background:#5eaa85}.ef-toolbar{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px}.ef-theme .ef-toolbar button{width:auto;flex:1 1 auto;padding:9px 10px;min-height:40px;font-size:12px;margin:0}.ef-theme #checkPanel>.ef-meta-toggle{font-size:13px;margin-top:0;margin-bottom:12px;width:calc(100% - 326px);text-align:left;color:#5940a0;background:#f9f8fd}.ef-meta-row{display:none}.ef-show-meta>.ef-meta-row{display:block}.ef-theme #checkPanel>.ef-meta-row:not(hr){padding:0 12px}.ef-theme #checkPanel>details{margin-top:0;margin-bottom:8px;padding:0;overflow:hidden}.ef-theme details{border:1px solid var(--ef-line);border-radius:10px;background:#fff;padding:12px;margin:10px 0}.ef-theme #checkPanel>details>summary{list-style:none;padding:14px 16px;display:flex;align-items:center;gap:11px;line-height:1.35;font-size:14px;position:relative;cursor:pointer}.ef-theme #checkPanel>details>summary::-webkit-details-marker{display:none}.ef-theme #checkPanel>details>summary:before{content:'·';flex:none;display:grid;place-items:center;background:#ececf2;color:#767a8b;font-size:18px;font-weight:800;width:26px;height:26px;border-radius:50%}.ef-theme #checkPanel>details>summary[data-state=partial]:before{content:'↗';background:#eee9fa;color:#5940a0}.ef-theme #checkPanel>details>summary[data-state=attention]:before{content:'!';background:#fff0d9;color:#9a5d09}.ef-theme #checkPanel>details>summary:after{content:'⌄';font-size:21px;color:#6b6d84;margin-left:auto;line-height:1}.ef-theme #checkPanel>details[open]>summary:after{transform:rotate(180deg)}.ef-theme #checkPanel>details[open]>summary{border-bottom:1px solid var(--ef-line);background:#faf9fd}.ef-theme #checkPanel>details>:not(summary){margin-left:16px;margin-right:16px}.ef-theme #checkPanel>details>table{width:calc(100% - 32px);max-width:calc(100% - 32px)}.ef-theme #checkPanel>details>div,.ef-theme #checkPanel>details>p,.ef-theme #checkPanel>details>ul{margin-top:12px;margin-bottom:12px}.ef-theme #checkPanel>details>a{display:inline-block;margin-top:10px;margin-bottom:14px}.ef-theme #checkPanel>details>h3,.ef-theme #checkPanel>details>h4{margin-top:18px}.ef-theme #checkPanel table{border-collapse:collapse;display:block;overflow-x:auto;max-width:100%;font-size:12px;line-height:1.4;-webkit-overflow-scrolling:touch}.ef-theme #checkPanel table th,.ef-theme #checkPanel table td{border-color:var(--ef-line)!important;padding:9px 10px!important;vertical-align:top}.ef-theme #checkPanel table th{background:#f3f1fa}.ef-theme #checkPanel table td:not(:first-child){white-space:nowrap}.ef-theme #checkPanel>h2:not(.ef-meta-row){margin-top:22px;font-size:20px}.ef-theme #checkPanel>p:not(.ef-meta-row){font-size:14px}.ef-theme #history pre,.ef-theme #database pre{background:#f5f4fa;border-radius:8px;padding:12px;font-size:12px}.ef-theme #home.active,.ef-theme #help.active,.ef-theme #settings.active,.ef-theme #sources.active,.ef-theme #history.active,.ef-theme #database.active,.ef-theme #documents.active,.ef-theme #monitoring.active{padding:22px;border:1px solid var(--ef-line);border-radius:15px;background:#fff;box-shadow:var(--ef-shadow)}
@media(min-width:1051px) and (max-width:1370px){.ef-side{width:262px}.ef-theme #checkPanel.ef-dashboard>:not(.ef-hero):not(.ef-side){margin-right:280px!important}.ef-theme #checkPanel>.ef-meta-toggle{width:calc(100% - 280px)}.ef-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.ef-search-head{align-items:flex-start;flex-direction:column;gap:10px}.ef-search-form{width:100%;max-width:none!important}.ef-hero{padding:18px}.ef-hero-info{flex-basis:45%}}
@media(max-width:1050px){body.ef-theme{padding:0 16px 24px}.ef-sidebar{position:relative;inset:auto;width:auto;margin:0 -16px 18px;padding:12px 16px;overflow:visible;border-radius:0 0 15px 15px}.ef-brand{padding:0 0 12px}.ef-brand .ef-icon{width:31px;height:31px}.ef-brand-title{font-size:17px}.ef-brand-sub{display:none}.ef-nav{flex-direction:row;overflow-x:auto;gap:5px;padding:0 0 3px;scrollbar-width:thin}.ef-theme .ef-nav button{width:auto;white-space:nowrap;flex-shrink:0;font-size:12px;padding:8px 10px;min-height:37px}.ef-theme .ef-nav .ef-icon{width:17px;height:17px}.ef-side-footer{display:none}.ef-theme #checkPanel.ef-dashboard{display:flex;flex-direction:column;gap:0}.ef-theme #checkPanel.ef-dashboard>:not(.ef-hero):not(.ef-side){margin-right:0!important}.ef-theme #checkPanel>.ef-meta-toggle{width:100%}.ef-side{position:static;width:100%;margin:12px 0 0;order:10;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ef-side-card{margin:0}.ef-hero-info{flex-basis:42%}.ef-search-head{gap:10px;align-items:flex-start;flex-direction:column}.ef-search-head .ef-search-form{max-width:none;width:100%}.ef-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:620px){body.ef-theme{font-size:14px;padding:0 12px 24px}.ef-sidebar{margin:0 -12px 16px;padding:12px}.ef-theme h2{font-size:21px}.ef-search-head .ef-search-form{grid-template-columns:minmax(0,1fr) auto;gap:7px}.ef-search-form button{padding-inline:13px}.ef-hero{padding:16px;gap:12px;flex-wrap:wrap}.ef-hero h2{font-size:19px}.ef-hero-icon{width:48px;height:48px}.ef-hero-icon .ef-icon{width:29px;height:29px}.ef-hero-main{flex-basis:calc(100% - 60px)}.ef-hero-info{flex-basis:100%;border-left:0;border-top:1px solid var(--ef-line);padding:10px 0 0;font-size:12px}.ef-hero-ids{font-size:12px;gap:4px 10px}.ef-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ef-metric{padding:10px;gap:7px}.ef-metric-value{font-size:17px}.ef-metric>.ef-icon{width:19px;height:19px}.ef-theme .ef-rating>p:first-of-type{font-size:19px}.ef-side{grid-template-columns:1fr}.ef-theme #checkPanel>details>summary{font-size:13px;padding:12px;gap:8px}.ef-theme #checkPanel>details>:not(summary){margin-left:12px;margin-right:12px}.ef-theme #checkPanel>details>table{width:calc(100% - 24px);max-width:calc(100% - 24px)}.ef-theme #home.active,.ef-theme #help.active,.ef-theme #settings.active,.ef-theme #sources.active,.ef-theme #history.active,.ef-theme #database.active,.ef-theme #documents.active,.ef-theme #monitoring.active{padding:15px}.ef-chart{padding:13px}.ef-toolbar{gap:5px}}
@media(prefers-reduced-motion:reduce){.ef-theme *{transition:none!important;scroll-behavior:auto!important}}
`;
    style.textContent+=`
.ef-theme #checkPanel>.ef-rating[data-level=green]{background:#edf8f0;border-color:#badbc5!important}.ef-rating[data-level=green]>p:first-of-type:before{background:#31955b;box-shadow:0 0 0 4px #31955b25}
.ef-theme .ef-search-form .ef-manual-start{grid-column:1/-1;width:100%;height:auto;min-height:44px;background:#eee9f9;color:#50388a}.ef-manual-box{margin:16px 0;padding:16px;border:1px solid #dcd7ec;border-radius:12px;background:#faf9fe}.ef-manual-box h3{margin:0 0 10px}.ef-manual-item{background:#fff!important}.ef-manual-item summary[data-manual-status=ok]{color:#16713e}.ef-manual-item summary[data-manual-status=warn]{color:#805800}.ef-manual-item summary[data-manual-status=bad]{color:#a61b1b}.ef-manual-box textarea{display:block;width:100%;padding:12px;margin:6px 0;box-sizing:border-box}.ef-manual-box input[type=date]{min-height:44px}.ef-theme .ef-manual-box button{min-height:44px}
`;
    style.textContent+='\n.ef-review-types{white-space:pre-line;font-size:13px;overflow-wrap:anywhere}';
    style.textContent+=`
.ef-theme #checkPanel>.ef-rating{display:block!important}.ef-theme .ef-rating .ef-review-types{margin:12px 0}.ef-theme .ef-rating .ef-review-group{border:1px solid #dcd7ec;border-radius:9px;padding:0;background:#ffffffa8;margin:6px 0}.ef-theme .ef-rating .ef-review-group>summary{padding:10px 12px;font-size:13px;font-weight:600;cursor:pointer}.ef-theme .ef-rating .ef-review-group ul,.ef-critical-list ul{margin:6px 12px 12px;padding-left:18px;font-size:13px}.ef-critical-list h4{font-size:13px;margin:6px 0;color:#a61b1b}.ef-critical-list li{color:#8e2020}.ef-theme .ef-key-factors{border-top:1px solid #d9cfe0;border-left:0;padding:10px 0 0;margin-top:12px}.ef-theme .ef-exceptions{font-size:13px;color:#286540;white-space:pre-line}.ef-theme input[type=checkbox]{appearance:auto;width:20px!important;height:20px!important;min-height:0!important;max-width:20px;padding:0!important;margin:0 10px 0 0!important;flex:none;accent-color:#7052aa}.ef-theme .ef-check-label{display:flex!important;align-items:flex-start;gap:8px;margin:12px 0;line-height:1.45;cursor:pointer}.ef-owner-row{padding:12px;border:1px solid #dcd7ec;border-radius:9px;margin:10px 0;background:#fff}.ef-calc-result{font-weight:600;border-left:3px solid #7052aa;padding-left:9px}.ef-calc-result[data-status=bad]{color:#a61b1b}.ef-calc-result[data-status=warn]{color:#805800}.ef-calc-result[data-status=ok]{color:#16713e}.ef-manual-hero{font-size:12px;color:#574197;white-space:pre-line}.ef-theme input[type=date]{min-width:0;width:100%;max-width:100%}.ef-review-group[hidden],.ef-critical-list[hidden],.ef-exceptions[hidden]{display:none!important}
@media(max-width:620px){.ef-theme #checkPanel>.ef-rating{padding:14px!important}.ef-theme .ef-search-head h2{white-space:normal}.ef-manual-box{padding:10px}.ef-owner-row{padding:8px}.ef-theme .ef-review-group>summary{overflow-wrap:anywhere}.ef-theme .ef-rating>p:first-of-type{font-size:18px}}
`;
    document.head.appendChild(style);document.body.classList.add('ef-theme');
    style.textContent+=`
.ef-theme .ef-save-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px}
.ef-theme .ef-save-top button{width:auto;margin:0;padding:10px 18px;font-size:14px}
.ef-save-top .ef-action-message{flex:1 1 155px;font-size:13px;margin:0}
.ef-save-top .ef-action-message:empty{display:none}
.ef-more-reasons>summary{cursor:pointer;padding:9px 12px;color:#563f9d;font-size:13px;border-top:1px solid #e6e1f1}
.ef-results{margin-top:10px;padding:10px 12px;border:1px solid #ded7f2;border-radius:12px;background:#fff;color:#30244e;font-size:13px}
.ef-theme .ef-save-top a.ef-jump-results{display:inline-block;background:#ede8fb;color:#56349e;padding:9px 13px;border-radius:9px;font-size:13px;font-weight:600;text-decoration:none}
.ef-results-head,.ef-filters{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.ef-results-head{justify-content:space-between;margin-bottom:6px}
.ef-theme #checkPanel .ef-results button{width:auto;min-height:32px;padding:6px 9px;margin:0;font:inherit;font-weight:600;line-height:1.35;background:#f4f1fb;color:#523693;border:1px solid transparent;border-radius:9px}
.ef-theme #checkPanel .ef-results button:hover,.ef-theme #checkPanel .ef-results button[aria-pressed=true]{border-color:#7656c4;background:#eee8ff}
.ef-theme #checkPanel .ef-results button:disabled{opacity:1;color:#69617e;background:#f7f6fb;cursor:default}
.ef-results [data-filter=red],.ef-results [data-color=red]{--dot:#c43748}
.ef-results [data-filter=yellow],.ef-results [data-color=yellow]{--dot:#da9509}
.ef-results [data-filter=green],.ef-results [data-color=green]{--dot:#248453}
.ef-results [data-filter=gray],.ef-results [data-color=gray]{--dot:#808497}
.ef-results [data-filter=na],.ef-results [data-color=na]{--dot:#fff}
.ef-results [data-filter]:not([data-filter=all]):before,.ef-results summary span:before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;border:1px solid #45316240;background:var(--dot);margin-right:5px}
.ef-results-list{max-height:min(480px,58vh);overflow:auto;margin-top:8px;overscroll-behavior:contain}
.ef-results-list small{display:block;color:#615874;padding:6px 2px}
.ef-theme .ef-results-list details{border:none;border-top:1px solid #eae5f5;margin:0;padding:0 2px 6px;font-size:13px;overflow-wrap:anywhere;line-height:1.45}
.ef-theme .ef-results-list summary{cursor:pointer;padding:9px 0 4px;color:#40375a}
.ef-results-list summary span{display:inline-block;min-width:122px;font-weight:500;margin-right:5px}
.ef-results-list details>div{margin:4px 0;white-space:pre-line}
.ef-result-row{position:relative}
.ef-theme #checkPanel .ef-results-list summary{padding-right:46px;min-height:44px}
.ef-theme #checkPanel .ef-results button.ef-open-row{position:absolute;top:3px;right:1px;width:40px;height:38px;line-height:1;font-size:19px;padding:0}
.ef-theme #checkPanel>details[open]{overflow:clip}
.ef-theme #checkPanel>details>button.ef-to-decision{display:block;position:sticky;top:max(8px,env(safe-area-inset-top));z-index:3;width:auto;min-height:36px;margin:6px 12px 4px auto;padding:6px 12px;border-radius:20px;background:#f4f0ff;color:#523393;border:1px solid #dcd0f6;box-shadow:0 2px 6px #3723631a;font-size:13px}
.ef-to-decision:before{content:'↑';margin-right:6px}
.ef-theme #checkPanel>details :is(input,textarea,select,summary,[data-auto-metric]){scroll-margin-top:54px}
.ef-theme #ef-decision{scroll-margin-top:8px}
.ef-results-list summary:focus{outline:2px solid #8058c4;outline-offset:-2px;border-radius:8px}
@media print{.ef-to-decision,.ef-open-row{display:none!important}}
@media(max-width:620px){.ef-results{padding:9px}.ef-filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.ef-theme #checkPanel .ef-filters button{font-size:12px;min-height:36px;padding:5px 2px}.ef-results-list summary span{display:inline;min-width:0}.ef-results-list summary b{display:block}}
.ef-review-group>small{display:block;padding:0 12px 8px}
.ef-finding{border-top:1px solid #e6e1f1;padding:8px 12px;line-height:1.48;font-size:13px;color:#332b4a;overflow-wrap:anywhere}
.ef-finding summary{color:#4b348d;cursor:pointer;font-weight:650}.ef-finding summary span{font-weight:500;color:#645b76}
.ef-finding>div{margin:4px 0;white-space:pre-line}.ef-finding strong{color:#51426b;margin-right:5px}
.ef-theme .ef-finding button{font-size:13px;padding:5px 10px;margin:5px 0 0;background:#eee8ff;color:#5028a4;border:1px solid #dbceff;border-radius:8px}
.ef-theme .ef-finding button:hover{background:#e2d7ff}
[data-auto-metric]:focus{outline:2px solid #7655ce;outline-offset:3px;border-radius:4px}
.ef-empty small{display:block;max-width:620px;margin:8px auto}
.ef-theme .ef-empty button{width:auto;padding:12px 18px}
@media(min-width:1050px){
.ef-theme .ef-search-head .ef-search-form{grid-template-columns:minmax(160px,1fr) auto auto}
.ef-theme .ef-search-head .ef-search-form .ef-manual-start{grid-column:3;grid-row:2;margin:0;padding-inline:16px}
}
.ef-theme .ef-steps{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.ef-theme .ef-steps button,.ef-theme .ef-cases button{font-size:13px;width:auto;padding:9px 13px;background:#eee9fb;color:#482685}
.ef-cases{border:1px solid #dcd7ec;border-radius:12px;padding:14px;margin:14px 0;background:#faf9fe}
.ef-case-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:end;border-bottom:1px solid #dedbe9;padding:12px 0}
.ef-case-row span{grid-column:span 2;align-self:center}
.ef-theme #checkPanel label input:not([type=checkbox]){width:100%;margin:5px 0 10px;padding:10px;box-sizing:border-box;border:1px solid #cec8e6;border-radius:8px;font:inherit}
.ef-theme #checkPanel :is(input,textarea,select){min-width:0;max-width:100%;color:#292445}
.ef-theme #checkPanel [hidden]{display:none!important}
.ef-theme #checkPanel .ef-source-note{font-size:13px;color:#764700;margin-top:8px}
.ef-theme #checkPanel .ef-source-note:empty{display:none}
.ef-theme .ef-actions button:first-of-type{box-shadow:0 3px 8px #33216e25}
.ef-theme #checkPanel :is(p,label,summary,li){overflow-wrap:anywhere}
.ef-theme #help li{margin:12px 0;line-height:1.55}
@media(max-width:620px){
.ef-case-row{grid-template-columns:1fr}
.ef-case-row span{grid-column:auto}
.ef-theme #checkPanel :is(input,select,textarea){font-size:16px!important}
.ef-theme .ef-steps button{flex:1 1 43%;min-height:44px}
}
`;
    const nav=E('aside','ef-sidebar');nav.setAttribute('aria-label','Главная навигация');
    const brand=add(nav,'div','ef-brand');brand.appendChild(icon('logo'));const brandText=add(brand,'div','ef-brand-title','Единая формула проверки');add(brandText,'span','ef-brand-sub','Аналитика контрагентов');
    const navList=add(nav,'nav','ef-nav');const navItems=[['search','search','Проверка контрагента'],['database','database','База контрагентов'],['history','history','История проверок'],['documents','docs','Документы'],['sources','sources','Источники данных'],['settings','settings','Методика и настройки'],['help','help','Инструкция'],['monitoring','history','Мониторинг (план)']];
    for(const [id,ic,title] of navItems){if(!document.getElementById(id)||title.includes('(план)'))continue;const b=btn(navList,'',()=>openPage(id),'');b.dataset.page=id;b.append(icon(ic),document.createTextNode(title));}
    const footer=add(nav,'div','ef-side-footer');add(footer,'strong','','Единая формула · '+VERSION);add(footer,'span','','Конкурсный прототип');add(footer,'p','','Официальные источники · без платных API');
    document.body.prepend(nav);
    function activeNav(){const id=document.querySelector('.page.active')?.id;for(const b of navList.querySelectorAll('button')){if(b.dataset.page===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}
    openPage=function(id){if(id==='documents'&&!checkPanel.hidden){const docs=section('Документы и полномочия');if(docs){oldPage('search');activeNav();jump(docs,true);return;}}oldPage(id);activeNav();};
    const documentPage=document.getElementById('documents');if(documentPage){documentPage.replaceChildren();add(documentPage,'h2','','Проверка документов');add(documentPage,'p','','Индивидуальный чек-лист создаётся после автоматической или ручной проверки. Загрузка и автоматический анализ файлов пока не реализованы.');btn(documentPage,'Начать проверку',()=>openPage('search'),'ef-primary');}
    const search=document.getElementById('search');
    if(search){const h=search.querySelector('h2'), label=search.querySelector('label[for=inn]'),input=document.getElementById('inn'), start=document.getElementById('checkButton');if(h&&label&&input&&start){const head=E('div','ef-search-head'),form=E('div','ef-search-form');h.before(head);head.append(h,form);form.append(label,input,start);window.efGuide?.search(label,input);start.textContent='Автопроверка';const manual=btn(form,'Ручная проверка',()=>window.efStartManual?.(),'ef-manual-start');const syncManual=()=>manual.disabled=start.disabled||typeof window.efStartManual!=='function';new MutationObserver(syncManual).observe(start,{attributes:true,attributeFilter:['disabled']});syncManual();}
        const empty=E('div','ef-empty');empty.appendChild(icon('search'));add(empty,'h3','','Начните проверку контрагента');add(empty,'p','','Вставьте 10 цифр ИНН организации и нажмите «Автопроверка». Сверьте компанию и причины оценки, затем сохраните справку. Для ИП доступна памятка по 12 цифрам ИНН.');add(empty,'small','','«Ручная проверка» начинает новую карточку без запросов. Чтобы дополнить автопоиск, оставайтесь в результатах.');
        btn(empty,'Как проверить контрагента',()=>openPage('help'));
        search.appendChild(empty);
        const sync=()=>{empty.hidden=!checkPanel.hidden||!!document.getElementById('checkButton')?.disabled;};new MutationObserver(sync).observe(checkPanel,{attributes:true,attributeFilter:['hidden']});if(start)new MutationObserver(sync).observe(start,{attributes:true,attributeFilter:['disabled']});sync();}
    for(const p of document.querySelectorAll('.version,#settings p'))if(/Версия(?: приложения)?:/.test(p.textContent))p.textContent='Версия приложения: '+VERSION;
    if(document.querySelector('#home.active'))openPage('search');else activeNav();
    function direct(name){return Array.from(checkPanel.children).find(e=>e.tagName==='P'&&e.firstElementChild?.textContent===name+': ');}
    function value(name){const p=direct(name);return p?p.textContent.slice(name.length+2):'';}
    function setVersion(){const p=direct('Версия приложения');if(p){p.replaceChildren();add(p,'strong','','Версия приложения: ');p.appendChild(document.createTextNode(VERSION));}}
    function section(name){return Array.from(checkPanel.children).find(e=>e.tagName==='DETAILS'&&e.querySelector('summary')?.textContent.startsWith(name+' — '));}
    const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
    const money=(x,unit)=>{if(num(x)===null||unit!=='thousand_rub')return 'Нет данных';const rub=x*1000;return Math.abs(rub)>=1e6?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(rub/1e6)+' млн ₽':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(rub)+' ₽';};
    function jump(el,open=false){if(!el)return;if(open&&el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}
    function metric(p,ic,label,val,note,known=false){const box=add(p,'div','ef-metric');box.dataset.manualKey=ic;box.dataset.autoKnown=String(known);box.dataset.autoValue=val||'Нет данных';box.dataset.autoNote=note||'';box.appendChild(icon(ic));const b=add(box,'div');add(b,'div','ef-metric-label',label);add(b,'div','ef-metric-value',val||'Нет данных');add(b,'div','ef-metric-note',note||'');}
    function chart(reports){const valid=reports.filter(r=>r.unit==='thousand_rub'&&(num(r.financialResult?.['2110'])!==null||num(r.financialResult?.['2400'])!==null)).slice().sort((a,b)=>a.year-b.year);if(!valid.length)return null;
        const card=skip(E('div','ef-chart'));add(card,'h3','','Финансовая динамика');add(card,'small','','Данные годовых отчётов · млн ₽');
        const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 600 148');svg.setAttribute('role','img');svg.setAttribute('aria-label',valid.map(r=>`${r.year}: выручка ${money(num(r.financialResult?.['2110']),r.unit)}, чистая прибыль ${money(num(r.financialResult?.['2400']),r.unit)}`).join('; '));card.appendChild(svg);
        const S=(tag,attrs,text)=>{let e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;svg.appendChild(e);return e;};
        const vals=valid.flatMap(r=>['2110','2400'].map(k=>num(r.financialResult?.[k]))).filter(v=>v!==null).map(v=>v/1000);let min=Math.min(0,...vals),max=Math.max(0,...vals);if(max===min)max=min+1;const y=v=>12+(max-v)/(max-min)*104,zero=y(0);const fmt=v=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(v);
        for(const v of [...new Set([max,0,min])]){const yy=y(v);S('line',{x1:58,x2:590,y1:yy,y2:yy,stroke:'#e2dfeb','stroke-width':v===0?1.4:1});S('text',{x:50,y:yy+4,'text-anchor':'end',fill:'#62677f','font-size':11},fmt(v));}
        const step=532/valid.length;valid.forEach((r,i)=>{const cx=58+step*(i+.5),bw=Math.min(52,step*.24);['2110','2400'].forEach((k,j)=>{const raw=num(r.financialResult?.[k]);if(raw===null)return;const v=raw/1000,yy=y(v);const rect=S('rect',{x:cx+(j===0?-bw-3:3),y:Math.min(yy,zero),width:bw,height:Math.max(1,Math.abs(yy-zero)),rx:4,fill:j===0?'#7763b4':'#5eaa85'});const title=document.createElementNS(ns,'title');title.textContent=`${r.year}: ${k==='2110'?'Выручка':'Чистая прибыль'} ${fmt(v)} млн ₽`;rect.appendChild(title);});S('text',{x:cx,y:138,'text-anchor':'middle',fill:'#62677f','font-size':12},String(r.year));});
        const legend=add(card,'div','ef-chart-legend');add(legend,'span','','Выручка');add(legend,'span','','Чистая прибыль / убыток');return card;}
    function partyNotice(company,rating){
        const note=E('details','ef-party');
        note.open=true;
        const summary=add(note,'summary','','ЕГРЮЛ · прочитано '+company.pagesRead+' из '+company.pdfPages+' страниц');
        add(note,'p','','Сверьте ИНН и КПП стороны договора. Для филиала проверьте полномочия подписанта.');
        const guidance=add(note,'details');
        add(guidance,'summary','','Чей ИНН проверять?');
        add(guidance,'p','','Если договор заключает головная организация, проверьте её ИНН. Дочерняя компания — отдельное юрлицо со своим ИНН.');
        add(guidance,'p','','Филиал действует от имени организации. ИНН общий, КПП может отличаться. Сверьте доверенность и право подписать этот договор.');
        const actions=add(note,'div','ef-party-actions');
        btn(actions,'Продолжить',()=>{
            note.open=false;
            const target=rating||summary;
            if(rating)rating.tabIndex=-1;
            target.focus({preventScroll:true});
            jump(target);
        },'ef-primary');
        btn(actions,'Другой ИНН',()=>{
            if(!confirm('Начать проверку другого ИНН? Текущая карточка закроется. Если нужно сохранить результат, нажмите «Отмена» и «Сохранить проверку».'))return;
            checkInput.value='';
            checkInput.dispatchEvent(new Event('input',{bubbles:true}));
            checkInput.focus();
            checkInput.scrollIntoView({block:'center'});
        });
        return note;
    }
    function decorate(inn,res,tax){
        setVersion();checkPanel.classList.remove('ef-show-meta');const original=Array.from(checkPanel.children);const first=original.find(e=>e.tagName==='DETAILS');if(!first)return;
        const company=res?.data, finance=res?.finance, reports=Array.isArray(finance?.reports)?finance.reports:[],latest=reports[0];
        const rating=original.find(e=>e.id==='ef-decision');
        const heading=original.find(e=>e.tagName==='H2'&&e.textContent==='Предварительное заключение');
        const docs=section('Документы и полномочия');const hero=skip(E('div','ef-hero'));const hi=add(hero,'div','ef-hero-icon');hi.appendChild(icon('building'));const main=add(hero,'div','ef-hero-main');add(main,'div','ef-hero-kicker','Карточка контрагента');
        const card=window.efProfile?.select(inn,res,tax);
        if(card)window.efProfile.title(main,card);
        else{
            add(main,'h2','',company?.name||tax?.record?.name||finance?.name||'Наименование не установлено');
            add(main,'div','ef-hero-ids','ИНН '+inn);
        }
        if(res){
            const sources=add(main,'details','ef-sources');
            add(sources,'summary','','Источники и ручная сверка');
            const line=(label,status,url,step)=>{
                const p=add(sources,'p','');
                add(p,'strong','',label+' · ');
                p.appendChild(document.createTextNode(status+' '));
                const a=add(p,'a','',step);
                a.href=url;a.target='_blank';a.rel='noopener noreferrer';
            };
            const empty='Автозапрос не выполнялся.';
            const registry=company?egrulDescription(res):res?.onlineError||empty;
            const accounts=finance?.status==='ok'?'Доступны формы за '+reports.map(r=>r.year).join(', ')+' гг.':
                finance?.status==='not_found'?'Организация не найдена в ГИР БО. Это не доказывает несдачу отчёта.':
                finance?.message||empty;
            const staff=res.staff;
            line('ЕГРЮЛ',registry,'https://egrul.nalog.ru/','Введите ИНН и откройте полную выписку');
            line('ГИР БО',accounts,'https://bo.nalog.gov.ru/','Найдите по ИНН или запросите отчётность у организации');
            const local=data=>data?.localArchive?'Локальный архив ФНС. ':'';
            line('Долг',tax?local(tax)+(tax.record?'Есть запись на ':'Нет записи на ')+tax.manifest.asOf+'.':res?.taxError||empty,
                'https://pb.nalog.ru/','Сверьте текущий долг по ИНН');
            line('Штат',local(staff)+(staff?.status==='ok'?value('Среднесписочная численность'):staff?.status==='not_found'?'Нет записи за '+staff.manifest.year+' год.':staff?.message||'Выгрузка не получена.'),
                'https://www.nalog.gov.ru/opendata/7707329152-sshr2019/','Сверьте выгрузку или запросите годовой РСВ');
            if(company?.mode==='partial'){
                main.insertBefore(partyNotice(company,rating),sources);
            }else if(!company||company.mode==='search'){
                const message=add(main,'p','ef-source-note',!company?'ЕГРЮЛ недоступен. Остальные результаты показаны отдельно.':
                    'ФНС нашла организацию. Доступны реквизиты поиска, без подтверждения по выписке.');
                main.insertBefore(message,sources);
            }
        }
        if(card)window.efProfile.info(hero,card,value('Время автоматического поиска'));
        const side=skip(E('aside','ef-side'));side.setAttribute('aria-label','Документы и действия');
        const dc=add(side,'div','ef-side-card');let dh=add(dc,'h3');dh.append(icon('docs'),document.createTextNode('Чек-лист документов'));const preview=add(dc,'div','ef-doc-preview');const prog=add(dc,'div','ef-progress');const fill=add(prog,'span');const count=add(dc,'small','','');btn(dc,'Открыть все документы',()=>jump(docs,true));
        const ac=add(side,'div','ef-side-card ef-actions');let ah=add(ac,'h3');ah.append(icon('check'),document.createTextNode('Действия'));
        const actions=original.filter(e=>e.tagName==='BUTTON'&&/^(Сохранить проверку|Скачать отч[её]т|Копировать отч[её]т|Печать)/.test(e.textContent));for(const b of actions){if(b.textContent==='Сохранить проверку')b.classList.add('ef-primary');ac.appendChild(b);}const msg=original.filter(e=>e.tagName==='P'&&e.dataset?.reportSkip==='1'&&e.getAttribute('aria-live')==='polite').pop();if(msg){msg.classList.add('ef-action-message');ac.appendChild(msg);}add(ac,'small','','Для PDF выберите «Сохранить как PDF» в окне печати. Для истории нажмите «Сохранить проверку» в заключении.');
        const topSave=add(main,'div','ef-save-top');
        const saveButton=actions.find(b=>b.textContent==='Сохранить проверку');
        if(saveButton){
            if(rating){
                const link=add(topSave,'a','ef-jump-results','К заключению ↓');
                link.href='#ef-decision';
                link.onclick=event=>{event.preventDefault();rating.focus({preventScroll:true});jump(rating);};
            }
            rating.appendChild(saveButton);
            const confirmation=add(rating,'span','ef-action-message');
            confirmation.setAttribute('role','status');
            saveButton.addEventListener('click',()=>{confirmation.textContent=msg?.textContent||'';});
        }
        checkPanel.prepend(hero);hero.after(side);let anchor=side;if(rating){rating.classList.add('ef-rating');anchor.after(rating);anchor=rating;}
        const metrics=skip(E('div','ef-metrics'));metric(metrics,'staff','Численность',value('Среднесписочная численность')||'Не подтверждена','Данные ФНС',/^\d+ чел\./.test(value('Среднесписочная численность')||''));metric(metrics,'money','Уставный капитал',value('Уставный капитал')||'Нет данных','По выписке ЕГРЮЛ',company?.capitalRub!=null&&String(company.capitalRub).trim()!==''&&Number.isFinite(Number(company.capitalRub)));metric(metrics,'trend','Выручка',money(num(latest?.financialResult?.['2110']),latest?.unit),latest?String(latest.year)+' год':'Отчётность не получена',latest?.unit==='thousand_rub'&&num(latest?.financialResult?.['2110'])!==null);metric(metrics,'chart','Чистая прибыль / убыток',money(num(latest?.financialResult?.['2400']),latest?.unit),latest?String(latest.year)+' год':'Отчётность не получена',latest?.unit==='thousand_rub'&&num(latest?.financialResult?.['2400'])!==null);anchor.after(metrics);anchor=metrics;
        const graph=chart(reports),financeSection=section('Финансы и имущество');if(graph&&financeSection){financeSection.querySelector('summary').after(graph);}
        const tools=skip(E('div','ef-toolbar'));btn(tools,'Все результаты',()=>{const el=rating?.querySelector('.ef-results [data-filter=all]');if(el){el.click();jump(el);}else jump(first);});if(docs){btn(tools,'Параметры договора',()=>{docs.open=true;jump(docs.querySelector('input')||docs);});btn(tools,'Документы',()=>jump(docs,true));}btn(tools,'Отчёт',()=>jump(ac));anchor.after(tools);anchor=tools;
        const steps=skip(E('div','ef-steps'));
        for(const [text,selector] of [['Сверить статус','[data-field=status]'],['Имущество','[data-criterion=assets]'],['Налоги ФНС','[data-criterion=tax]'],['Суды','[id=legal-status-0]'],['Банкротство','[id=legal-status-1]']]){
            const el=checkPanel.querySelector(selector);
            if(!el)continue;
            btn(steps,text,()=>{
                checkPanel.efGuide?.reveal(el);for(let p=el;p&&p!==checkPanel;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
                jump(el.closest('.ef-manual-item')||el,true);
            });
        }
        anchor.after(steps);anchor=steps;
        const toggle=skip(btn(E('div'),'Все реквизиты и сведения об источниках',()=>{const shown=checkPanel.classList.toggle('ef-show-meta');toggle.setAttribute('aria-expanded',String(shown));toggle.textContent=shown?'Свернуть подробные реквизиты':'Все реквизиты и сведения об источниках';},'ef-meta-toggle'));toggle.setAttribute('aria-expanded','false');anchor.after(toggle);
        // Сохраняем исходные строки непосредственными детьми checkPanel: report.js читает их при сохранении.
        for(const e of original){if(e===first)break;if(e!==rating&&e!==side&&!actions.includes(e)&&e!==msg)e.classList.add('ef-meta-row');}
        checkPanel.classList.add('ef-dashboard');
        const layout=()=>checkPanel.style.setProperty('--ef-side-top',(hero.offsetHeight+18)+'px');layout();if(typeof ResizeObserver==='function'){layoutObserver=new ResizeObserver(layout);layoutObserver.observe(hero);}
        function refreshSections(){for(const d of checkPanel.querySelectorAll(':scope > details')){const s=d.querySelector('summary');if(!s)continue;const t=s.textContent;let state=/выявлены сведения|найдено судебное|найдено действующее|признаки банкротства/i.test(t)?'attention':/проверено частично|проверено полностью|сведения не найдены в пределах поиска|подтверждено исключение/i.test(t)?'partial':'unknown';if(t.startsWith('Налоги и задолженности')&&tax?.totals?.total>0)state='attention';s.dataset.state=state;}}
        function refreshDocs(){preview.replaceChildren();const entries=Array.from(docs?.querySelectorAll('details')||[]).map(d=>d.querySelector('summary')).filter(Boolean);let done=0;for(const s of entries){if(/ — (Проверено сотрудником|Замена с заключением юриста|Есть замечания|Не применимо)$/.test(s.textContent))done++;}entries.slice(0,5).forEach(s=>{const b=btn(preview,'',()=>{checkPanel.efGuide?.reveal(s);docs.open=true;jump(s.parentElement,true);},'');const text=s.textContent,mark=/ — Есть замечания$/.test(text)?'issue':/ — (Проверено сотрудником|Замена с заключением юриста|Не применимо)$/.test(text)?'done':/ — Запрошено$/.test(text)?'requested':'pending';const ind=add(b,'span','ef-doc-ind',mark==='done'?'✓':mark==='issue'?'!':mark==='requested'?'◷':'□');ind.dataset.state=mark;add(b,'span','',text);});if(entries.length>5)add(preview,'small','','Ещё '+(entries.length-5)+' позиций в полном перечне');if(!entries.length)add(preview,'small','','Перечень пока недоступен.');count.textContent=`Зафиксировано оценок: ${done} из ${entries.length}`;fill.style.width=(entries.length?done/entries.length*100:0)+'%';prog.setAttribute('role','progressbar');prog.setAttribute('aria-label','Оценки документов');prog.setAttribute('aria-valuemin','0');prog.setAttribute('aria-valuemax',String(entries.length||1));prog.setAttribute('aria-valuenow',String(done));}
        checkPanel.efGuide?.attach(hero,rating);
        refreshSections();refreshDocs();observer=new MutationObserver(()=>{refreshSections();refreshDocs();});if(rating)for(const p of rating.querySelectorAll(':scope > p'))observer.observe(p,{childList:true,subtree:true,characterData:true});for(const s of checkPanel.querySelectorAll(':scope > details > summary'))observer.observe(s,{childList:true,subtree:true,characterData:true});for(const s of Array.from(docs?.querySelectorAll('details')||[]).map(d=>d.querySelector('summary')).filter(Boolean))observer.observe(s,{childList:true,subtree:true,characterData:true});
    }
    checkRender=function(inn,res,tax,...rest){if(observer){observer.disconnect();observer=null;}if(layoutObserver){layoutObserver.disconnect();layoutObserver=null;}checkPanel.classList.remove('ef-dashboard','ef-show-meta');prev(inn,res,tax,...rest);try{decorate(inn,res,tax);}catch(e){console.error('Не удалось оформить карточку:',e);checkPanel.classList.remove('ef-dashboard','ef-show-meta');for(const n of checkPanel.querySelectorAll('.ef-meta-row'))n.classList.remove('ef-meta-row');}};
})();
