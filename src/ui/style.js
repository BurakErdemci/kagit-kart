import { deckle } from './dom.js';

// All UI CSS, injected once as a <style> element. Sizes are in em of the overlay root, whose font-size
// scales with the viewport (≈20px at 1080p, never below 11px so phone text and thumb targets stay usable).
export function buildCSS(bodyFont) {
  const body = bodyFont || 'system-ui, sans-serif';
  const dk = [11, 23, 37, 51, 67].map((s, i) => `.kk-ui .kk-dk${i}{clip-path:${deckle(s)}}`).join('\n');
  const dkFine = `.kk-ui .kk-dkf{clip-path:${deckle(91, 2, 3.2)}}`;

  return `
#kk-root{touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.kk-ui{
  --ink:#2d2a32; --ink2:rgba(45,42,50,.72); --ink3:rgba(45,42,50,.45);
  --paper:#f3ead3; --paper-hi:#faf4e4; --paper-lo:#e4d6b2; --kraft:#c9a06b;
  --cloth:#2e4f58; --cloth-lo:#1f363d; --cloth-hi:#3d6671;
  --gold:#d8ad4c; --red:#d9483b; --blue:#5f7fa3; --mustard:#f2c14e; --rose:#e56b6f; --green:#6f9a58;
  --p1:#e3a623; --p2:#7d97b8; --p3:#c8693a;
  --fb:${body};
  --sat:env(safe-area-inset-top,0px); --sab:env(safe-area-inset-bottom,0px);
  --sal:env(safe-area-inset-left,0px); --sar:env(safe-area-inset-right,0px);
  --shadow:.28em .32em 0 rgba(45,42,50,.88);
  position:absolute; inset:0; z-index:10; overflow:hidden; pointer-events:none;
  font-family:var(--fb); font-weight:600; color:var(--ink); line-height:1.2;
  font-size:clamp(11px, min(1.04vw, 1.95vh), 20px);
  -webkit-font-smoothing:antialiased; -webkit-user-select:none; user-select:none;
  -webkit-touch-callout:none; touch-action:none; -webkit-tap-highlight-color:transparent;
}
.kk-ui *{box-sizing:border-box}
:where(.kk-ui) button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:inherit;-webkit-tap-highlight-color:transparent}
:where(.kk-ui) button:focus{outline:none}
.kk-layer{position:absolute; inset:0; pointer-events:none}
.kk-layer[hidden]{display:none!important}
.kk-hit{pointer-events:auto}
.kk-svg{display:inline-block; line-height:0}
.kk-svg svg{width:100%; height:100%; display:block; overflow:visible}
${dk}
${dkFine}

/* ---------------------------------------------------------------- paper primitives */
.kk-sheet{position:relative; filter:drop-shadow(var(--shadow)); transition:transform .16s cubic-bezier(.3,1.6,.5,1), filter .16s}
.kk-paper{position:relative; background:
    repeating-linear-gradient(115deg, rgba(45,42,50,.022) 0 1px, transparent 1px 7px),
    repeating-linear-gradient(23deg, rgba(255,255,255,.07) 0 2px, transparent 2px 11px),
    var(--paper)}
.kk-dots{background-image:radial-gradient(currentColor 34%, transparent 37%); background-size:.42em .42em;
  -webkit-mask-image:linear-gradient(160deg, #000 10%, transparent 85%); mask-image:linear-gradient(160deg, #000 10%, transparent 85%)}
.kk-lt{display:inline-block; line-height:1; white-space:nowrap}
.kk-lt svg{display:inline-block}
/* index.html sizes every canvas under #kk-root to the full screen (meant for WebGL); lettering canvases opt out */
#kk-root .kk-ltc{display:block; position:relative; inset:auto; width:auto; height:auto}
.kk-h{display:block; line-height:1.1; color:var(--ink)}
/* A cut-paper word cannot wrap: when a heading is wider than its card it scales down instead of spilling */
.kk-h>.kk-lt{display:block; max-width:100%}
.kk-h>.kk-lt>svg{max-width:100%}
.kk-kicker{font-weight:800; font-size:.78em; letter-spacing:.14em; color:var(--ink2)}
.kk-label{position:absolute; padding:.7em 1.4em .8em; transform:rotate(-1.6deg)}
.kk-label .kk-paper{padding:.55em 1.1em .7em}

/* focus: the card lifts, straightens and grows a ribbon bookmark */
.kk-focusable{outline:none}
.kk-focusable.is-focus>.kk-sheet, .kk-focusable.is-focus.kk-sheet{
  transform:translateY(-.5em) rotate(0deg) scale(1.035)!important; filter:drop-shadow(.42em .62em 0 rgba(45,42,50,.9))}
.kk-ribbon{position:absolute; top:-.5em; right:1.2em; width:1.3em; height:2.8em; z-index:3; pointer-events:none;
  background:linear-gradient(90deg, #b9362c, var(--red) 40%, #e8685c 55%, var(--red) 70%);
  clip-path:polygon(0 0,100% 0,100% 100%,50% 78%,0 100%); transform-origin:top; transform:scaleY(0);
  transition:transform .18s cubic-bezier(.3,1.6,.5,1)}
.kk-focusable.is-focus .kk-ribbon{transform:scaleY(1)}

/* pop-up entrance: cards fold up from a hinge on the page */
@keyframes kk-popup{0%{transform:perspective(60em) rotateX(-92deg); opacity:0}10%{opacity:1}55%{transform:perspective(60em) rotateX(9deg)}
  78%{transform:perspective(60em) rotateX(-3deg)}100%{transform:perspective(60em) rotateX(0)}}
@keyframes kk-fold{to{transform:perspective(60em) rotateX(-92deg)}}
.kk-pop{transform-origin:50% 100%; animation:kk-popup .62s cubic-bezier(.25,.8,.3,1) var(--d, 0ms) both}
/* the first screen after the title waits for the book's cover to land */
.kk-late .kk-pop{animation-delay:calc(var(--d, 0ms) + .8s)}
@keyframes kk-fadein{from{opacity:0}}
.kk-late .kk-steps{animation:kk-fadein .3s .9s both}
.kk-rm .kk-late .kk-steps{animation:none}
.kk-folding .kk-pop{animation:kk-fold .16s ease-in both}
.kk-rm .kk-pop, .kk-rm .kk-folding .kk-pop{animation:none}

/* keycaps and pad buttons */
.kk-key{display:inline-flex; align-items:center; justify-content:center; min-width:1.9em; height:1.75em; padding:0 .45em;
  font:800 .82em/1 var(--fb); color:var(--ink); background:var(--paper-hi); border:.12em solid var(--ink);
  border-radius:.3em; box-shadow:0 .2em 0 var(--ink); transform:translateY(-.1em); white-space:nowrap}
.kk-padb{display:inline-flex; align-items:center; justify-content:center; width:1.85em; height:1.85em; border-radius:50%;
  font:800 .82em/1 var(--fb); color:var(--paper-hi); background:var(--ink); box-shadow:0 .16em 0 rgba(45,42,50,.5)}
.kk-padb.kk-wide{width:auto; padding:0 .55em; border-radius:.9em}
.kk-prompts{position:absolute; right:calc(2.2em + var(--sar)); bottom:calc(1.6em + var(--sab)); display:flex; gap:1.3em;
  align-items:center; font-weight:700; color:var(--ink); pointer-events:none}
.kk-prompts>span{display:flex; gap:.45em; align-items:center; background:rgba(250,244,228,.86); padding:.35em .7em .35em .45em;
  border-radius:.2em; box-shadow:.14em .16em 0 rgba(45,42,50,.5)}
.kk-touch-ui .kk-prompts{display:none}

/* ---------------------------------------------------------------- title: the 3D book is the cover */
.kk-coverwrap{position:absolute; inset:0; pointer-events:auto; cursor:pointer}
.kk-sr{position:absolute; width:1px; height:1px; margin:-1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap}
.kk-cover-cta{position:absolute; left:50%; bottom:calc(6.5% + var(--sab)); translate:-50% 0; rotate:-1.4deg;
  transform-origin:50% 100%; animation:kk-popup .62s cubic-bezier(.25,.8,.3,1) .5s both}
.kk-cover-cta .kk-paper{padding:.65em 1.6em .75em; font:800 1.3em var(--fb); letter-spacing:.02em; display:flex; gap:.8em; align-items:center; white-space:nowrap}
.kk-cover-cta .kk-tape{position:absolute; left:50%; top:-.75em; width:4.8em; height:1.5em; margin-left:-2.4em; z-index:2;
  background:rgba(242,193,78,.72); transform:rotate(-4deg); box-shadow:.08em .1em 0 rgba(45,42,50,.18)}
.kk-cover-cta.is-away{animation:kk-fold .24s ease-in both}
.kk-cover-cta.is-back{animation:kk-popup .62s cubic-bezier(.25,.8,.3,1) 1.35s both}
.kk-rm .kk-cover-cta, .kk-rm .kk-cover-cta.is-away, .kk-rm .kk-cover-cta.is-back{animation:none}

/* ---------------------------------------------------------------- menu chrome */
.kk-screen{position:absolute; inset:0; pointer-events:none}
.kk-screen::before{content:''; position:absolute; inset:0; pointer-events:none;
  background:linear-gradient(180deg, rgba(45,42,50,.16), transparent 22%, transparent 58%, rgba(45,42,50,.28))}
.kk-head{position:absolute; left:calc(3em + var(--sal)); top:calc(2.2em + var(--sat)); rotate:-1.5deg; pointer-events:none}
.kk-head .kk-paper{padding:.6em 1.5em .85em 1.3em}
.kk-head .kk-h{font-size:2.9em}
.kk-back{position:absolute; left:calc(3em + var(--sal)); top:calc(2.2em + var(--sat)); pointer-events:auto}
.kk-hasback .kk-head{left:calc(7.6em + var(--sal))}
.kk-back .kk-paper{width:3.6em; height:3.6em; display:flex; align-items:center; justify-content:center; background:var(--ink); color:var(--paper)}
.kk-back svg{width:1.7em; height:1.7em}
.kk-steps{position:absolute; right:0; top:calc(7em + var(--sat)); display:flex; flex-direction:column; gap:.45em; pointer-events:none}
.kk-step{padding:.55em 1.4em .55em 1em; margin-right:-.4em; border-radius:.45em 0 0 .45em; font-weight:800; font-size:.9em;
  background:var(--paper-lo); color:var(--ink2); box-shadow:.16em .2em 0 rgba(45,42,50,.55); transform:translateX(.6em)}
.kk-step b{margin-right:.55em; font-size:1.2em}
.kk-step.is-done{background:var(--paper); color:var(--ink)}
.kk-step.is-now{background:var(--ink); color:var(--paper-hi); transform:translateX(-.4em)}
.kk-step.is-now b{color:var(--mustard)}

/* mode cards */
.kk-row{position:absolute; left:0; right:0; bottom:calc(5.2em + var(--sab)); display:flex; justify-content:center; gap:2.2em; align-items:flex-end; pointer-events:none}
.kk-card{pointer-events:auto; width:17.5em; position:relative}
.kk-card .kk-paper{padding:1em 1.3em 1.2em; min-height:18.5em; display:flex; flex-direction:column}
.kk-art{position:relative; height:8.6em; display:flex; align-items:center; justify-content:center; margin:-.2em -.4em .6em}
.kk-art .kk-dots{position:absolute; inset:0; opacity:.55}
.kk-art .kk-svg{position:relative; width:7.4em; height:7.4em}
.kk-card .kk-h{font-size:1.8em; white-space:nowrap}
.kk-card p{margin:.45em 0 0; font-weight:500; font-size:1em; color:var(--ink2); line-height:1.25}
.kk-meta{margin-top:auto; padding-top:.8em; display:flex; gap:.5em; flex-wrap:wrap}
.kk-tag{font-weight:800; font-size:.74em; letter-spacing:.1em; padding:.3em .6em; border:.12em solid var(--ink); border-radius:.2em}
.kk-mini{position:absolute; top:calc(2.4em + var(--sat)); right:calc(3em + var(--sar)); display:flex; gap:1.2em; pointer-events:none}
.kk-minibtn{pointer-events:auto}
.kk-minibtn .kk-paper{padding:.55em 1.1em .6em; font-weight:800; display:flex; gap:.55em; align-items:center}
.kk-minibtn svg{width:1.3em; height:1.3em}

/* class swatches */
.kk-swatch{pointer-events:auto; width:15em; position:relative}
.kk-swatch .kk-face{position:relative; height:16em; padding:1.1em 1.3em; display:flex; flex-direction:column; border-radius:.12em}
.kk-swatch .kk-w{font-size:4.2em; line-height:1; display:flex; align-items:baseline}
.kk-swatch .kk-w small{font:800 .3em var(--fb); margin-left:.18em; color:var(--ink2)}
.kk-swatch .kk-name{font-weight:800; font-size:1.25em; margin-top:.5em}
.kk-swatch p{margin:.3em 0 0; font-weight:500; color:var(--ink2)}
.kk-gauge{margin-top:auto; display:flex; align-items:center; gap:.5em; font-weight:800; font-size:.8em; letter-spacing:.12em}
.kk-gauge i{width:1.5em; height:.7em; border:.14em solid var(--ink); transform:skewX(-18deg)}
.kk-gauge i.on{background:var(--ink)}
.kk-swatch .kk-face{transition:transform .16s cubic-bezier(.3,1.6,.5,1)}
.kk-swatch.is-focus .kk-face{transform:translateY(-.55em) rotate(0deg)!important}
.kk-swatch .kk-ribbon{right:1.6em}
.kk-curl{position:absolute; right:0; bottom:0; width:3.2em; height:3.2em;
  background:linear-gradient(135deg, transparent 50%, #e9dfc8 50%, #fffaf0 70%, #d9ceb4); box-shadow:-.2em -.2em .3em rgba(0,0,0,.12)}

/* character select */
.kk-charinfo{position:absolute; left:calc(3em + var(--sal)); top:calc(9.2em + var(--sat)); width:22em; rotate:-.8deg; pointer-events:none}
.kk-charinfo .kk-paper{padding:1.2em 1.5em 1.4em}
.kk-charinfo .kk-h{font-size:2.6em; margin:.1em 0 .1em}
.kk-animal{font-weight:600; color:var(--ink2); font-size:1.05em}
.kk-stats{margin-top:1em; display:grid; grid-template-columns:auto 1fr; gap:.55em 1em; align-items:center}
.kk-stats span{font-weight:700; font-size:.95em}
.kk-ticks{display:flex; gap:.3em}
.kk-ticks i{width:1.25em; height:.95em; border:.13em solid var(--ink); transform:skewX(-14deg); transition:background .15s}
.kk-ticks i.on{background:var(--ink)}
.kk-roster{position:absolute; left:0; right:0; bottom:calc(5em + var(--sab)); display:flex; justify-content:center; gap:1em; pointer-events:none}
.kk-chip{pointer-events:auto; width:7.2em; position:relative}
.kk-chip .kk-paper{padding:.5em .5em .45em; display:flex; flex-direction:column; align-items:center}
.kk-chip .kk-svg{width:5.4em; height:5.4em}
.kk-chip b{font-weight:800; font-size:.86em; margin-top:.15em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%}
.kk-chip .kk-ribbon{right:.6em; width:1em; height:2.2em}
.kk-swatch .kk-face.is-lined{padding-left:2.5em}

/* track select: chapter tabs on the fore-edge */
.kk-chapters{position:absolute; right:0; top:calc(8em + var(--sat)); display:flex; flex-direction:column; gap:.8em; pointer-events:none}
.kk-chtab{pointer-events:auto; position:relative; width:17em; translate:2.8em 0; transition:translate .18s cubic-bezier(.3,1.5,.5,1)}
.kk-chtab.is-focus{translate:.4em 0}
.kk-chtab.is-focus>.kk-sheet{transform:none!important}
.kk-chtab.is-focus .kk-paper{background:var(--paper-hi)}
.kk-chtab .kk-paper{padding:.8em 1.2em .85em 1.2em; display:flex; align-items:center; gap:1em; border-radius:.5em 0 0 .5em; clip-path:none}
.kk-chtab .kk-num{font-size:2.2em; line-height:1; width:1.2em; text-align:center}
.kk-chtab b{font-weight:800; font-size:1.15em; display:block; max-width:7.4em}
.kk-chtab small{font-weight:500; color:var(--ink2)}
.kk-chapter{position:absolute; left:calc(3em + var(--sal)); bottom:calc(5.5em + var(--sab)); width:38em; max-width:calc(100% - 26em); rotate:1deg; pointer-events:none}
.kk-chapter .kk-paper{padding:1.3em 1.6em 1.5em; display:grid; grid-template-columns:minmax(0,1fr) 9em; gap:1.2em; align-items:center}
.kk-chapter .kk-h{font-size:2.3em; margin:.15em 0 .15em}
.kk-chapter p{margin:0; font-weight:500; color:var(--ink2)}
.kk-chapter .kk-svg{width:9em; height:9em; color:var(--ink)}
.kk-best{margin-top:.8em; font-weight:700; display:flex; gap:.8em}
.kk-best span{color:var(--ink2); font-weight:600}

/* settings & controls */
.kk-form{position:absolute; left:50%; top:50%; width:40em; max-width:calc(100% - 4em); translate:-50% -46%; rotate:-.6deg; pointer-events:none; z-index:11}
.kk-form>.kk-sheet>.kk-paper{padding:1.4em 2em 1.6em}
.kk-form .kk-h{font-size:2.4em}
.kk-rows{margin-top:.9em; display:flex; flex-direction:column}
.kk-srow{pointer-events:auto; display:grid; grid-template-columns:12em 1fr; align-items:center; gap:1em; padding:.5em .6em;
  border-bottom:.08em solid rgba(45,42,50,.18); position:relative}
.kk-srow>span{font-weight:700; font-size:1.05em}
.kk-srow.is-focus{background:rgba(242,193,78,.28)}
.kk-srow.is-focus::before{content:''; position:absolute; left:-1.1em; top:50%; width:.7em; height:.9em; margin-top:-.45em;
  background:var(--red); clip-path:polygon(0 0,100% 50%,0 100%)}
.kk-opts{display:flex; gap:.7em; flex-wrap:wrap}
.kk-opt{position:relative; padding:.3em .7em .35em; font-weight:700; color:var(--ink2); pointer-events:auto}
.kk-opt.is-on{color:var(--ink)}
.kk-opt .kk-circle{position:absolute; inset:-.32em -.5em; pointer-events:none; opacity:0}
.kk-opt.is-on .kk-circle{opacity:1}
.kk-circle svg{width:100%; height:100%}
.kk-range{display:flex; align-items:center; gap:.6em}
.kk-range .kk-bars{display:flex; gap:.22em}
.kk-range .kk-bars i{width:1.05em; height:1.2em; border:.13em solid var(--ink); transform:skewX(-14deg); pointer-events:auto; cursor:pointer}
.kk-range .kk-bars i.on{background:var(--ink)}
.kk-arrow{width:1.7em; height:1.7em; display:flex; align-items:center; justify-content:center; font-weight:800; opacity:.35; pointer-events:auto}
.kk-srow.is-focus .kk-arrow{opacity:1}
.kk-devtabs{display:flex; gap:.5em; margin-top:.9em}
.kk-devtab{pointer-events:auto; padding:.45em 1em .5em; font-weight:800; border-radius:.35em .35em 0 0; background:var(--paper-lo); color:var(--ink2); position:relative}
.kk-devtab.is-on{background:var(--ink); color:var(--paper-hi)}
.kk-devtab.is-focus{box-shadow:0 0 0 .15em var(--red)}
.kk-crow{display:grid; grid-template-columns:12em 1fr; gap:1em; padding:.5em .4em; border-bottom:.08em solid rgba(45,42,50,.18); align-items:center}
.kk-crow>span{font-weight:700}
.kk-crow>div{display:flex; gap:.4em; align-items:center; flex-wrap:wrap; color:var(--ink2); font-weight:600}

/* ---------------------------------------------------------------- intro chapter card */
.kk-intro{position:absolute; left:calc(3em + var(--sal)); bottom:calc(3.5em + var(--sab)); min-width:26em; max-width:calc(100% - 16em); rotate:-1.2deg}
.kk-intro .kk-paper{padding:1.3em 1.8em 1.5em}
.kk-intro .kk-h{font-size:3.1em; margin:.15em 0 .1em}
.kk-intro p{margin:0; font-weight:500; color:var(--ink2); font-size:1.1em}
.kk-intro-rule{display:block; width:12em; height:.8em; margin:.3em 0 .5em}
.kk-skip{position:absolute; right:calc(2.2em + var(--sar)); bottom:calc(1.6em + var(--sab)); pointer-events:auto}
.kk-skip .kk-paper{padding:.5em 1em; font-weight:800; display:flex; gap:.5em; align-items:center}

/* ---------------------------------------------------------------- HUD */
.kk-hud{position:absolute; inset:0; pointer-events:none}
.kk-hud-tl{position:absolute; left:calc(1.6em + var(--sal)); top:calc(1.4em + var(--sat)); display:flex; gap:1.2em; align-items:flex-start}
.kk-hud-tr{position:absolute; right:calc(1.8em + var(--sar)); top:calc(1.4em + var(--sat)); display:flex; flex-direction:column; align-items:flex-end; gap:.5em}
.kk-hud-bl{position:absolute; left:calc(1.6em + var(--sal)); bottom:calc(1.4em + var(--sab))}
.kk-hud-br{position:absolute; right:calc(2em + var(--sar)); bottom:calc(.8em + var(--sab))}

.kk-slot{position:relative; width:7.4em; height:7.4em; transform:rotate(-2deg)}
.kk-slot .kk-paper{position:absolute; inset:0}
.kk-window{position:absolute; inset:1.05em; overflow:hidden; background:rgba(45,42,50,.2);
  box-shadow:inset .32em .32em 0 rgba(45,42,50,.55), inset -.08em -.08em 0 rgba(255,255,255,.5)}
.kk-reel{position:absolute; left:0; right:0; top:0; will-change:transform}
.kk-reel .kk-svg{display:block; width:100%; aspect-ratio:1; padding:.5em}
.kk-held-icon{position:absolute; inset:0; padding:.5em; display:none}
.kk-slot.is-held .kk-window{background:rgba(242,193,78,.35)}
.kk-slot.is-held::after{content:''; position:absolute; inset:.6em; border:.16em dashed var(--ink); border-radius:.2em; animation:kk-march 1s linear infinite}
@keyframes kk-march{to{transform:rotate(-2deg) scale(1.02)}}
.kk-slot.is-thud{animation:kk-thud .34s cubic-bezier(.2,1.8,.4,1)}
@keyframes kk-thud{0%{transform:rotate(-2deg) scale(1.22)}60%{transform:rotate(-4deg) scale(.95)}100%{transform:rotate(-2deg) scale(1)}}
.kk-rm .kk-slot.is-thud{animation:none}
.kk-count{position:absolute; right:-.7em; bottom:-.5em; min-width:2.2em; height:2.2em; padding:0 .4em; border-radius:1.1em;
  background:var(--ink); color:var(--paper-hi); font:800 1.05em/2.2em var(--fb); text-align:center; display:none}
.kk-slot-name{position:absolute; left:50%; top:100%; margin-top:.5em; translate:-50% 0; rotate:1.5deg; white-space:nowrap; font-weight:800; font-size:.8em;
  color:var(--ink); background:var(--paper-hi); padding:.15em .55em .2em; box-shadow:.12em .14em 0 rgba(45,42,50,.75); opacity:0; transition:opacity .2s}
.kk-slot.has-item .kk-slot-name{opacity:1}

.kk-panel{position:relative; transform:rotate(1.2deg)}
.kk-panel .kk-paper{padding:.5em 1em .55em; display:flex; align-items:center; gap:.7em}
.kk-lap{font-size:2.3em; line-height:1; display:flex; align-items:center}
.kk-lap small{font:800 .36em var(--fb); letter-spacing:.14em; margin-right:.4em; color:var(--ink2)}
#kk-root .kk-clockc{width:7.4em; height:2.3em}
.kk-split{font:800 1.1em var(--fb); padding:.25em .7em; border-radius:.2em; color:var(--paper-hi); opacity:0; transform:translateY(-.4em); transition:opacity .2s, transform .2s}
.kk-split.is-on{opacity:1; transform:none}
.kk-split.is-ahead{background:var(--blue)}
.kk-split.is-behind{background:var(--red)}

/* place: an ink stamp pressed onto a torn paper card, the field count printed small beside it */
.kk-place{position:relative; font-size:6.2em; line-height:1; transform:rotate(-3.5deg); transform-origin:60% 60%}
.kk-place .kk-sheet{filter:drop-shadow(.045em .055em 0 rgba(45,42,50,.85))}
.kk-place .kk-paper{padding:.1em .42em .06em .14em}
.kk-place .kk-num{display:block}
.kk-place .kk-of{position:absolute; right:.1em; bottom:.1em; font:800 .17em var(--fb); letter-spacing:.04em; color:var(--ink2)}
.kk-place.is-stamp{animation:kk-stamp .3s cubic-bezier(.2,1.6,.45,1)}
@keyframes kk-stamp{0%{transform:rotate(-9deg) scale(1.25)}100%{transform:rotate(-3.5deg) scale(1)}}
.kk-rm .kk-place.is-stamp{animation:none}

.kk-map{position:relative; width:12.5em; height:12.5em; transform:rotate(1.5deg); filter:drop-shadow(.14em .18em 0 rgba(45,42,50,.78))}
.kk-map .kk-paper{position:absolute; inset:0}
.kk-map svg{position:absolute; inset:.6em; width:calc(100% - 1.2em); height:calc(100% - 1.2em); overflow:visible}
/* lowest quality: the svg gets its own layer, so moving dots repaint it alone, not the rotated, filtered sheet */
.kk-q-min .kk-map svg{will-change:transform}

.kk-center{position:absolute; left:50%; top:22%; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:.8em}
.kk-banner{position:relative; padding:.3em 1.9em .38em; font-size:3.4em; white-space:nowrap;
  background:var(--red); clip-path:polygon(0 0,100% 0,95% 50%,100% 100%,0 100%,5% 50%)}
.kk-banner-wrap{filter:drop-shadow(.14em .18em 0 rgba(45,42,50,.85))}
.kk-slam{animation:kk-slam .95s cubic-bezier(.2,.9,.3,1) both}
@keyframes kk-slam{0%{transform:scale(3.2) rotate(-12deg); opacity:0}18%{transform:scale(.94) rotate(-3deg); opacity:1}
  26%{transform:scale(1.04) rotate(-3deg)}34%,100%{transform:scale(1) rotate(-3deg)}}
.kk-away{animation:kk-away .35s ease-in forwards}
@keyframes kk-away{to{transform:translateY(-3em) rotate(-3deg); opacity:0}}
.kk-rm .kk-slam, .kk-rm .kk-away{animation:none}

.kk-wrong{display:flex; flex-direction:column; align-items:center; transform-origin:50% 100%; animation:kk-wobble 1.6s ease-in-out infinite}
.kk-wrong .kk-sign{width:8.5em; height:8.5em}
.kk-wrong b{margin-top:.4em; font-size:1.9em; background:var(--paper-hi); padding:.18em .6em .22em; transform:rotate(-2deg)}
.kk-wrong-wrap{filter:drop-shadow(.2em .25em 0 rgba(45,42,50,.85))}
@keyframes kk-wobble{50%{transform:rotate(3deg)}}
.kk-rm .kk-wrong{animation:none}

.kk-count-num{font-size:13em; line-height:1; position:relative;
  transform-origin:50% 88%; animation:kk-cutout .5s cubic-bezier(.2,.9,.3,1.25) both}
@keyframes kk-cutout{0%{transform:perspective(40em) rotateX(-95deg)}60%{transform:perspective(40em) rotateX(12deg)}100%{transform:perspective(40em) rotateX(0)}}
.kk-count-num.is-go{font-size:7.5em}
.kk-rm .kk-count-num{animation:none}
.kk-grade{font-size:2.2em; padding:.28em .75em .32em; background:var(--ink); transform:rotate(-4deg);
  box-shadow:.12em .14em 0 rgba(45,42,50,.45); animation:kk-slam .9s cubic-bezier(.2,.9,.3,1) both}
.kk-grade.is-meh{background:var(--paper-hi); box-shadow:.12em .14em 0 var(--ink)}
.kk-wait{font-weight:800; font-size:1.1em; padding:.4em .9em; background:rgba(250,244,228,.9); box-shadow:.14em .16em 0 rgba(45,42,50,.6)}

.kk-flip{position:absolute; right:0; top:0; width:30em; height:30em; pointer-events:none; perspective:1400px; overflow:hidden}
.kk-flip i{position:absolute; right:0; top:0; width:100%; height:100%; transform-origin:100% 0;
  background:linear-gradient(225deg, var(--paper-hi) 0 38%, #d7c9a6 49%, transparent 50%); clip-path:polygon(0 0,100% 0,100% 100%);
  filter:drop-shadow(-.4em .5em 0 rgba(45,42,50,.35)); animation:kk-peel 1.1s cubic-bezier(.4,0,.2,1) both}
.kk-flip b{position:absolute; right:4.4em; top:4.4em; font-size:2.4em; white-space:nowrap;
  translate:50% -50%; rotate:45deg; animation:kk-peelt 1.1s both}
@keyframes kk-peel{0%{transform:scale(0)}28%,68%{transform:scale(1)}100%{transform:scale(0)}}
@keyframes kk-peelt{0%,15%{opacity:0}30%,62%{opacity:1}78%,100%{opacity:0}}
.kk-rm .kk-flip i, .kk-rm .kk-flip b{animation-timing-function:steps(1)}

.kk-threat{position:absolute; width:6em; height:6em; margin:-3em 0 0 -3em; pointer-events:none; display:none}
.kk-threat .kk-disc{position:absolute; inset:0; border-radius:50%; background:var(--paper-hi); box-shadow:.16em .2em 0 var(--ink), inset 0 0 0 .22em var(--ink)}
.kk-threat .kk-svg{position:absolute; inset:.9em}
.kk-threat svg.kk-eta{position:absolute; inset:-.35em; width:calc(100% + .7em); height:calc(100% + .7em); transform:rotate(-90deg)}
.kk-threat .kk-bang{position:absolute; right:-.6em; top:-.7em; width:2.4em; height:2.4em; border-radius:50%; background:var(--red); color:var(--paper-hi);
  font:800 1.3em/1 var(--fb); display:flex; align-items:center; justify-content:center; box-shadow:.1em .12em 0 var(--ink)}
.kk-threat.is-near .kk-disc{background:#ffd9d2}
.kk-threat.is-near{animation:kk-pulse .25s ease-in-out infinite alternate}
@keyframes kk-pulse{to{transform:scale(1.12)}}
.kk-rm .kk-threat.is-near{animation:none}

.kk-inkl{position:absolute; inset:0; pointer-events:none}
.kk-inkl svg{position:absolute; inset:0; width:100%; height:100%}
.kk-drip{animation:kk-drip 3.2s cubic-bezier(.3,0,.6,1) both}
@keyframes kk-drip{from{transform:scaleY(.15)}to{transform:scaleY(1)}}
.kk-rm .kk-drip{animation:none}

.kk-finish{display:flex; flex-direction:column; align-items:center; gap:.3em}
.kk-checker{padding:.32em .9em; font-size:4.2em; position:relative;
  background:conic-gradient(var(--ink) 25%, var(--paper-hi) 0 50%, var(--ink) 0 75%, var(--paper-hi) 0) 0 0/.5em .5em}
.kk-checker .kk-lt{background:var(--paper-hi); padding:.12em .35em .16em; box-shadow:.06em .07em 0 var(--ink)}
.kk-checker-wrap{filter:drop-shadow(.12em .15em 0 rgba(45,42,50,.8)); transform:rotate(-3deg)}

/* ---------------------------------------------------------------- panels: pause, results, standings, podium */
.kk-dim{position:absolute; inset:0; pointer-events:auto; z-index:10;
  background:radial-gradient(rgba(45,42,50,.5) 30%, transparent 33%) 0 0/7px 7px, rgba(45,42,50,.3)}
.kk-pause{position:absolute; left:50%; top:50%; width:25em; translate:-50% -50%; rotate:-1.2deg; z-index:11}
.kk-pause>.kk-sheet>.kk-paper{padding:1.5em 2em 1.7em}
.kk-pause .kk-h{font-size:2.5em}
.kk-toc{margin-top:.8em; display:flex; flex-direction:column}
.kk-tocrow{pointer-events:auto; display:flex; align-items:baseline; gap:.5em; padding:.5em .4em .5em 1.2em; font-weight:700; font-size:1.25em; position:relative}
.kk-tocrow .kk-lead{flex:1; border-bottom:.12em dotted var(--ink3); transform:translateY(-.25em)}
.kk-tocrow .kk-pg{font-size:.95em}
.kk-tocrow.is-focus{color:var(--ink)}
.kk-tocrow.is-focus::before{content:''; position:absolute; left:0; top:.2em; bottom:.2em; width:.55em; background:var(--red);
  clip-path:polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)}
.kk-tocrow.is-focus .kk-lab{text-decoration:underline; text-decoration-thickness:.12em; text-underline-offset:.2em; text-decoration-color:var(--red)}
.kk-note{margin-top:.6em; font-weight:600; font-size:.9em; color:var(--red); min-height:1.2em}

.kk-board{position:absolute; left:50%; top:50%; width:52em; max-width:calc(100% - 3em); translate:-50% -50%; rotate:-.5deg}
.kk-board>.kk-sheet>.kk-paper{padding:1.4em 2.2em 1.6em}
.kk-board .kk-h{font-size:2.6em}
.kk-board-top{display:flex; justify-content:space-between; align-items:flex-end; gap:1em}
.kk-table{margin-top:.8em; display:flex; flex-direction:column}
.kk-tr{display:grid; grid-template-columns:3.2em 2.6em 1fr 6.5em 6.5em 4.6em; align-items:center; gap:.8em; padding:.28em .4em;
  border-bottom:.08em solid rgba(45,42,50,.2); position:relative}
.kk-tr.kk-th{font-weight:800; font-size:.78em; letter-spacing:.12em; color:var(--ink2); border-bottom:.14em solid var(--ink); white-space:nowrap}
.kk-tr .kk-pl{font-size:1.75em; line-height:1}
.kk-tr .kk-svg{width:2.4em; height:2.4em}
.kk-tr .kk-nm{font-weight:800; font-size:1.12em}
.kk-tr .kk-t{font-weight:700; text-align:right}
.kk-tr .kk-t.is-est{color:var(--ink2)}
.kk-tr .kk-pts{text-align:right; font-size:1.35em; display:flex; justify-content:flex-end; align-items:center}
.kk-tr .kk-plus{color:var(--red); font-weight:800; font-size:.8em; margin-left:.3em}
.kk-tr.is-me::before{content:''; position:absolute; inset:.12em -.6em .08em -.6em; z-index:-1; background:rgba(242,193,78,.55);
  clip-path:polygon(0 12%,3% 0,99% 6%,100% 88%,97% 100%,1% 92%); transform:skewX(-8deg)}
.kk-rows-in .kk-tr:not(.kk-th){animation:kk-rowin .32s cubic-bezier(.2,1.4,.4,1) both}
@keyframes kk-rowin{from{transform:translateX(-1.2em); opacity:0}}
.kk-rm .kk-rows-in .kk-tr{animation:none}
.kk-bar{height:1.1em; background:var(--ink); transform:skewX(-14deg); min-width:.2em; box-shadow:inset 0 0 0 .12em var(--ink)}
.kk-move{font-weight:800; font-size:.85em; text-align:center}
.kk-move.up{color:var(--green)} .kk-move.down{color:var(--red)}
.kk-std .kk-tr{grid-template-columns:3.2em 2.6em 11em 1fr 3.6em 2em}
.kk-rekor{position:absolute; right:1.6em; top:.5em; rotate:-6deg; padding:.2em .5em .25em; font-size:1.9em;
  border:.08em solid var(--red); border-radius:.14em; opacity:.92; animation:kk-stamp .35s cubic-bezier(.2,1.6,.45,1) .6s both}
.kk-tr .kk-tag{justify-self:end; border-color:var(--blue); color:var(--blue)}
.kk-tr.is-total{border-bottom:0; border-top:.14em solid var(--ink)}
.kk-actions{margin-top:1.2em; display:flex; gap:1em; justify-content:flex-end; flex-wrap:wrap}
.kk-btn{pointer-events:auto; position:relative}
.kk-btn .kk-paper{padding:.6em 1.3em .65em; font-weight:800; font-size:1.1em; display:flex; gap:.6em; align-items:center}
.kk-btn .kk-paper{background:var(--paper-lo)}
.kk-btn.is-primary .kk-paper{background:var(--ink); color:var(--paper-hi)}
.kk-btn .kk-sheet{filter:drop-shadow(.18em .22em 0 rgba(45,42,50,.8))}
.kk-btn.is-focus .kk-sheet{transform:translateY(-.25em)!important; filter:drop-shadow(.24em .4em 0 rgba(45,42,50,.9))}
.kk-btn.is-focus .kk-paper{box-shadow:inset 0 -.22em 0 var(--red)}

.kk-podium{position:absolute; left:0; right:0; bottom:calc(2.2em + var(--sab)); display:flex; justify-content:center; align-items:flex-end; gap:1.4em; pointer-events:none}
/* podium captions: low paper tags, so the podium itself (cinematics) stays in view */
.kk-cap{position:relative}
.kk-cap .kk-paper{padding:.45em 1.1em .5em .8em; display:flex; align-items:center; gap:.6em}
.kk-cap .kk-pl{font-size:2.4em; line-height:1}
.kk-cap b{display:block; font-weight:800; font-size:1.15em; white-space:nowrap}
.kk-cap span{color:var(--ink2); font-weight:600; white-space:nowrap}
.kk-cap.c1{order:2; translate:0 -.8em; rotate:-1deg} .kk-cap.c2{order:1; rotate:1.5deg} .kk-cap.c3{order:3; rotate:-1.8deg}
.kk-podium-head{position:absolute; left:50%; top:calc(2.2em + var(--sat)); translate:-50% 0; rotate:-1.5deg}
.kk-podium-head .kk-paper{padding:.6em 1.8em .8em; text-align:center}
.kk-podium-head .kk-h{font-size:3.2em}
.kk-podium-go{position:absolute; right:calc(2.2em + var(--sar)); bottom:calc(2.2em + var(--sab))}

/* ---------------------------------------------------------------- touch */
.kk-touch{position:absolute; inset:0; pointer-events:none}
.kk-tzone{position:absolute; pointer-events:auto; touch-action:none; z-index:1}
.kk-steer{left:var(--sal); width:calc(50% - var(--sal)); top:calc(64px + var(--sat)); bottom:var(--sab)}
.kk-drift-zone{left:50%; right:var(--sar); top:calc(64px + var(--sat)); bottom:var(--sab)}
.kk-steer-mark{position:absolute; left:calc(25px + var(--sal)); bottom:calc(15px + var(--sab)); width:48px; height:20px; border-radius:10px;
  border:1.5px dashed rgba(45,42,50,.72); background:rgba(250,244,228,.58); display:flex; align-items:center; justify-content:space-between;
  padding:0 7px; font:900 9px/1 var(--fb); color:rgba(45,42,50,.82); pointer-events:none}
.kk-steer-mark i{width:5px; height:5px; border-radius:50%; background:rgba(45,42,50,.75)}
.kk-drift-stamp{position:absolute; right:calc(17px + var(--sar)); bottom:calc(11px + var(--sab)); width:42px; height:42px; border-radius:50%;
  border:1.6px dashed rgba(45,42,50,.72); background:rgba(250,244,228,.52); display:flex; align-items:center; justify-content:center; padding:8px; pointer-events:none}
.kk-drift-stamp .kk-svg{width:100%; height:100%; opacity:.82}
.kk-tbtn{position:absolute; display:flex; align-items:center; justify-content:center; pointer-events:auto; touch-action:none; z-index:3;
  background:rgba(250,244,228,.82); border:1.6px solid var(--ink); box-shadow:1.5px 2px 0 rgba(45,42,50,.78); color:var(--ink)}
.kk-tbtn.is-down, .kk-tchip.is-down{transform:translate(1px, 1.5px); box-shadow:.5px .5px 0 rgba(45,42,50,.82); background:var(--mustard)}
.kk-tbrake{right:calc(87px + var(--sar)); bottom:calc(9px + var(--sab)); min-width:48px; height:24px; padding:0 8px; border-radius:12px;
  font:800 9px/1 var(--fb); letter-spacing:.06em}
.kk-touch-tilt .kk-tbrake{right:auto; left:calc(17px + var(--sal))}
.kk-top-util{position:absolute; left:50%; top:calc(7px + var(--sat)); transform:translateX(-50%); display:flex; gap:6px; align-items:center; pointer-events:none; z-index:3}
.kk-tchip{height:27px; min-width:30px; padding:0 7px; border-radius:5px; background:rgba(250,244,228,.82); border:1.6px solid var(--ink);
  box-shadow:1.5px 2px 0 rgba(45,42,50,.82); display:inline-flex; align-items:center; justify-content:center; color:var(--ink);
  pointer-events:auto; touch-action:none}
.kk-tpause .kk-svg{width:14px; height:14px}
.kk-teye .kk-svg{width:18px; height:14px}
.kk-protractor{position:absolute; width:134px; height:76px; transform:translate(-50%, -35%); pointer-events:none; z-index:4}
.kk-protractor svg{width:100%; height:100%; overflow:visible}
.kk-drift-ring{position:absolute; width:78px; height:78px; transform:translate(-50%, -50%); pointer-events:none; z-index:4}
.kk-drift-ring svg{width:100%; height:100%; overflow:visible}
.kk-drift-tag{position:absolute; left:50%; top:-12px; transform:translateX(-50%) rotate(-2deg); background:#3b96f5; color:#fff;
  border:1.5px solid var(--ink); box-shadow:1.5px 2px 0 rgba(45,42,50,.85); padding:2px 7px; font:800 9px/1 var(--fb); letter-spacing:.08em; white-space:nowrap}
.kk-swipe-cue{display:none}
.kk-map-halo{display:none}

/* ---------------------------------------------------------------- hints */
.kk-fps{position:absolute; left:50%; bottom:calc(.35em + var(--sab)); translate:-50% 0; padding:.1em .55em; font:700 .8em var(--fb); color:var(--ink2);
  background:rgba(250,244,228,.72); font-variant-numeric:tabular-nums; pointer-events:none; z-index:5}
/* audio still locked (a gamepad press is no user gesture): one quiet slip of paper, gone once sound runs */
.kk-sound{position:absolute; left:50%; top:calc(.7em + var(--sat)); translate:-50% 0; rotate:.8deg; display:flex; align-items:center; gap:.45em;
  padding:.3em .8em .35em .6em; font:700 .9em var(--fb); color:var(--ink); background:var(--paper-hi); border-radius:.15em;
  box-shadow:.16em .2em 0 rgba(45,42,50,.8); pointer-events:none; z-index:30; white-space:nowrap}
.kk-sound .kk-svg{width:1.35em; height:1.35em}
.kk-hint{position:absolute; left:50%; bottom:calc(4.5% + var(--sab)); translate:-50% 0; rotate:-1.2deg; max-width:34em}
.kk-hint .kk-paper{padding:.7em 1.3em .8em; font-weight:700; font-size:1.2em; display:flex; gap:.6em; align-items:center; flex-wrap:wrap; justify-content:center}
.kk-hint .kk-tape{position:absolute; left:50%; top:-.7em; width:4.4em; height:1.4em; margin-left:-2.2em; background:rgba(242,193,78,.7); transform:rotate(-3deg); z-index:2}
.kk-hint .kk-rot{width:2.2em; height:2.2em}
.kk-hint-in{animation:kk-popup .5s cubic-bezier(.25,.8,.3,1) both; transform-origin:50% 100%}
.kk-rm .kk-hint-in{animation:none}
/* software rendering: one small closable slip, top right on the title and menus */
.kk-hw{position:absolute; right:calc(1em + var(--sar)); top:calc(.8em + var(--sat)); rotate:1deg; max-width:min(24em, calc(100% - 2em)); pointer-events:auto; cursor:pointer}
.kk-hw .kk-paper{padding:.55em .8em .6em 1em; font-weight:700; font-size:.85em; line-height:1.3; display:flex; gap:.6em; align-items:flex-start}
.kk-hw-x{flex:none; font:800 1.3em/1 var(--fb); color:var(--ink); background:none; border:0; padding:0 .1em; cursor:pointer}
.kk-teach{position:absolute; right:calc(2em + var(--sar)); top:50%; translate:0 -50%; rotate:1.4deg; width:25em}
.kk-teach .kk-paper{padding:1em 1.3em 1.2em}
.kk-teach .kk-h{font-size:1.7em; margin-bottom:.4em}
.kk-teach .kk-crow{grid-template-columns:6.8em 1fr; padding:.35em .2em; font-size:.95em}

/* ---------------------------------------------------------------- compact (phones in landscape) */
@media (max-height:520px){
  .kk-head .kk-h{font-size:2.2em}
  .kk-head{top:calc(1em + var(--sat))} .kk-back{top:calc(1em + var(--sat))}
  .kk-hasback .kk-head{left:calc(7em + var(--sal))}
  .kk-row{bottom:calc(1.6em + var(--sab)); gap:1.4em}
  .kk-card{width:15em} .kk-card .kk-paper{min-height:0; padding:.7em 1em .9em} .kk-art{height:5.6em; margin-bottom:.3em} .kk-art .kk-svg{width:5.2em; height:5.2em}
  .kk-card p{font-size:.95em}
  .kk-swatch{width:13em} .kk-swatch .kk-face{height:14.5em}
  .kk-steps{display:none}
  .kk-mini{top:calc(1em + var(--sat)); right:calc(1.6em + var(--sar))}
  .kk-charinfo{top:calc(6.4em + var(--sat)); width:19em} .kk-charinfo .kk-paper{padding:.8em 1.1em 1em} .kk-charinfo .kk-h{font-size:2em}
  .kk-stats{margin-top:.5em; gap:.3em .8em}
  .kk-roster{bottom:calc(1.2em + var(--sab)); gap:.5em} .kk-chip{width:6em} .kk-chip .kk-svg{width:4.2em; height:4.2em}
  .kk-chapters{top:calc(1em + var(--sat)); gap:.5em} .kk-chtab .kk-paper{padding:.5em 1em .55em}
  .kk-chapter{bottom:calc(1.4em + var(--sab)); width:32em} .kk-chapter .kk-paper{padding:.9em 1.2em 1em; grid-template-columns:minmax(0,1fr) 6.5em} .kk-chapter .kk-svg{width:6.5em; height:6.5em}
  .kk-chapter .kk-h{font-size:1.8em}
  .kk-card .kk-h{font-size:1.55em}
  .kk-form{top:calc(50% + 1.2em)} .kk-form>.kk-sheet>.kk-paper{padding:.8em 1.4em 1em} .kk-form .kk-h{font-size:1.8em}
  .kk-form{width:68em; max-width:calc(100% - 2em)}
  .kk-form .kk-rows{display:grid; grid-auto-flow:column; grid-template-rows:repeat(6,auto); column-gap:2.2em}
  .kk-srow{padding:.2em .5em; min-height:3.4em; grid-template-columns:7.8em 1fr} .kk-rows{margin-top:.4em} .kk-crow{padding:.3em .4em; grid-template-columns:7.8em 1fr}
  .kk-opt{padding:.55em .6em} .kk-arrow{width:2.4em; height:2.4em}
  .kk-btn .kk-paper{padding:.8em 1.5em .85em; font-size:1.15em}
  .kk-flip{width:20em; height:20em} .kk-flip b{right:3.6em; top:3.6em; font-size:1.8em}
  .kk-board{width:60em} .kk-board>.kk-sheet>.kk-paper{padding:.8em 1.4em 1em} .kk-board .kk-h{font-size:1.9em}
  .kk-tr{padding:.12em .3em} .kk-tr .kk-pl{font-size:1.4em} .kk-tr .kk-svg{width:1.9em; height:1.9em} .kk-actions{margin-top:.6em}
  .kk-place{font-size:5em}
  .kk-map{width:10em; height:10em}
  .kk-slot{width:6em; height:6em} .kk-window{inset:.85em}
  .kk-count-num{font-size:10em} .kk-count-num.is-go{font-size:6.5em}
  .kk-banner{font-size:2.6em} .kk-center{top:14%}
  .kk-intro{min-width:22em; bottom:calc(1.6em + var(--sab))}
  .kk-pause{width:23em} .kk-pause>.kk-sheet>.kk-paper{padding:1em 1.5em 1.1em} .kk-tocrow{padding:.32em .4em .32em 1.2em; font-size:1.1em}
  .kk-podium-head .kk-h{font-size:2.4em}
  .kk-flip b{display:none}
  .kk-teach{width:19em}
}
/* touch race layout: Variant A compact HUD + Variant B right-arc item seal + taped-paper teaching split */
.kk-touch-race .kk-hud-tl{left:calc(8px + var(--sal)); top:calc(9px + var(--sat)); gap:0}
.kk-touch-race .kk-hud-br{left:calc(8px + var(--sal)); top:calc(9px + var(--sat)); right:auto; bottom:auto}
.kk-touch-race .kk-place{width:48px; height:46px; font-size:2.3em; transform:rotate(-3deg)}
.kk-touch-race .kk-place .kk-sheet{width:100%; height:100%; filter:drop-shadow(2.2px 2.8px 0 rgba(45,42,50,.86))}
.kk-touch-race .kk-place .kk-paper{position:absolute; inset:0; padding:3px 10px 4px 4px; display:flex; align-items:center}
.kk-touch-race .kk-place .kk-num{max-width:100%}
.kk-touch-race .kk-place .kk-lt, .kk-touch-race .kk-place .kk-lt>svg{max-width:100%; height:auto}
.kk-touch-race .kk-place .kk-of{right:4px; bottom:4px; font-size:9.5px}
.kk-touch-race .kk-hud-tr{right:calc(8px + var(--sar)); top:calc(9px + var(--sat)); gap:5px}
.kk-touch-race .kk-panel{transform:rotate(1deg)}
.kk-touch-race .kk-panel .kk-sheet{filter:drop-shadow(1.5px 2px 0 rgba(45,42,50,.82))}
.kk-touch-race .kk-panel .kk-paper{padding:4px 10px 5px; gap:8px}
.kk-touch-race .kk-lap{font-size:15px}
.kk-touch-race .kk-lap small{font-size:8.5px; margin-right:5px}
#kk-root .kk-touch-race .kk-clockc{width:54px; height:16px; border-left:1.5px solid rgba(45,42,50,.22); padding-left:8px}
.kk-touch-race .kk-split{margin-top:68px}
.kk-touch-race .kk-hud-bl{left:auto; bottom:auto; right:calc(8px + var(--sar)); top:calc(41px + var(--sat))}
.kk-touch-race .kk-map{width:64px; height:64px; transform:none; filter:drop-shadow(1.5px 2px 0 rgba(45,42,50,.55))}
.kk-touch-race .kk-map .kk-paper{display:none}
.kk-touch-race .kk-map svg{inset:0; width:100%; height:100%}
.kk-touch-race .kk-map-halo{display:inline}
.kk-touch-race .kk-slot{position:fixed; right:calc(10px + var(--sar)); bottom:calc(170px + var(--sab)); width:52px; height:52px;
  pointer-events:auto; touch-action:none; z-index:3}
.kk-touch-race .kk-slot:not(.has-item):not(.is-spinning){display:none}
.kk-touch-race .kk-slot .kk-window{inset:6px; padding:3px}
.kk-touch-race .kk-slot .kk-slot-name{display:none}
.kk-touch-race .kk-slot .kk-count{right:-6px; top:-6px; bottom:auto; min-width:20px; height:20px; padding:0 4px; border-radius:10px; font-size:10px; line-height:20px}
.kk-touch-race .kk-slot.has-item .kk-swipe-cue{display:block; position:absolute; left:50%; bottom:-11px; transform:translateX(-50%);
  background:var(--ink); color:var(--paper-hi); font:800 7.5px/1 var(--fb); letter-spacing:.05em; padding:2px 5px; border-radius:3px; white-space:nowrap}
.kk-touch-race .kk-flip b{display:none}
.kk-teach-touch{position:absolute; left:var(--sal); right:var(--sar); top:calc(66px + var(--sat)); bottom:var(--sab);
  display:flex; justify-content:space-between; align-items:center; padding:0 16px; gap:18px; pointer-events:none}
.kk-teach-half{position:relative; width:min(16em, 44%); pointer-events:none}
.kk-teach-half .kk-paper{padding:.75em 1.1em .85em; display:flex; flex-direction:column; gap:.25em; background:rgba(243,234,211,.88)}
.kk-teach-half b{font-weight:800; font-size:1.15em; color:var(--ink)}
.kk-teach-half small{font-weight:600; font-size:.9em; color:var(--ink2)}
.kk-teach-half .kk-tape{position:absolute; left:50%; top:-.55em; width:3.6em; height:1.1em; margin-left:-1.8em; background:rgba(242,193,78,.72);
  transform:rotate(-3deg); z-index:2}
.kk-teach-touch.kk-folding .kk-pop{animation:kk-fold .16s ease-in both}
.kk-rm .kk-teach-touch.kk-folding .kk-pop{animation:none}
@media (orientation:portrait){
  .kk-row{flex-direction:column; align-items:center; bottom:calc(2em + var(--sab)); gap:1em}
  .kk-card{width:min(24em, 86vw)} .kk-card .kk-paper{min-height:0} .kk-art{height:4.6em} .kk-art .kk-svg{width:4.4em; height:4.4em}
  .kk-roster{flex-wrap:wrap; padding:0 1em} .kk-charinfo{width:calc(100% - 6em)}
  .kk-steps{display:none}
  .kk-board .kk-tr{grid-template-columns:2.4em 2em 1fr 5.4em 0 3.6em}
  .kk-mini{top:calc(9.4em + var(--sat)); right:auto; left:calc(3em + var(--sal)); gap:.7em; flex-wrap:wrap}
  .kk-teach-touch{align-items:flex-end; padding-bottom:130px}
  .kk-center{top:44%}
  /* podium captions: a column at the lower left, the go button stays at the lower right */
  .kk-podium{left:calc(1em + var(--sal)); right:auto; bottom:calc(6em + var(--sab)); flex-direction:column; align-items:flex-start; gap:.6em}
  .kk-cap.c1{order:1; translate:none} .kk-cap.c2{order:2} .kk-cap.c3{order:3}
  .kk-touch-race .kk-hint, .kk-hint{bottom:auto; top:32%}
  /* the turn-your-phone note sits over the desk above the book, never across the cover's title */
  .kk-hint.kk-hint-top{top:calc(1.4em + var(--sat)); max-width:calc(100% - 2em)}
  /* track select: tabs down the right edge at the top, the chapter card full width along the bottom */
  .kk-chapters{top:calc(9.6em + var(--sat))}
  .kk-chtab{width:15em; translate:1.1em 0} .kk-chtab.is-focus{translate:0 0}
  .kk-chapter{left:calc(1em + var(--sal)); right:calc(1em + var(--sar)); bottom:calc(1.6em + var(--sab)); width:auto; max-width:none; rotate:-.6deg}
  .kk-chapter .kk-paper{padding:1em 1.2em 1.1em; grid-template-columns:minmax(0,1fr) 7em; gap:.8em}
  .kk-chapter .kk-svg{width:7em; height:7em}
  .kk-chapter .kk-h{font-size:2.1em}
  .kk-chapter .kk-kicker{white-space:nowrap}
}

/* ---------------------------------------------------------------- training & steering choice */
/* top centre, under the pause/eye chips: at the bottom it sat on the one-time race hints and both became unreadable */
.kk-toast{position:absolute; left:50%; top:calc(3.6em + var(--sat)); translate:-50% 0; z-index:40; pointer-events:none}
.kk-toast .kk-paper{padding:.48em 1.1em; font:800 .95em var(--fb); color:var(--ink); display:flex; gap:.5em; align-items:center;
  box-shadow:.16em .2em 0 rgba(45,42,50,.85); white-space:nowrap}
.kk-toast-dot{width:.6em; height:.6em; border-radius:50%; background:var(--mustard); border:1.5px solid var(--ink); flex:none}
.kk-ctl-train{background:var(--mustard); border:.12em solid var(--ink); border-radius:.25em; padding:.25em .7em; font-weight:800; color:var(--ink);
  box-shadow:.12em .14em 0 rgba(45,42,50,.7)}
.kk-ctl-train.is-focus{transform:translateY(-.12em); box-shadow:.18em .22em 0 var(--ink)}

.kk-choice-screen .kk-head .kk-h{font-size:2.35em}
.kk-tut-choice-skip{position:absolute; right:calc(2.4em + var(--sar)); top:calc(1.6em + var(--sat)); pointer-events:auto}
.kk-tut-choice-skip .kk-paper{padding:.48em 1em; font-weight:800; font-size:.95em; letter-spacing:.04em}
.kk-choice-row{position:absolute; left:0; right:0; bottom:calc(2em + var(--sab)); display:flex; justify-content:center; gap:2.4em; align-items:stretch; pointer-events:none; padding:0 2em}
.kk-choice-card{pointer-events:auto; position:relative; width:26em; max-width:44vw; text-align:left}
.kk-choice-card .kk-paper{padding:1em 1.35em 1.1em; display:flex; flex-direction:column; height:100%}
.kk-choice-card.is-featured .kk-ribbon{transform:scaleY(1)}
.kk-choice-badge{position:absolute; left:.8em; top:-.8em; z-index:4; background:var(--mustard); color:var(--ink); border:1.6px solid var(--ink);
  box-shadow:.14em .16em 0 rgba(45,42,50,.85); padding:.24em .65em; font:800 .78em/1 var(--fb); letter-spacing:.08em; transform:rotate(-2deg)}
.kk-choice-art{position:relative; height:7.2em; display:flex; align-items:center; justify-content:center; margin:-.1em -.3em .45em}
.kk-choice-art .kk-dots{position:absolute; inset:0; opacity:.5}
.kk-choice-art .kk-svg{position:relative; width:11.8em; height:7em}
.kk-choice-card .kk-h{font-size:1.85em; white-space:nowrap}
.kk-choice-card p{margin:.3em 0 .6em; font-weight:600; font-size:.98em; color:var(--ink2)}
.kk-choice-tags{display:flex; gap:.5em; flex-wrap:wrap; margin-bottom:.75em}
.kk-choice-foot{margin-top:auto; padding-top:.55em; border-top:1.5px dashed rgba(45,42,50,.22); font-size:.82em; font-weight:700; color:var(--ink2);
  display:flex; align-items:center; gap:.45em}
.kk-choice-dot{width:.58em; height:.58em; border-radius:50%; background:var(--green); border:1.4px solid var(--ink); flex:none}
@media (max-height:520px){
  .kk-choice-screen .kk-head{top:calc(1em + var(--sat)); left:calc(2em + var(--sal))}
  .kk-choice-screen .kk-head .kk-h{font-size:2em}
  .kk-tut-choice-skip{top:calc(1em + var(--sat)); right:calc(1.6em + var(--sar))}
  .kk-choice-row{bottom:calc(1.2em + var(--sab)); gap:1.8em}
  .kk-choice-card{width:24em}
  .kk-choice-card .kk-paper{padding:.75em 1.15em .85em}
  .kk-choice-art{height:5.8em; margin-bottom:.25em}
  .kk-choice-art .kk-svg{width:9.8em; height:5.6em}
  .kk-choice-card .kk-h{font-size:1.55em}
  .kk-choice-card p{font-size:.9em; margin:.2em 0 .45em}
  .kk-choice-tags{margin-bottom:.5em}
}

.kk-tut{pointer-events:none; z-index:8}
.kk-tut-prog{position:absolute; left:calc(8px + var(--sal)); top:calc(9px + var(--sat)); pointer-events:none; transform:rotate(-1deg)}
.kk-tut-prog .kk-paper{padding:4px 9px; display:flex; align-items:center; gap:3px; box-shadow:1.5px 2px 0 rgba(45,42,50,.84)}
.kk-tut-pip{display:inline-flex; align-items:center; justify-content:center; width:19px; height:19px; border-radius:4px; border:1.6px solid var(--ink);
  background:var(--paper-hi); font:800 11px/1 var(--fb); color:var(--ink2)}
.kk-tut-pip.is-now{background:var(--mustard); color:var(--ink); box-shadow:1px 1px 0 var(--ink)}
.kk-tut-pip.is-done{background:var(--green); color:var(--paper-hi); border-color:var(--ink)}
.kk-tut-pip .kk-svg{width:13px; height:13px}
.kk-tut-dash{font-style:normal; font:800 10px/1 var(--fb); color:var(--ink3); margin:0 1px}
.kk-tut-sep{width:1.5px; height:14px; background:rgba(45,42,50,.22); margin:0 5px}
.kk-tut-plabel{font:800 11px/1 var(--fb); letter-spacing:.06em; color:var(--ink); white-space:nowrap}

.kk-tut-skip{position:absolute; right:calc(8px + var(--sar)); top:calc(9px + var(--sat)); pointer-events:auto; transform:rotate(1deg)}
.kk-tut-skip .kk-paper{padding:6px 11px; font:800 11px/1 var(--fb); letter-spacing:.06em; color:var(--ink); box-shadow:1.5px 2px 0 rgba(45,42,50,.84)}

.kk-tut-slipwrap{position:absolute; left:50%; top:calc(44px + var(--sat)); translate:-50% 0; display:flex; flex-direction:column; align-items:center; gap:6px; pointer-events:none}
.kk-tut-slip{position:relative; transform:rotate(-.7deg); filter:drop-shadow(2px 2.5px 0 rgba(45,42,50,.82))}
.kk-tut-slip .kk-tape{position:absolute; left:50%; top:-6px; width:38px; height:11px; margin-left:-19px; background:rgba(242,193,78,.78); transform:rotate(-2deg); z-index:2}
.kk-tut-slip .kk-paper{padding:6px 13px; display:flex; align-items:center; gap:7px; font:800 13px/1.2 var(--fb); color:var(--ink); white-space:nowrap}
.kk-tut-slip.is-urgent .kk-paper{background:#fff1c2}
.kk-tut-dot{width:9px; height:9px; border-radius:50%; border:1.5px solid var(--ink); flex:none}
.kk-tut-subpips{display:inline-flex; gap:5px; margin-left:4px; padding-left:7px; border-left:1.5px solid rgba(45,42,50,.22)}
.kk-tut-subpip{padding:2px 6px; border-radius:4px; border:1.4px solid var(--ink); font:800 10px/1.1 var(--fb); background:var(--paper-lo); color:var(--ink2)}
.kk-tut-subpip.is-now{background:var(--mustard); color:var(--ink)}
.kk-tut-subpip.is-done{background:var(--green); color:var(--paper-hi)}
.kk-tut-switch{pointer-events:auto; background:var(--mustard); color:var(--ink); border:1.6px solid var(--ink); border-radius:5px;
  padding:4px 10px; font:800 11px/1 var(--fb); box-shadow:1.5px 2px 0 rgba(45,42,50,.85)}

.kk-tut-stamp{position:absolute; left:50%; top:calc(46px + var(--sat)); translate:-50% 0; transform:rotate(-3.5deg); filter:drop-shadow(2.5px 3px 0 rgba(45,42,50,.86));
  display:flex; flex-direction:column; align-items:center; pointer-events:none}
.kk-tut-stamp.is-pop{animation:kk-stamp .32s cubic-bezier(.2,1.6,.45,1) both}
.kk-tut-stamp .kk-paper{padding:7px 18px; display:flex; align-items:center; gap:10px}
.kk-tut-check{width:22px; height:22px; border-radius:50%; background:var(--green); border:1.8px solid var(--ink); display:inline-flex; align-items:center; justify-content:center; flex:none}
.kk-tut-check .kk-svg{width:14px; height:14px}
.kk-tut-stampl{font-size:24px; line-height:1}
.kk-tut-stampsub{margin-top:-5px; z-index:2; background:var(--mustard); border:1.6px solid var(--ink); padding:2px 10px; font:800 10px/1.2 var(--fb);
  letter-spacing:.08em; color:var(--ink); box-shadow:1.5px 2px 0 rgba(45,42,50,.85)}
.kk-tut-star{position:absolute; width:16px; height:16px; z-index:3}
.kk-tut-star.is-l{left:-8px; top:-6px} .kk-tut-star.is-l svg{fill:var(--mustard)}
.kk-tut-star.is-r{right:-8px; top:-6px} .kk-tut-star.is-r svg{fill:var(--red)}

.kk-tut-zones{position:absolute; inset:0; pointer-events:none}
.kk-tut-pill{background:var(--mustard); color:var(--ink); border:1.6px solid var(--ink); border-radius:5px; padding:3px 9px;
  font:800 10px/1.1 var(--fb); letter-spacing:.06em; box-shadow:1.5px 2px 0 rgba(45,42,50,.85); white-space:nowrap}
.kk-tut-s1tilt, .kk-tut-s1touch{position:absolute; left:calc(20px + var(--sal)); bottom:calc(16px + var(--sab)); display:flex; flex-direction:column; align-items:center; gap:4px;
  transition:opacity .2s}
.kk-tut-s1tilt svg{width:128px; height:78px; overflow:visible}
.kk-tut-s1touch .kk-svg{width:136px; height:78px}
.kk-tut-s1tilt.is-faded, .kk-tut-s1touch.is-faded{opacity:.25}
.kk-tut-s1tilt.is-urgent, .kk-tut-s1touch.is-urgent{filter:drop-shadow(0 0 6px rgba(242,193,78,.9))}

.kk-tut-s2{position:absolute; right:calc(12px + var(--sar)); bottom:calc(14px + var(--sab)); display:flex; flex-direction:column; align-items:flex-end; gap:5px}
.kk-tut-tiers .kk-paper{padding:4px 9px; display:flex; align-items:center; gap:5px; font:800 10px/1.1 var(--fb); box-shadow:1.5px 2px 0 rgba(45,42,50,.8)}
.kk-tut-tiers b{color:var(--ink3); font-weight:800}
.kk-tut-tier{display:inline-flex; align-items:center; gap:4px; padding:2px 5px; border-radius:9px; color:var(--ink)}
.kk-tut-tier i{width:8px; height:8px; border-radius:50%; border:1.4px solid var(--ink)}
.kk-tut-tier.is-t1 i{background:#3b96f5}
.kk-tut-tier.is-t2{border:1.8px solid var(--red); background:rgba(250,244,228,.9)}
.kk-tut-tier.is-t2 i{background:#f28c28}
.kk-tut-tier.is-t3 i{background:#a24ee6}
.kk-tut-tier.is-active{background:var(--mustard)}
.kk-tut-bracket{width:175px; height:128px; border:2.2px dashed #f28c28; border-radius:14px; background:rgba(242,193,78,.08)}
.kk-tut-s2.is-urgent .kk-tut-bracket{border-color:var(--mustard); background:rgba(242,193,78,.18)}

.kk-tut-s3{position:absolute; right:calc(10px + var(--sar)); bottom:calc(170px + var(--sab)); width:52px; height:52px}
.kk-tut-slotring{position:absolute; inset:-6px; border:2.2px dashed var(--red); border-radius:7px; animation:kk-pulse .55s ease-in-out infinite alternate}
.kk-tut-s3.is-urgent .kk-tut-slotring{border-color:var(--mustard)}
.kk-tut-swipearrow{display:none}
.kk-tut-s3.is-back .kk-tut-swipearrow{position:absolute; left:50%; top:100%; margin-top:14px; translate:-50% 0; display:flex; flex-direction:column; align-items:center}
.kk-tut-swipearrow .kk-svg{width:28px; height:44px}
.kk-tut-swipearrow .kk-tut-pill.is-left{position:absolute; right:36px; top:20px}
.kk-tut-step3b .kk-slot.has-item .kk-swipe-cue{background:var(--mustard); color:var(--ink); border:1.4px solid var(--ink)}
.kk-tut-step1 .kk-steer-mark{display:none}

.kk-tut-s4left{position:absolute; left:calc(18px + var(--sal)); bottom:calc(18px + var(--sab))}
.kk-tut-s4left .kk-paper{padding:6px 11px; display:flex; align-items:center; gap:8px; border:1.6px dashed var(--ink); box-shadow:1.5px 2px 0 rgba(45,42,50,.8)}
.kk-tut-s4ico{width:20px; height:20px; border-radius:50%; background:var(--mustard); border:1.6px solid var(--ink); display:inline-flex; align-items:center; justify-content:center; font-size:9px}
.kk-tut-s4left b{display:block; font:800 11px/1.1 var(--fb)}
.kk-tut-s4left small{display:block; font:600 10px/1.15 var(--fb); color:var(--ink2)}
.kk-tut-s4brake{position:absolute; right:calc(87px + var(--sar)); bottom:calc(9px + var(--sab)); min-width:48px; height:24px}
.kk-tut-s4above{position:absolute; left:50%; bottom:calc(100% + 5px); transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:2px}
.kk-tut-s4above .kk-svg{width:22px; height:22px}
.kk-tut-frenhalo{position:absolute; inset:-5px; border:2px dashed var(--red); border-radius:17px}
.kk-tut-s4brake.is-urgent .kk-tut-frenhalo{border-color:var(--mustard); background:rgba(242,193,78,.2)}
.kk-tut-step4 .kk-tbrake{background:var(--mustard)}

.kk-tut-readywrap{position:absolute; inset:0; pointer-events:auto; display:flex; align-items:center; justify-content:center;
  background:radial-gradient(rgba(45,42,50,.22) 25%, transparent 28%) 0 0/8px 8px, rgba(45,42,50,.18)}
.kk-tut-confetti{position:absolute; inset:0; pointer-events:none; overflow:hidden}
.kk-tut-confetti i{position:absolute; width:14px; height:8px; border:1.5px solid var(--ink); box-shadow:1px 1px 0 rgba(45,42,50,.5);
  animation:kk-wobble 2.2s ease-in-out infinite alternate}
.kk-tut-ready{position:relative; width:min(440px, 88vw); filter:drop-shadow(.28em .34em 0 rgba(45,42,50,.88))}
.kk-tut-ready .kk-tape{position:absolute; left:50%; top:-8px; width:56px; height:15px; margin-left:-28px; background:rgba(242,193,78,.8); transform:rotate(-2deg); z-index:3}
.kk-tut-ready .kk-paper{padding:16px 22px 18px; display:flex; flex-direction:column; align-items:center; text-align:center}
.kk-tut-ready .kk-h{font-size:34px; margin:2px 0 4px}
.kk-tut-rsub{margin:0 0 10px; font:600 13px/1.25 var(--fb); color:var(--ink2)}
.kk-tut-rbadges{display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; width:100%; margin-bottom:10px}
.kk-tut-rbadge{background:var(--paper-hi); border:1.5px solid var(--ink); box-shadow:2px 2px 0 rgba(45,42,50,.8); padding:6px 4px;
  display:flex; flex-direction:column; align-items:center; gap:4px}
.kk-tut-rbadge b{font:800 10px/1 var(--fb); letter-spacing:.06em; color:var(--ink)}
.kk-tut-rsteer{display:inline-flex; align-items:center; gap:7px; padding:5px 12px; border:1.4px dashed var(--ink2); border-radius:4px;
  background:rgba(250,244,228,.7); font:700 12px/1 var(--fb); color:var(--ink); margin-bottom:12px}
.kk-tut-rsteer i{font-style:normal; color:var(--ink3)}
.kk-tut-rlink{color:#2e4f58; text-decoration:underline; font-weight:800; pointer-events:auto}
.kk-tut-racts{display:flex; gap:12px; justify-content:center; width:100%}
.kk-tut-rbtn{pointer-events:auto; filter:drop-shadow(2px 2.5px 0 rgba(45,42,50,.85))}
.kk-tut-rbtn .kk-paper{padding:9px 18px; font:800 13px/1 var(--fb); background:var(--paper-lo); color:var(--ink)}
.kk-tut-rbtn.is-primary .kk-paper{background:var(--ink); color:var(--paper-hi); box-shadow:inset 0 -3px 0 var(--mustard)}
.kk-rm .kk-tut-stamp.is-pop, .kk-rm .kk-tut-slotring, .kk-rm .kk-tut-confetti i{animation:none}
`;
}
