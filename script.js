const CONFIG = Object.freeze({
  radio: Object.freeze({
    name: 'Radio Phoenix',
    streamUrl: 'https://radio.nerdyjohnny.com:10000/radio.mp3',
    nowPlayingUrl: 'https://radio.nerdyjohnny.com/api/nowplaying/radio_phoenix',
    refreshMs: 15000,
    defaultVolume: 0.3,
    startDelayMs: 750,
    reconnectDelayMs: 5000
  }),
  slideshow: Object.freeze({
    durationMs: 8000,
    preloadDelayMs: 500,
    preloadStaggerMs: 150
  }),
  updates: Object.freeze({
    feeds: Object.freeze(['cityupdates', 'devupdates', 'weazlenews']),
    maxLength: 750,
    maxImages: 2
  }),
  defaultAuthor: 'Phoenix Protocol',
  fallbackArtwork: 'images/logo/logo.webp'
});

const FALLBACK_ARTWORK_URL = new URL(CONFIG.fallbackArtwork, window.location.href).href;

const HTML_ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
});

const TIMESTAMP_FORMATS = Object.freeze({
  t: { timeStyle: 'short' },
  T: { timeStyle: 'medium' },
  d: { dateStyle: 'short' },
  D: { dateStyle: 'long' },
  f: { dateStyle: 'long', timeStyle: 'short' },
  F: { dateStyle: 'full', timeStyle: 'short' }
});

const RELATIVE_UNITS = Object.freeze([
  ['year', 31536000],
  ['month', 2592000],
  ['week', 604800],
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60]
]);

const elements = {
  albumArt: document.getElementById('albumArt'),
  artist: document.getElementById('songArtist'),
  audio: document.getElementById('bgMusic'),
  listeners: document.getElementById('listenerCount'),
  playPause: document.getElementById('playPauseBtn'),
  progressFill: document.querySelector('.progress-bar-fill'),
  progressText: document.querySelector('.progress-text'),
  rulesList: document.getElementById('server-rules-list'),
  serverDescription: document.getElementById('server-description'),
  serverInfoList: document.getElementById('server-info-list'),
  serverName: document.querySelector('.server-name'),
  slideshow: document.getElementById('slideshow'),
  slides: Array.from(document.querySelectorAll('#slideshow .slide')),
  title: document.getElementById('songTitle'),
  volume: document.getElementById('volumeSlider')
};

const state = {
  albumArtRequestId: 0,
  albumArtTrackKey: '',
  currentSlide: 0,
  latestRadioPlayedAt: 0,
  latestRadioRequestId: 0,
  reconnectTimer: 0,
  wantsAudio: true
};

function getLoadscreenData() {
  return window.nuiHandoverData?.loadscreen ?? null;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => HTML_ESCAPES[character]);
}

function stripColorCodes(value) {
  return String(value).replace(/\^\d/g, '').trim();
}

function isSafePublicUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'https:' || protocol === 'http:';
  } catch (_) {
    return false;
  }
}

async function fetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function toArtworkUrl(value) {
  if (!isSafePublicUrl(value)) return '';

  const url = new URL(value);
  url.protocol = 'https:';
  return url.href;
}

function showAlbumArt(url) {
  if (elements.albumArt.src !== url) {
    elements.albumArt.src = url;
  }
}

function resetAlbumArt() {
  state.albumArtRequestId++;
  state.albumArtTrackKey = '';
  showAlbumArt(FALLBACK_ARTWORK_URL);
}

async function lookupAlbumArt(artist, title) {
  const trackKey = `${artist}|${title}`.toLowerCase();
  if (!title || trackKey === state.albumArtTrackKey) return;

  state.albumArtTrackKey = trackKey;
  const requestId = ++state.albumArtRequestId;
  showAlbumArt(FALLBACK_ARTWORK_URL);

  try {
    const term = encodeURIComponent(`${artist} ${title}`.trim());
    const data = await fetchJson(`https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=1`);
    const artwork = toArtworkUrl(data?.results?.[0]?.artworkUrl100?.replace('100x100', '300x300'));

    if (requestId === state.albumArtRequestId && artwork) {
      showAlbumArt(artwork);
    }
  } catch (error) {
    if (requestId === state.albumArtRequestId) {
      state.albumArtTrackKey = '';
    }

    console.warn('[loadscreen] Album artwork unavailable:', error.message);
  }
}

function setTrackInfo(title, artist, listeners) {
  elements.title.textContent = title;
  elements.artist.textContent = artist;
  elements.listeners.textContent = String(listeners);
}

