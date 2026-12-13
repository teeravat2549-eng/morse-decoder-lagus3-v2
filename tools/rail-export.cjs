// Split rails are the safe default. Exclusions apply only to the measured cut export.
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
(async()=>{
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(process.cwd()+'/breadboard.html').href);
    const download = async selector=>{
      const next = page.waitForEvent('download');
      await page.locator(selector).click();
      return fs.readFileSync(await (await next).path(),'utf8').trim().split(/\r?\n/);
    };
    const boxes=page.locator('#rail-checks input[type=checkbox]');
    assert.equal(await boxes.count(),12);
    assert.equal(await boxes.evaluateAll(nodes=>nodes.filter(i=>i.checked).length),0);
    const all=await download('#rail-export');
    assert.equal(all.length,262);
    assert.deepEqual(all,fs.readFileSync('LAGUS3-six-wire-cuts.csv','utf8').trim().split(/\r?\n/));
    await page.locator('#rail-checks input[value=W9]').check();
    assert.deepEqual(await download('#rail-export'),all.filter(row=>!row.startsWith('"W9",')));
    for(const box of await boxes.all())await box.check();
    const measured=await download('#rail-export');
    assert.equal(measured.length,250);
    assert.deepEqual(measured,all.filter(row=>!/^"W(9|10|12|13|14|15|89|90|91|92|93|94)",/.test(row)));
    assert.deepEqual(await download('[data-act=csv]'),all);
    await page.locator('#rail-reset').click();
    assert.deepEqual(await download('#rail-export'),all);
    await page.locator('#cut-choices a[href="#W194"]').click();
    const heading=page.locator('#wire-inspector h2');
    await heading.filter({hasText:'W194'}).waitFor();
    assert.ok(await page.locator('.studio-room').evaluate(el=>el.getBoundingClientRect().bottom>0),
      'the inspector must scroll into view from the rail section');
    await page.evaluate(()=>localStorage.setItem('lagus3-six-physical-wire22-v6',JSON.stringify(['W172','W194','W215'])));
    await page.reload();
    await page.click('[data-studio=wire]');
    assert.match(await page.innerText('#total'),/2 \/ 261/);
    assert.ok(await page.getByLabel('ต่อสาย W215 แล้ว').isChecked());
    assert.ok(!await page.getByLabel('ต่อสาย W194 แล้ว').isChecked());
    console.log('Split, partial, continuous and restored rail exports; v6 marks OK');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
