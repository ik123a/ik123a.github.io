// Start a local static server first: python3 -m http.server 3190 --bind 127.0.0.1
// Run with Node.js and Playwright Chromium: node tests/palette-smoke.cjs http://127.0.0.1:3190/
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
 let failed=0;
 const check=async(n,fn)=>{try{await fn();console.log("PASS",n)}catch(e){console.log("FAIL",n,e.message);failed++}};
 try{
  const base=process.argv[2] || "http://127.0.0.1:3190/";
  const desktop=await browser.newPage({viewport:{width:1365,height:900},reducedMotion:"reduce"});
  const errors=[];
  desktop.on("pageerror", e=>errors.push(e.message));
  await desktop.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await check("homepage",async()=>assert.equal((await desktop.goto(base)).status(),200));
  await check("repo search narrows list",async()=>{
   const cards=desktop.locator(".repo:visible"); const before=await cards.count();
   await desktop.locator("#repo-search").fill("Rankace");assert.ok(await cards.count()<before);assert.ok(await cards.count()>0);
   await desktop.locator("#repo-search-clear").click();assert.equal(await cards.count(),before);
  });
  await check("theme toggles and persists",async()=>{
   await desktop.locator(".masthead .theme-toggle").click();assert.equal(await desktop.locator("html").getAttribute("data-theme"),"light");
   await desktop.reload();assert.equal(await desktop.locator("html").getAttribute("data-theme"),"light");
  });
  await check("command palette keeps Tab inside the input",async()=>{
   await desktop.locator("#palette-open").click();
   assert.ok(await desktop.locator("#palette-input").evaluate(e=>e===document.activeElement));
   await desktop.keyboard.press("Tab");
   assert.ok(await desktop.locator("#palette-input").evaluate(e=>e===document.activeElement));
  });
  await check("ArrowDown updates active option and Escape restores focus",async()=>{
   const input=desktop.locator("#palette-input");await input.focus();
   const previous=await input.getAttribute("aria-activedescendant");
   await desktop.keyboard.press("ArrowDown");
   const id=await input.getAttribute("aria-activedescendant");
   await desktop.keyboard.press("Escape");
   assert.ok(await desktop.locator("#palette").getAttribute("hidden")!==null);
   assert.ok(await desktop.locator("#palette-open").evaluate(e=>e===document.activeElement));
   assert.ok(id);assert.notEqual(id,previous);
  });
  await check("selected work command navigates",async()=>{
   await desktop.locator("#palette-open").click();await desktop.locator("#palette-input").fill("selected work");
   await desktop.getByRole("option",{name:/Selected work/}).click();
   assert.ok(desktop.url().endsWith("#work"));
  });
  await check("no uncaught page errors",async()=>assert.deepEqual(errors,[]));
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await phone.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await phone.goto(base);
  await check("mobile navigation opens and consumes section selection",async()=>{
   await phone.locator("#burger").tap();assert.equal(await phone.locator("#burger").getAttribute("aria-expanded"),"true");
   await phone.locator("#mobile-nav a[href='#contact']").tap();
   assert.equal(await phone.locator("#burger").getAttribute("aria-expanded"),"false");assert.ok(phone.url().endsWith("#contact"));
  });
 } finally { await browser.close(); }
 process.exitCode=failed?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