async function updateRadioInfo() {
  const requestId = ++state.latestRadioRequestId;

  try {
    const apiUrl = new URL(CONFIG.radio.nowPlayingUrl);
    apiUrl.searchParams.set('_', Date.now().toString());

    const data = await fetchJson(apiUrl.href);
    if (requestId !== state.latestRadioRequestId) return;

    const nowPlaying = data?.now_playing;
    const song = nowPlaying?.song;

    if (!song) {
      throw new Error('No currently playing song found');
    }

    const playedAt = Number(nowPlaying.played_at) || 0;

    if (playedAt && playedAt < state.latestRadioPlayedAt) {
      console.warn('[loadscreen] Ignored stale radio response:', playedAt);
      return;
    }

    state.latestRadioPlayedAt = Math.max(state.latestRadioPlayedAt, playedAt);

    const title = song.title || song.text || 'Unknown Track';
    const artist = song.artist || 'Unknown Artist';

    setTrackInfo(title, artist, data?.listeners?.current ?? data?.listeners?.total ?? 0);

    const artwork = toArtworkUrl(song.art);

    if (artwork) {
      state.albumArtRequestId++;
      state.albumArtTrackKey = '';
      showAlbumArt(artwork);
    } else {
      lookupAlbumArt(artist === 'Unknown Artist' ? '' : artist, title);
    }
  } catch (error) {
    if (requestId !== state.latestRadioRequestId) return;

    setTrackInfo(CONFIG.radio.name, 'Metadata unavailable', 0);
    resetAlbumArt();

    console.warn('[loadscreen] Radio metadata unavailable:', error.message);
  }
}

function updatePlayButton() {
  const isPlaying = !elements.audio.paused;
  elements.playPause.textContent = isPlaying ? '\u275A\u275A' : '\u25B6';
  elements.playPause.setAttribute('aria-label', isPlaying ? `Pause ${CONFIG.radio.name}` : `Play ${CONFIG.radio.name}`);
}

function clearReconnect() {
  clearTimeout(state.reconnectTimer);
  state.reconnectTimer = 0;
}

function scheduleReconnect() {
  if (!state.wantsAudio || state.reconnectTimer) return;

  state.reconnectTimer = setTimeout(() => {
    state.reconnectTimer = 0;
    if (state.wantsAudio) connectStream();
  }, CONFIG.radio.reconnectDelayMs);
}

async function startAudio() {
  try {
    await elements.audio.play();
  } catch (error) {
    if (error?.name !== 'AbortError' && error?.name !== 'NotAllowedError') {
      scheduleReconnect();
    }
  }
}

function connectStream() {
  clearReconnect();
  elements.audio.src = CONFIG.radio.streamUrl;
  return startAudio();
}

function setVolume(fraction) {
  const volume = Math.min(Math.max(Number(fraction) || 0, 0), 1);
  elements.audio.volume = volume;
  elements.volume.value = String(Math.round(volume * 100));
}

function initRadio() {
  setVolume(CONFIG.radio.defaultVolume);

  elements.audio.addEventListener('play', updatePlayButton);
  elements.audio.addEventListener('pause', updatePlayButton);
  elements.audio.addEventListener('error', scheduleReconnect);
  elements.audio.addEventListener('ended', scheduleReconnect);

  elements.albumArt.addEventListener('error', () => showAlbumArt(FALLBACK_ARTWORK_URL));

  elements.playPause.addEventListener('click', () => {
    if (elements.audio.paused) {
      state.wantsAudio = true;
      connectStream();
    } else {
      state.wantsAudio = false;
      clearReconnect();
      elements.audio.pause();
    }
  });

  elements.volume.addEventListener('input', () => {
    elements.audio.volume = Number(elements.volume.value) / 100;
  });

  updatePlayButton();

  setTimeout(() => {
    if (state.wantsAudio && elements.audio.paused) connectStream();
    updateRadioInfo();
    setInterval(updateRadioInfo, CONFIG.radio.refreshMs);
  }, CONFIG.radio.startDelayMs);
}

function loadSlide(slide) {
  const background = slide.dataset.background;

  if (background && !slide.style.backgroundImage) {
    slide.style.backgroundImage = `url(${JSON.stringify(background)})`;
  }
}

function createAutomaticSlides() {
  const images = getLoadscreenData()?.images;
  const paths = Array.isArray(images)
    ? images.filter(path => typeof path === 'string' && path.trim())
    : [];

  if (!paths.length || !elements.slideshow) return;

  elements.slides = paths.map(path => {
    const slide = document.createElement('div');
    slide.className = 'slide';
    slide.dataset.background = path;
    return slide;
  });

  elements.slideshow.replaceChildren(...elements.slides);
}

