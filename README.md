## TweetPuller

This source contains the Manifest V3 security update (version 0.8). It has not
been installed or released to the Chrome Web Store by this change. Live provider
setup remains unavailable and unverified. See the security and validation notes
below before use.

### Historical version 0.7 notes
My first Chrome extension is available on the Chrome Webstore here: http://bit.ly/tweetpuller. 
<a href="http://bit.ly/tweetpuller" title="TweetPuller by Jane Ullah">TweetPuller</a> is a simple tool to display the 
first 10 - 40 tweets for a given twitter user. Currently at version 0.7, the extension has been updated to comply with v. 1.1 of Twitter's api and you can now view several tweets from different users in the same session, use the "Options" pages increase the default number of tweets seen and create a 'saved' user. The program should also give you helpful messages when you try to view a protected user's page or a nonexistent user's page. 

##Notes

1. Feedback and suggestions for improvement are welcome here: https://groups.google.com/d/forum/tweetpuller
2. Allow users to authenticate in order to view protected tweets.


##Problems?
Tweet me (@janetalkstech) with any problems. This is very much a learning experience so bear with me. :)



## Security and current validation

The security change replaces the jQuery token request with native Fetch and
removes the old copied jQuery and unused Bootstrap JavaScript. It keeps the
existing stylesheet. Linkify 4.4.0's DOM interface preserves URL,
mention and hashtag links without turning tweet text into HTML. It is MIT
licensed, has no runtime dependencies, and avoids a custom link parser.
Autolinker was considered; its string/HTML interface is less direct for this
text-node workflow. License copies stay beside the pinned browser files.

The Manifest V3 source uses local scripts, narrower HTTPS-only host permissions,
no third-party analytics and no unlimited-storage request. Tokens remain only
in page memory, never logs or new persistent storage. Existing stored token
values are not read or deleted automatically. The explicit Erase action removes
the legacy token cache along with saved settings. Settings and tweet content
are rendered as text. Remote images are limited to official HTTPS media hosts.

The historical token host currently returns NXDOMAIN in both host and public
DNS checks. No response body or real token was retrieved. Live Twitter/X API,
backend authorization, costs and deployment remain unverified and require a
separate provider decision before real use. Tests must stub all token/API/media
requests and use synthetic records. Source cleanup is not a live-service or
extension-installation claim. No service, credential or browser permission on
the owner's computer has changed.

Use Node 26.15.1 and the locked npm graph for hosted checks. Do not run a live
provider call just to test the source. Hosted browser checks must use fresh synthetic-only contexts with every external
request mocked or blocked. Test screenshots and videos may show only those
fixtures. No owner browser, account session, private record or real token enters
the hosted validation. Run `node scripts/sync-vendor.mjs` to verify the copied
MIT distributions; use `--write` only after an intentional locked update.


### Hosted user stories

The flow under test is: extension options -> save/reload/erase -> persisted
settings and visible feedback; popup -> mocked public tweets -> literal text
and safe links; provider failure -> clear error -> successful synthetic retry.
Hosted Chromium loads the unchanged production Manifest V3 extension. Desktop
and narrow popup viewports exercise these stories. All external HTTP requests
are mocked or blocked and WebSockets are blocked. A fresh temporary profile
contains only synthetic preferences and a fake credential. No live account or
data is used. Screenshots are ordinary synthetic CI test evidence within this
repository's audience; they are not recordings of an owner browser session.
The dedicated Browser plugin is not exposed in this task; hosted Playwright
keeps validation off the owner's computer. Live provider/backend readiness and
installation on the owner's browser remain separate and unverified.


The Linux runner could not initialize Chromium's sandbox. Browser validation
uses a standard GitHub-hosted macOS runner with the sandbox enabled; it never
runs on the owner's Mac. This job is gated to the public repository so a future
visibility change cannot start paid macOS compute silently. The application and
tool locks are committed and temporary dependency-resolution steps are removed.


The browser stories also check explicit removal of the synthetic legacy cache,
image on/off behavior, rejection of non-media hosts, saved-user Yes/No choices,
malformed provider data and cancellation of an in-flight result. Images in test
screenshots are synthetic colored placeholders. No real media is fetched.
