'use strict';

(() => {
  // The existing provider must be reviewed separately before any live use.
  class ServiceError extends Error {}
  const tokenEndpoint = 'https://apps.janeullah.com/tweetpuller/getToken.php';
  let tokenPromise;
  let active;
  let currentUsername = '';
  const byId = id => document.getElementById(id);
  const show = (id, visible) => { byId(id).style.display = visible ? 'block' : 'none'; };
  const message = text => { byId('errordiv').textContent = text; show('errordiv', true); };

  async function bearerToken(signal) {
    // Do not read, persist, delete or log a legacy stored token.
    if (!tokenPromise) {
      tokenPromise = fetch(tokenEndpoint, { credentials: 'omit', redirect: 'error', signal })
        .then(async response => {
          if (!response.ok) throw new ServiceError('The secure token provider is unavailable.');
          const data = await response.json();
          if (typeof data.access_token !== 'string' || !data.access_token) throw new ServiceError('The token provider returned an invalid response.');
          return data.access_token;
        }).catch(error => { tokenPromise = undefined; throw error; });
    }
    return tokenPromise;
  }

  function heading(container, name) {
    const p = document.createElement('p');
    p.className = 'lead';
    p.append(document.createTextNode('Tweets for '));
    const link = document.createElement('a');
    link.href = 'https://twitter.com/' + encodeURIComponent(name);
    link.textContent = name;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    p.append(link);
    container.replaceChildren(p);
  }

  function imageFor(tweet) {
    const media = tweet.entities && tweet.entities.media && tweet.entities.media[0];
    if (!media) return null;
    try {
      const url = new URL(media.media_url_https || media.media_url);
      if (url.protocol !== 'https:' || !['pbs.twimg.com', 'abs.twimg.com'].includes(url.hostname)) return null;
      const link = document.createElement('a');
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const image = document.createElement('img');
      image.src = url.href;
      image.alt = 'Tweet image';
      link.append(image);
      return link;
    } catch { return null; }
  }

  function render(tweets, name) {
    if (!Array.isArray(tweets)) throw new ServiceError('The tweet service returned an invalid response.');
    heading(byId('titleTweet'), name);
    const list = document.createElement('ul');
    list.className = 'tweets';
    for (const tweet of tweets) {
      if (!tweet || typeof tweet.text !== 'string') continue;
      const item = document.createElement('li');
      item.textContent = tweet.text;
      linkifyElement(item, {
        defaultProtocol: 'https', target: '_blank', rel: 'noopener noreferrer',
        validate: { url: value => /^https?:\/\//i.test(value), email: false },
        formatHref: {
          mention: href => 'https://twitter.com' + href,
          hashtag: href => 'https://twitter.com/hashtag/' + encodeURIComponent(href.replace(/^#/, ''))
        }
      }, document);
      if (localStorage.getItem('images_on') !== 'false') {
        const image = imageFor(tweet);
        if (image) item.append(document.createElement('br'), image);
      }
      const date = document.createElement('em');
      date.className = 'date';
      date.textContent = formatDate(String(tweet.created_at || ''));
      item.append(document.createElement('br'), date);
      list.append(item);
    }
    byId('tweetdiv').replaceChildren(list);
    if (!list.children.length) byId('tweetdiv').textContent = 'No public tweets returned.';
    show('formdiv', false);
    show('infodiv', false);
  }

  async function load(name) {
    if (active) return;
    name = String(name || '').trim().replace(/^@/, '');
    if (!name) { message('Enter a Twitter username before submitting.'); return; }
    const controller = new AbortController();
    active = controller;
    byId('submit').disabled = true;
    show('errordiv', false);
    try {
      const token = await bearerToken(controller.signal);
      const stored = Number(localStorage.getItem('tweet_size'));
      const count = Number.isInteger(stored) && stored >= 1 && stored <= 40 ? stored : 10;
      const url = new URL('https://api.twitter.com/1.1/statuses/user_timeline.json');
      url.search = new URLSearchParams({ count: String(count), screen_name: name }).toString();
      const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, credentials: 'omit', redirect: 'error', signal: controller.signal });
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          tokenPromise = undefined;
          throw new ServiceError('The request is not authorized. Only authorized public tweets can be displayed.');
        }
        throw new ServiceError(response.status === 404 ? 'This Twitter account could not be found.' : 'The tweet service is unavailable.');
      }
      const tweets = await response.json();
      if (active !== controller) return;
      currentUsername = name;
      render(tweets, name);
    } catch (error) {
      if (error.name !== 'AbortError') message(error instanceof ServiceError ? error.message : 'The secure provider could not be reached or returned invalid data. Live service setup must be reviewed.');
    } finally {
      if (active === controller) { active = undefined; byId('submit').disabled = false; }
    }
  }

  function clear() {
    if (active) active.abort();
    active = undefined;
    byId('submit').disabled = false;
    currentUsername = '';
    for (const id of ['tweetdiv', 'titleTweet', 'notices']) byId(id).replaceChildren();
    show('errordiv', false);
    const stored = localStorage.getItem('twitter_username');
    show('infodiv', Boolean(stored));
    show('formdiv', !stored);
  }

  document.addEventListener('DOMContentLoaded', () => {
    byId('submit').addEventListener('click', () => load(byId('username').value));
    byId('username').addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); load(byId('username').value); }
    });
    byId('gettingInput').addEventListener('submit', event => event.preventDefault());
    byId('clear').addEventListener('click', event => { event.preventDefault(); clear(); });
    byId('yes').addEventListener('click', () => load(localStorage.getItem('twitter_username')));
    byId('no').addEventListener('click', () => { show('infodiv', false); show('formdiv', true); });
    byId('about').addEventListener('click', event => {
      event.preventDefault();
      const p = document.createElement('p');
      p.className = 'alert alert-success';
      p.textContent = 'TweetPuller is written by Jane Ullah. Only public tweets are supported.';
      byId('notices').replaceChildren(p);
      show('notices', true);
    });
    clear();
  });

function formatDate(dateString) {
        var rightNow = new Date();
        var then = new Date(dateString);

 
        var diff = rightNow - then;
 
        var second = 1000,
        minute = second * 60,
        hour = minute * 60,
        day = hour * 24,
        week = day * 7;
        
        if (isNaN(diff) || diff < 0) {
            return ""; // return blank string if unknown
        }
 
        if (diff < second * 2) {
            // within 2 seconds
            return "right now";
        }
 
        if (diff < minute) {
            return Math.floor(diff / second) + " seconds ago";
        }
 
        if (diff < minute * 2) {
            return "about 1 minute ago";
        }
 
        if (diff < hour) {
            return Math.floor(diff / minute) + " minutes ago";
        }
 
        if (diff < hour * 2) {
            return "about 1 hour ago";
        }
 
        if (diff < day) {
            return  Math.floor(diff / hour) + " hours ago";
        }
 
        if (diff > day && diff < day * 2) {
            return "yesterday";
        }
 
        if (diff < day * 365) {
            return Math.floor(diff / day) + " days ago";
        }
        
        else {
            return "over a year ago";
        }
    } // timeAgo()
  

})();
