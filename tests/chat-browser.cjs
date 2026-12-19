/* Exercise the mobile interface in Chromium with real typing and touch events. */
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const fs = require('node:fs/promises');
const root = path.resolve(__dirname, '..');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json'};
(async () => {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox']});
    try {
        const page = await browser.newPage({viewport:{width:390,height:780},isMobile:true,hasTouch:true,serviceWorkers:'block'});
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on('pageerror',e => errors.push(e.message));
        page.on('dialog',d => d.accept());
        await page.route('https://viki.test/**',async route=>{
            const file = path.basename(new URL(route.request().url()).pathname) || 'index.html';
            if (!mime[path.extname(file)]) return route.abort();
            return route.fulfill({body:await fs.readFile(path.join(root,file)),contentType:mime[path.extname(file)]});
        });
        // Set only the chat clock so a minute of testing covers a full week.
        await page.addInitScript(()=>{
            const epoch = Date.UTC(2026,0,1);
            Date.now = () => epoch + Number(localStorage.getItem('elapsed') || 0);
        });
        await page.goto('https://viki.test/');
        const ready = () => page.waitForSelector('.mobile-ui-ready');
        const hour = 3600000;
        async function advance(ms,reload=false) {
            await page.evaluate(ms=>localStorage.setItem('elapsed',ms),ms);
            if (reload) { await page.reload(); await ready(); }
            else await page.evaluate(()=>window.dispatchEvent(new Event('viki-native-resume')));
        }
        await ready();
        const input = page.locator('#messageInput');
        const greeting = page.locator('#vikiBootMessages');
        const current = page.locator('#chatArea');
        const toggle = page.locator('#historyToggle');
        const history = page.locator('#chatHistory');
        assert.equal(await greeting.count(),1);
        assert.ok(await toggle.isHidden());
        await input.fill('add');
        await input.press('Enter');
        await page.keyboard.type('Cookies; Chocolate Chip.4,');
        assert.equal(await input.inputValue(),'add (Cookies; Chocolate Chip.4, )');
        assert.equal(await input.getAttribute('aria-invalid'),'false');
        await page.keyboard.type('pop tart');
        assert.ok((await page.locator('.code-mirror .slot').allTextContents()).includes('pop tart'));
        assert.ok((await page.locator('.code-mirror .gap').allTextContents()).includes(' '));
        await input.fill('add (Cookies; Chocolate Chip.4, Milk, Eggs)');
        await input.press('Enter');
        const values = () => page.evaluate(()=>getInventory().map(i=>[i.name,i.quantity]));
        assert.deepEqual(await values(),[['Cookies; Chocolate Chip',4],['Milk',1],['Eggs',1]]);
        await input.fill('add (Cookies; Chocolate Chip .4,Milk,Eggs)');
        await input.press('Enter');
        const totals = [['Cookies; Chocolate Chip',8],['Milk',2],['Eggs',2]];
        assert.deepEqual(await values(),totals);
        await advance(12*hour-1,true);
        assert.equal(await greeting.count(),0);
        assert.equal(await current.locator('.stock-report').count(),2);
        assert.equal(await current.locator('button.stock-name').count(),6);
        await advance(12*hour);
        assert.ok(await greeting.isVisible());
        assert.equal(await current.locator('.stock-report').count(),0);
        assert.ok(await history.isHidden());
        assert.ok(await page.evaluate(()=>chatScroll.scrollTop>=historyToggle.offsetHeight-1));
        await page.locator('#chatScroll').evaluate(el=>el.scrollTop=0);
        assert.equal(await toggle.innerText(),'↑ Show History');
        await toggle.tap();
        assert.equal(await history.locator('.stock-report').count(),2);
        assert.equal(await history.locator('button').count(),0);
        assert.deepEqual(await values(),totals);
        await toggle.tap();
        assert.ok(await history.isHidden());
        await input.fill('add (Pop tart)');
        await input.press('Enter');
        await advance(7*24*hour-1,true);
        await toggle.tap();
        assert.equal(await history.locator('.stock-report').count(),3);
        await advance(7*24*hour);
        assert.equal(await history.locator('.stock-report').count(),1);
        assert.doesNotMatch(await history.innerText(),/Chocolate Chip/);
        await advance((7*24+12)*hour,true);
        assert.ok(await toggle.isHidden());
        assert.deepEqual(errors,[]);
        console.log('PASS comma spacing, manual quantities, 12-hour greetings, seven-day archive and expiry');
    } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });
