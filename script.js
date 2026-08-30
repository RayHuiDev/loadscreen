const CONFIG = Object.freeze({
  radio: {
    name: 'Radio Phoenix',
    streamUrl: 'https://radio.nerdyjohnny.com:10000/radio.mp3',
    nowPlayingUrl: 'https://radio.nerdyjohnny.com/api/nowplaying/radio_phoenix',
    refreshMs: 15000,
    defaultVolume: 0.3,
    startDelayMs: 750
  },
  slideshow: {
    durationMs: 8000,
    preloadDelayMs: 500
  },
  updates: {
    maxLength: 750
  },
  fallbackArtwork: 'images/logo/logo.webp'
});

const elements = {
  audio: document.getElementById('bgMusic'),
  albumArt: document.getElementById('albumArt'),
  artist: document.getElementById('songArtist'),
  listeners: document.getElementById('listenerCount'),
  playPause: document.getElementById('playPauseBtn'),
  progressFill: document.querySelector('.progress-bar-fill'),
  progressText: document.querySelector('.progress-text'),
  slides: Array.from(document.querySelectorAll('.slide')),
  title: document.getElementById('songTitle'),
  volume: document.getElementById('volumeSlider')
};

let albumArtRequestId = 0;
let albumArtTrackKey = '';
let currentSlide = 0;
let latestRadioPlayedAt = 0;
let latestRadioRequestId = 0;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafePublicUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

async function fetchJson(url, timeoutMs = 6000) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function setAlbumArt(value) {
  if (!isSafePublicUrl(value)) return false;

  const url = new URL(value);

  if (url.protocol === 'http:') {
    url.protocol = 'https:';
  }

  if (elements.albumArt.src !== url.href) {
    elements.albumArt.src = url.href;
  }

  return true;
}

async function lookupAlbumArt(artist, title) {
  const trackKey = `${artist}|${title}`.toLowerCase();
  if (!title || trackKey === albumArtTrackKey) return;

  albumArtTrackKey = trackKey;
  elements.albumArt.src = CONFIG.fallbackArtwork;
  const requestId = ++albumArtRequestId;

  try {
    const term = encodeURIComponent(`${artist} ${title}`.trim());
    const url = `https://itunes.apple.com/search?term=${term}&media=music&entity=song&limit=1`;
    const data = await fetchJson(url);
    const artwork = data.results?.[0]?.artworkUrl100;

    if (requestId === albumArtRequestId && artwork) {
      setAlbumArt(artwork.replace('100x100', '300x300'));
    }
  } catch (error) {
    if (requestId === albumArtRequestId) {
      albumArtTrackKey = '';
    }

    console.warn(
      '[loadscreen] Album artwork unavailable:',
      error.message
    );
  }
}

async function updateRadioInfo() {
  const requestId = ++latestRadioRequestId;

  try {
    const apiUrl = new URL(CONFIG.radio.nowPlayingUrl);

    apiUrl.searchParams.set('_', Date.now().toString());

    const data = await fetchJson(apiUrl.href);

    if (requestId !== latestRadioRequestId) return;

    const nowPlaying = data?.now_playing;
    const song = nowPlaying?.song;

    if (!song) {
      throw new Error('No currently playing song found');
    }

    const playedAt = Number(nowPlaying.played_at || 0);

    if (
      playedAt &&
      latestRadioPlayedAt &&
      playedAt < latestRadioPlayedAt
    ) {
      console.warn(
        '[loadscreen] Ignored stale radio response:',
        playedAt
      );

      return;
    }

    if (playedAt) {
      latestRadioPlayedAt = Math.max(
        latestRadioPlayedAt,
        playedAt
      );
    }

    const title =
      song.title ||
      song.text ||
      'Unknown Track';

    const artist =
      song.artist ||
      'Unknown Artist';

    elements.title.textContent = title;
    elements.artist.textContent = artist;
    elements.listeners.textContent = String(
      data?.listeners?.current ??
      data?.listeners?.total ??
      0
    );

    if (setAlbumArt(song.art)) {
      albumArtRequestId++;
      albumArtTrackKey = '';
    } else {
      lookupAlbumArt(
        artist === 'Unknown Artist' ? '' : artist,
        title
      );
    }
  } catch (error) {
    if (requestId !== latestRadioRequestId) return;

    elements.title.textContent = CONFIG.radio.name;
    elements.artist.textContent = 'Metadata unavailable';
    elements.listeners.textContent = '0';
    elements.albumArt.src = CONFIG.fallbackArtwork;

    console.warn(
      '[loadscreen] Radio metadata unavailable:',
      error.message
    );
  }
}

function updatePlayButton() {
  const isPlaying = !elements.audio.paused;
  elements.playPause.textContent = isPlaying ? '\u275A\u275A' : '\u25B6';
  elements.playPause.setAttribute('aria-label', isPlaying ? 'Pause Radio Phoenix' : 'Play Radio Phoenix');
}

async function startAudio() {
  try {
    await elements.audio.play();
  } catch (_) {
  }
}

