// Génère l'icône et les images du widget depuis art.js : node tools/images.cjs
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const pub = path.join(__dirname, "../public");
(async () => {
  const src = fs.readFileSync(pub + "/art.js", "utf8"), m = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
  const b = await chromium.launch(), p = await b.newPage();
  const shot = async (html, w, h, out, clear) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0;box-sizing:border-box}svg{display:block;width:100%}body{width:${w}px;height:${h}px;overflow:hidden;position:relative}div{position:absolute}</style>${html}`); await p.screenshot({ path: `${pub}/${out}`, omitBackground: !!clear }); };
  for (const a of Object.keys(m.ARTS)) await shot(m.art(a), 180, 180, `widget/${a}.png`, true);
  const bg = (w, h) => `<div style="inset:0;background:linear-gradient(160deg,#fff4ee,#ffc9d8)"></div><div style="width:${h * .8}px;right:${-h * .28}px;top:${-h * .26}px;opacity:.5">${m.art("pivoine")}</div><div style="width:${h * .3}px;right:${h * .06}px;bottom:${-h * .08}px;opacity:.4">${m.art("prunier")}</div>`;
  await shot(bg(510, 510), 510, 510, "widget/small.png"); await shot(bg(1092, 510), 1092, 510, "widget/medium.png");
  const t = (d, c) => `<path d="${d}" fill="${c}"/>`;
  const icon = `<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#ff9db8"/>${t("M0 0L51 51L0 100Z", "#ffb3c8")}${t("M100 0L49 51L100 100Z", "#ffb3c8")}${t("M0 100L50 46L100 100Z", "#ffa2bb")}${t("M0 0L50 58L100 0Z", "#fb86a6")}</svg><div style="width:46%;left:27%;top:29%">${m.seal}</div>`;
  await shot(icon, 512, 512, "icon-512.png"); await shot(icon, 180, 180, "icon-180.png");
  await b.close();
})();
