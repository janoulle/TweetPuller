import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve('.');
const evidence = resolve('test-results');
const fakeToken = 'synthetic-not-a-real-credential';
const payload = '<img id="fixture-injected" src=x onerror="window.fixtureExecuted=1">';
const dimensions = { desktop: { width: 960, height: 800 }, popup: { width: 390, height: 844 } };

for (const [layout, viewport] of Object.entries(dimensions)) {
  test('Manifest V3 synthetic user stories: ' + layout, { timeout: 120000 }, async t => {
    await mkdir(evidence, { recursive: true });
    const profile = await mkdtemp(join(tmpdir(), 'tweetpuller-synthetic-'));
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', headless: true, viewport, chromiumSandbox: true,
      args: ['--disable-extensions-except=' + root, '--load-extension=' + root, '--disable-background-networking', '--disable-sync'],
      serviceWorkers: 'block'
    });
    t.after(() => context.close());
    let tokenRequests = 0;
    let tweetRequests = 0;
    let rejectProvider = false;
    let apiStatus = 200;
    let malformedToken = false;
    let mediaUrl = 'https://pbs.twimg.com/fixture.svg';
    let pauseTweets = false;
    const blocked = [];
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'Authorization, Content-Type' };
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (!['http:', 'https:'].includes(url.protocol)) return route.continue();
      if (request.method() === 'OPTIONS' && ['apps.janeullah.com', 'api.twitter.com'].includes(url.hostname)) return route.fulfill({ status: 204, headers: cors });
      if (url.origin === 'https://apps.janeullah.com' && url.pathname === '/tweetpuller/getToken.php') {
        tokenRequests++;
        if (malformedToken) return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: '{"access_token":"' + fakeToken });
        return route.fulfill({ status: rejectProvider ? 503 : 200, headers: cors, json: rejectProvider ? {} : { access_token: fakeToken } });
      }
      if (url.origin === 'https://api.twitter.com' && url.pathname === '/1.1/statuses/user_timeline.json') {
        tweetRequests++;
        assert.equal(request.headers().authorization, 'Bearer ' + fakeToken);
        const paused = pauseTweets;
        if (paused) await new Promise(resolve => setTimeout(resolve, 750));
        try {
          return await route.fulfill({ status: apiStatus, headers: cors, json: apiStatus === 200 ? [{ text: payload + ' Read https://example.com @reader #topic', created_at: '2026-12-01T12:00:00Z', entities: { media: [{ media_url_https: mediaUrl }] } }] : {} });
        } catch (error) {
          // The cancellation story deliberately aborts this synthetic response.
          if (!paused) throw error;
        }
      }
      if (url.origin === 'https://pbs.twimg.com' && url.pathname === '/fixture.svg') return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="75" height="75"><rect width="75" height="75" fill="#79A9E6"/></svg>' });
      blocked.push(url.origin);
      return route.abort('blockedbyclient');
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    const manager = await context.newPage();
    await manager.goto('chrome://extensions/');
    const extension = manager.locator('extensions-item').filter({ hasText: 'TweetPuller by Jane Ullah' });
    await extension.waitFor();
    const id = await extension.getAttribute('id');
    assert.match(id, /^[a-p]{32}$/);
    await manager.close();
    const page = await context.newPage();
    const pageErrors = [];
    const logs = [];
    page.on('pageerror', error => pageErrors.push(error.name));
    page.on('console', message => logs.push(message.text()));
    const open = async path => {
      console.log(JSON.stringify({ at: new Date().toISOString(), action: 'navigate', target: path, coverage: 'synthetic-hosted-test' }));
      await page.goto('chrome-extension://' + id + '/' + path);
      await page.locator('body').waitFor();
      assert.ok((await page.locator('body').innerText()).trim());
    };
    const shot = async name => {
      await page.screenshot({ path: join(evidence, layout + '-' + name + '.png'), fullPage: true });
      console.log(JSON.stringify({ at: new Date().toISOString(), action: 'observe', target: name, result: 'pass', coverage: 'synthetic-hosted-test' }));
    };

    await t.test('settings save, persist, restore and erase without interpreting stored markup', async () => {
      await open('options.html');
      assert.equal(await page.title(), 'TweetPuller Options');
      await page.locator('#username').fill('fixture_user');
      await page.locator('#tweetsize').fill('2');
      await page.locator('#imagesOn').uncheck();
      await page.locator('#save').click();
      assert.equal(await page.locator('#status').innerText(), 'Options saved.');
      assert.ok(await page.locator('#status').isVisible());
      await page.reload();
      assert.equal(await page.locator('#username').inputValue(), 'fixture_user');
      assert.equal(await page.locator('#tweetsize').inputValue(), '2');
      assert.equal(await page.locator('#imagesOn').isChecked(), false);
      await shot('settings-restored');
      await page.evaluate(value => {
        localStorage.setItem('twitter_username', value);
        localStorage.setItem('tweetpuller_bearer', 'legacy-synthetic-placeholder');
      }, payload);
      await page.reload();
      assert.equal(await page.locator('#fixture-injected').count(), 0);
      assert.ok((await page.locator('#notices').innerText()).includes(payload));
      assert.equal(await page.evaluate(() => window.fixtureExecuted), undefined);
      assert.equal(await page.evaluate(() => localStorage.getItem('tweetpuller_bearer')), 'legacy-synthetic-placeholder');
      await page.locator('#erase').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('tweetpuller_bearer')), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('twitter_username')), null);
      assert.equal(await page.locator('#username').inputValue(), '');
      assert.equal(await page.locator('#tweetsize').inputValue(), '10');
      assert.ok(await page.locator('#status').isVisible());
      await page.locator('#tweetsize').fill('2.5');
      await page.locator('#save').click();
      assert.equal(await page.evaluate(() => localStorage.getItem('tweet_size')), '10');
      assert.ok(await page.locator('#errordiv').isVisible());
      await page.locator('#erase').click();
    });

    await t.test('public tweet fixture renders literal text with safe links and memory-only authentication', async () => {
      await open('tweets.html');
      assert.equal(await page.title(), 'TweetPuller');
      await page.locator('#submit').click();
      assert.ok(await page.locator('#errordiv').isVisible());
      assert.equal(tokenRequests, 0);
      await page.locator('#username').fill('fixture_user');
      await page.locator('#username').press('Enter');
      await page.locator('#tweetdiv li').waitFor();
      assert.equal(tokenRequests, 1);
      assert.equal(tweetRequests, 1);
      assert.equal(await page.locator('#fixture-injected').count(), 0);
      assert.ok((await page.locator('#tweetdiv li').innerText()).includes(payload));
      assert.equal(await page.evaluate(() => window.fixtureExecuted), undefined);
      const links = await page.locator('#tweetdiv li a').evaluateAll(nodes => nodes.map(node => ({ href: node.href, rel: node.rel })));
      assert.ok(links.some(link => link.href === 'https://example.com/'));
      assert.ok(links.some(link => link.href === 'https://twitter.com/reader'));
      assert.ok(links.some(link => link.href === 'https://twitter.com/hashtag/topic'));
      assert.ok(links.every(link => link.rel.includes('noopener')));
      assert.equal(await page.evaluate(() => Object.values(localStorage).some(value => value.includes('synthetic-not-a-real-credential'))), false);
      assert.ok(!logs.some(value => value.includes(fakeToken)));
      assert.equal(await page.locator('#tweetdiv img').count(), 1);
      await shot('tweets-rendered');
      await page.locator('#clear').click();
      assert.ok(await page.locator('#formdiv').isVisible());
      assert.equal(await page.locator('#tweetdiv li').count(), 0);
      await page.locator('#about').click();
      assert.ok((await page.locator('#notices').innerText()).includes('Only public tweets'));
    });

    await t.test('image preference and host restrictions prevent unwanted requests', async () => {
      await open('tweets.html');
      await page.evaluate(() => localStorage.setItem('images_on', 'false'));
      await page.locator('#username').fill('fixture_user');
      await page.locator('#submit').click();
      await page.locator('#tweetdiv li').waitFor();
      assert.equal(await page.locator('#tweetdiv img').count(), 0);
      await page.locator('#clear').click();
      await page.evaluate(() => localStorage.setItem('images_on', 'true'));
      mediaUrl = 'https://example.invalid/untrusted.svg';
      await page.locator('#submit').click();
      await page.locator('#tweetdiv li').waitFor();
      assert.equal(await page.locator('#tweetdiv img').count(), 0);
      mediaUrl = 'https://pbs.twimg.com/fixture.svg';
    });

    await t.test('saved-user choices expose the form or load only after explicit confirmation', async () => {
      await open('options.html');
      await page.locator('#username').fill('fixture_user');
      await page.locator('#tweetsize').fill('2');
      await page.locator('#save').click();
      const before = tweetRequests;
      await open('tweets.html');
      assert.ok(await page.locator('#infodiv').isVisible());
      assert.equal(tweetRequests, before);
      await page.locator('#no').click();
      assert.ok(await page.locator('#formdiv').isVisible());
      await page.locator('#clear').click();
      await page.locator('#yes').click();
      await page.locator('#tweetdiv li').waitFor();
      assert.equal(tweetRequests, before + 1);
      await open('options.html');
      await page.locator('#erase').click();
    });

    await t.test('provider and authorization errors stay visible and allow a safe retry', async () => {
      await open('tweets.html');
      rejectProvider = true;
      await page.locator('#username').fill('fixture_user');
      await page.locator('#submit').click();
      await page.waitForFunction(() => document.getElementById('errordiv').textContent.includes('provider'));
      assert.ok(await page.locator('#errordiv').isVisible());
      assert.equal(await page.locator('#submit').isEnabled(), true);
      rejectProvider = false;
      apiStatus = 401;
      await page.locator('#submit').click();
      await page.waitForFunction(() => document.getElementById('errordiv').textContent.includes('not authorized'));
      assert.equal(await page.locator('#submit').isEnabled(), true);
      await shot('authorization-error');
      apiStatus = 200;
      await page.locator('#submit').click();
      await page.locator('#tweetdiv li').waitFor();
    });
    await t.test('malformed provider responses never expose credential-shaped content', async () => {
      await open('tweets.html');
      malformedToken = true;
      await page.locator('#username').fill('fixture_user');
      await page.locator('#submit').click();
      await page.waitForFunction(() => document.getElementById('errordiv').textContent.includes('invalid data'));
      assert.ok(!(await page.locator('#errordiv').innerText()).includes(fakeToken));
      malformedToken = false;
    });

    await t.test('Clear cancels a pending result and prevents stale output', async () => {
      await open('tweets.html');
      pauseTweets = true;
      await page.locator('#username').fill('fixture_user');
      const requested = context.waitForEvent('request', request => request.url().startsWith('https://api.twitter.com/'));
      await page.locator('#submit').click();
      await requested;
      await page.locator('#clear').click();
      await page.waitForTimeout(1000);
      pauseTweets = false;
      assert.equal(await page.locator('#tweetdiv li').count(), 0);
      assert.ok(await page.locator('#formdiv').isVisible());
      assert.equal(await page.locator('#submit').isEnabled(), true);
    });
    assert.deepEqual(blocked, []);
    assert.deepEqual(pageErrors, []);
    assert.ok(!logs.some(value => value.includes(fakeToken)));
  });
}