function showSlide(index) {
  elements.slides[state.currentSlide].classList.remove('active');
  state.currentSlide = index;
  loadSlide(elements.slides[index]);
  elements.slides[index].classList.add('active');
}

function initSlideshow() {
  createAutomaticSlides();

  const { slides } = elements;

  if (!slides.length) {
    console.warn('[loadscreen] No slideshow images found.');
    return;
  }

  document.documentElement.style.setProperty('--slide-duration', `${CONFIG.slideshow.durationMs}ms`);

  loadSlide(slides[0]);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => slides[0].classList.add('active'));
  });

  if (slides.length < 2) return;

  setTimeout(() => {
    slides.slice(1).forEach((slide, index) => {
      setTimeout(() => loadSlide(slide), index * CONFIG.slideshow.preloadStaggerMs);
    });
  }, CONFIG.slideshow.preloadDelayMs);

  setInterval(() => {
    showSlide((state.currentSlide + 1) % slides.length);
  }, CONFIG.slideshow.durationMs);
}

function formatRelativeTime(date) {
  const seconds = (date.getTime() - Date.now()) / 1000;
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  const [unit, length] = RELATIVE_UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? ['second', 1];
  return formatter.format(Math.round(seconds / length), unit);
}

function formatDiscordTimestamp(seconds, style = 'f') {
  const date = new Date(Number(seconds) * 1000);
  if (Number.isNaN(date.getTime())) return '';

  return style === 'R'
    ? formatRelativeTime(date)
    : date.toLocaleString(undefined, TIMESTAMP_FORMATS[style] ?? TIMESTAMP_FORMATS.f);
}

function simplifyDiscordTokens(value) {
  return value
    .replace(/<t:(-?\d+)(?::([tTdDfFR]))?>/g, (_, seconds, style) => formatDiscordTimestamp(seconds, style))
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/<@!?\d+>/g, '@user')
    .replace(/<@&\d+>/g, '@role')
    .replace(/<#\d+>/g, '#channel');
}

function renderLink(url, label = url) {
  if (!isSafePublicUrl(url)) return escapeHtml(label);
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function discordToHtml(value) {
  const tokens = [];
  const stash = html => `\u0000${tokens.push(html) - 1}\u0000`;

  const text = simplifyDiscordTokens(String(value).replace(/\u0000/g, ''))
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/```(?:[\w+-]+\n)?([\s\S]*?)```/g, (_, code) => stash(`<pre>${escapeHtml(code.replace(/^\n+|\n+$/g, ''))}</pre>`))
    .replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`))
    .replace(/\[([^\]\n]+)\]\(<?(https?:\/\/[^\s)>]+)>?\)/g, (_, label, url) => stash(renderLink(url, label)))
    .replace(/<(https?:\/\/[^\s>]+)>/g, (_, url) => stash(renderLink(url)))
    .replace(/https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'*_~]/g, url => stash(renderLink(url)));

  return escapeHtml(text)
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^-# (.+)$/gm, '<small>$1</small>')
    .replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^\s*[-*] (.+)$/gm, '&bull; $1')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/\|\|(.+?)\|\|/g, '$1')
    .replace(/(<\/(?:h1|h2|h3|blockquote)>)\n/g, '$1')
    .replace(/\n/g, '<br>')
    .replace(/\u0000(\d+)\u0000/g, (_, index) => tokens[Number(index)]);
}

function truncateText(value, maxLength) {
  if (value.length <= maxLength) return value;

  const cut = value.slice(0, maxLength);
  const boundary = cut.search(/\s+\S*$/);
  const trimmed = boundary > maxLength * 0.8 ? cut.slice(0, boundary) : cut;

  return `${trimmed.trimEnd()}\u2026`;
}

function formatUpdateTimestamp(value) {
  if (!value) return '';

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

function renderUpdateImages(images) {
  const urls = Array.isArray(images)
    ? images.filter(isSafePublicUrl).slice(0, CONFIG.updates.maxImages)
    : [];

  if (!urls.length) return '';

  const tags = urls
    .map(url => `<img class="update-image" src="${escapeHtml(url)}" alt="" loading="lazy">`)
    .join('');

  return `<div class="update-images">${tags}</div>`;
}

function renderUpdateCard(update) {
  const author = escapeHtml(update.author || CONFIG.defaultAuthor);
  const timestamp = escapeHtml(formatUpdateTimestamp(update.timestamp));
  const content = truncateText(String(update.content || ''), CONFIG.updates.maxLength);

  return `
    <li class="update-card">
      <div class="update-meta">${author}${timestamp ? ` &middot; ${timestamp}` : ''}</div>
      ${content ? discordToHtml(content) : ''}
      ${renderUpdateImages(update.images)}
    </li>
  `;
}

function renderUpdates(list, updates) {
  if (!list) return;

  const items = Array.isArray(updates)
    ? updates.filter(update => update && typeof update === 'object')
    : [];

  if (!items.length) {
    list.replaceChildren(createListItem('No recent updates available.'));
    return;
  }

  list.innerHTML = items.map(renderUpdateCard).join('');
}

function renderAllUpdates(updates) {
  CONFIG.updates.feeds.forEach(feed => {
    renderUpdates(document.getElementById(`${feed}-list`), updates?.[feed]);
  });
}

function initUpdateLists() {
  CONFIG.updates.feeds.forEach(feed => {
    const list = document.getElementById(`${feed}-list`);

    list?.addEventListener('error', event => {
      if (event.target instanceof HTMLImageElement) {
        event.target.remove();
      }
    }, true);
  });
}

function createListItem(text, className) {
  const item = document.createElement('li');
  item.textContent = text;
  if (className) item.className = className;
  return item;
}

function renderRules(data) {
  const rules = Array.isArray(data?.rules)
    ? data.rules.filter(rule => typeof rule === 'string' && rule.trim())
    : [];

  if (!rules.length) {
    elements.rulesList.replaceChildren(createListItem('No server rules configured.', 'server-rule'));
    return;
  }

  elements.rulesList.replaceChildren(...rules.map(rule => {
    return createListItem(rule, rule.startsWith('Title ') ? 'server-rule-section' : 'server-rule');
  }));
}

function createInfoItem(field) {
  const item = document.createElement('li');
  const label = document.createElement('strong');
  const value = String(field.value);

  label.textContent = `${field.label || field.name}: `;
  item.append(label);

  const href = /^https?:\/\//i.test(value) ? value : `https://${value}`;

  if (field.link && isSafePublicUrl(href)) {
    const link = document.createElement('a');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = value;
    item.append(link);
  } else {
    item.append(value);
  }

  return item;
}

