/* Draws the app icons from the board's own white knight: node tools/icons.cjs (needs Playwright) */
const {chromium}=require('playwright'),fs=require('fs');const R=require('path').resolve(__dirname,'..')+'/';
const css=fs.readFileSync(R+'vendor/chessground.cburnett.css','utf8');const url=/\.cg-wrap piece\.knight\.white \{\s*background-image: url\('([^']+)'\)/.exec(css)[1];
(async()=>{const b=await chromium.launch();for(const [n,s,k] of [['apple-touch-icon',180,.96],['icon-192',192,.96],['icon-512',512,.96],['icon-maskable-512',512,.74]]){
const p=await b.newPage({viewport:{width:s,height:s}});await p.setContent(`<body style="margin:0;background:#000;display:grid;place-items:center;height:100vh"><img style="width:${s*k}px;height:${s*k}px" src="${url}">`);await p.waitForTimeout(100);await p.screenshot({path:R+'pwa/icons/'+n+'.png'})}
await b.close()})()
