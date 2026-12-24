'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const username = document.getElementById('username');
  const count = document.getElementById('tweetsize');
  const images = document.getElementById('imagesOn');
  const status = document.getElementById('status');
  const errors = document.getElementById('errordiv');
  username.value = localStorage.getItem('twitter_username') || '';
  count.value = localStorage.getItem('tweet_size') || '10';
  images.checked = localStorage.getItem('images_on') !== 'false';
  const current = document.createElement('p');
  current.className = 'text-success';
  current.textContent = 'Current username stored: ' + (username.value || 'not saved') +
    '. Current tweet count: ' + count.value + '. Images on: ' + images.checked + '.';
  document.getElementById('notices').append(current);

  document.getElementById('save').addEventListener('click', () => {
    const value = Number(count.value);
    const validCount = Number.isInteger(value) && value >= 1 && value <= 40;
    localStorage.setItem('twitter_username', username.value.trim() || 'twitterapi');
    localStorage.setItem('tweet_size', String(validCount ? value : 10));
    localStorage.setItem('images_on', String(images.checked));
    errors.textContent = validCount ? '' : 'Tweet count must be a whole number from 1 to 40. Saved the default of 10.';
    errors.style.display = validCount ? 'none' : 'block';
    status.textContent = 'Options saved.';
    status.style.display = 'block';
  });
  document.getElementById('erase').addEventListener('click', () => {
    for (const key of ['twitter_username', 'tweet_size', 'images_on', 'tweetpuller_bearer']) localStorage.removeItem(key);
    username.value = '';
    count.value = '10';
    images.checked = true;
    errors.style.display = 'none';
    status.textContent = 'Stored options removed.';
    status.style.display = 'block';
  });
});