function renderServerDetails(data) {
  if (!data) return;

  const serverName = typeof data.serverName === 'string' ? stripColorCodes(data.serverName) : '';

  if (serverName) {
    elements.serverName.textContent = serverName;
    document.title = `${serverName} Load Screen`;
  }

  const description = typeof data.serverDescription === 'string' ? stripColorCodes(data.serverDescription) : '';

  if (description) {
    elements.serverDescription.textContent = description;
    elements.serverDescription.hidden = false;
  }

  const fields = Array.isArray(data.info)
    ? data.info.filter(field => field && field.name && field.value !== undefined && field.value !== '')
    : [];

  if (fields.length) {
    elements.serverInfoList.replaceChildren(...fields.map(createInfoItem));
  }
}

function renderServerInfo() {
  const data = getLoadscreenData();

  renderRules(data);
  renderServerDetails(data);
  renderAllUpdates(data?.updates);
}

function setProgress(fraction) {
  const progress = Math.min(Math.max(Number(fraction) || 0, 0), 1);
  const percent = Math.round(progress * 100);
  elements.progressFill.style.width = `${percent}%`;
  elements.progressText.textContent = `Loading... ${percent}%`;
}

function initFiveMEvents() {
  const handlers = {
    loadProgress: data => setProgress(data.loadFraction),
    startInitFunctionOrder: () => {
      if (!elements.progressFill.style.width) elements.progressText.textContent = 'Loading...';
    },
    initFunctionInvoking: data => {
      if (!elements.progressFill.style.width && data.type) {
        elements.progressText.textContent = `Loading ${data.type}...`;
      }
    }
  };

  window.addEventListener('message', event => {
    const handler = handlers[event.data?.eventName];
    if (handler) handler(event.data);
  });
}

function initTabs() {
  const buttons = Array.from(document.querySelectorAll('.tab-btn'));
  const tabs = Array.from(document.querySelectorAll('.tab-content'));

  buttons.forEach(button => {
    button.addEventListener('click', () => {
      buttons.forEach(item => item.classList.toggle('active', item === button));
      tabs.forEach(tab => tab.classList.toggle('active', tab.id === button.dataset.tab));
    });
  });
}

initTabs();
initUpdateLists();
renderServerInfo();
initSlideshow();
initRadio();
initFiveMEvents();