function initRadio() {
  elements.audio.src = CONFIG.radio.streamUrl;
  elements.audio.volume = CONFIG.radio.defaultVolume;
  elements.volume.value = String(Math.round(CONFIG.radio.defaultVolume * 100));

  elements.audio.addEventListener('play', updatePlayButton);
  elements.audio.addEventListener('pause', updatePlayButton);
  elements.albumArt.addEventListener('error', () => {
    const fallbackUrl = new URL(
      CONFIG.fallbackArtwork,
      window.location.href
    ).href;

    if (elements.albumArt.src !== fallbackUrl) {
      elements.albumArt.src = fallbackUrl;
    }
  });

  elements.playPause.addEventListener('click', async () => {
    if (elements.audio.paused) {
      await startAudio();
    } else {
      elements.audio.pause();
    }
  });

  elements.volume.addEventListener('input', () => {
    elements.audio.volume = Number(elements.volume.value) / 100;
  });

  updatePlayButton();

  setTimeout(() => {
    startAudio();
    updateRadioInfo();
    setInterval(updateRadioInfo, CONFIG.radio.refreshMs);
  }, CONFIG.radio.startDelayMs);
}

function loadSlide(slide) {
  if (!slide.style.backgroundImage) {
    slide.style.backgroundImage = `url('${slide.dataset.background}')`;
  }
}

function createAutomaticSlides() {
  const imagePaths = window.nuiHandoverData?.loadscreen?.images;

  if (!Array.isArray(imagePaths) || !imagePaths.length) {
    return;
  }

  const existingSlides = Array.from(document.querySelectorAll('.slide'));
  const container =
    document.querySelector('#slideshow') ||
    existingSlides[0]?.parentElement;

  if (!container) {
    console.warn('[loadscreen] Slideshow container not found.');
    return;
  }

  existingSlides.forEach(slide => slide.remove());

  elements.slides = imagePaths.map(imagePath => {
    const slide = document.createElement('div');
    slide.className = 'slide';
    slide.dataset.background = imagePath;
    container.appendChild(slide);
    return slide;
  });
}

function initSlideshow() {
  createAutomaticSlides();

  if (!elements.slides.length) {
    console.warn('[loadscreen] No slideshow images found.');
    return;
  }

  document.documentElement.style.setProperty(
    '--slide-duration',
    `${CONFIG.slideshow.durationMs}ms`
  );

  loadSlide(elements.slides[0]);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      elements.slides[0].classList.add('active');
    });
  });

  setTimeout(() => {
    elements.slides.slice(1).forEach((slide, index) => {
      setTimeout(() => loadSlide(slide), index * 150);
    });
  }, CONFIG.slideshow.preloadDelayMs);

  setInterval(() => {
    elements.slides[currentSlide].classList.remove('active');

    currentSlide =
      (currentSlide + 1) % elements.slides.length;

    loadSlide(elements.slides[currentSlide]);
    elements.slides[currentSlide].classList.add('active');
  }, CONFIG.slideshow.durationMs);
}

function discordToHtml(value) {
  let text = escapeHtml(value).replace(/\u001b\[[0-9;]*m/g, '');

  text = text.replace(/```(?:\w+)?\n([\s\S]*?)```/g, '<pre>$1</pre>');
  text = text.replace(/^### (.*)$/gm, '<h3>$1</h3>');
  text = text.replace(/^## (.*)$/gm, '<h2>$1</h2>');
  text = text.replace(/^# (.*)$/gm, '<h1>$1</h1>');
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
  text = text.replace(/__(.*?)__/g, '<u>$1</u>');
  text = text.replace(/~~(.*?)~~/g, '<s>$1</s>');

  return text.replace(/\n/g, '<br>');
}

function renderUpdates(updates) {
  const list = document.getElementById('updates-list');
  const latest = Array.isArray(updates) ? updates : [];

  if (!latest.length) {
    list.innerHTML = '<li>No recent updates available.</li>';
    return;
  }

  list.innerHTML = latest.map(update => {
    const rawContent = String(update.content || '');
    const content = rawContent.length > CONFIG.updates.maxLength
      ? `${rawContent.substring(0, CONFIG.updates.maxLength)}\n\n...`
      : rawContent;
    const author = escapeHtml(update.author || 'Phoenix Protocol');
    const timestamp = update.timestamp ? new Date(update.timestamp).toLocaleString() : '';

    return `
      <li class="update-card">
        <div class="update-meta">${author}${timestamp ? ` &middot; ${timestamp}` : ''}</div>
        ${discordToHtml(content)}
      </li>
    `;
  }).join('');
}

function renderServerInfo() {
  const data = window.nuiHandoverData?.loadscreen;
  const rulesList = document.getElementById('server-rules-list');
  const rules = Array.isArray(data?.rules)
    ? data.rules.filter(rule => typeof rule === 'string' && rule.trim())
    : [];

  rulesList.replaceChildren(...(rules.length ? rules : ['No server rules configured.']).map(rule => {
    const item = document.createElement('li');
    item.textContent = rule;
    item.className = rule.startsWith('Title ') ? 'server-rule-section' : 'server-rule';
    return item;
  }));

  if (!data) {
    renderUpdates([]);
    return;
  }

  renderUpdates(data.updates);

  if (data.serverName) {
    document.querySelector('.server-name').textContent = data.serverName;
    document.title = `${data.serverName} Load Screen`;
  }

  const description = document.getElementById('server-description');
  if (data.serverDescription) {
    description.textContent = data.serverDescription;
    description.hidden = false;
  }

  const infoList = document.getElementById('server-info-list');
  const fields = Array.isArray(data.info) ? data.info : [];

  if (fields.length) {
    infoList.replaceChildren(...fields.map(field => {
      const item = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = `${field.name}: `;
      item.appendChild(name);

      if (field.link && isSafePublicUrl(field.value)) {
        const link = document.createElement('a');
        link.href = field.value;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = field.value;
        item.appendChild(link);
      } else {
        item.appendChild(document.createTextNode(field.value));
      }

      return item;
    }));
  }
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
initSlideshow();
initRadio();
initFiveMEvents();
renderServerInfo();
