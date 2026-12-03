const state = {
  queue: [],
  currentIndex: 0,
  isPlaying: false,
  isShuffle: false,
  repeatMode: 'off'
};

const DEFAULT_ARTWORK = 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80';
const YOUTUBE_API_KEY = 'AIzaSyAQpqbp09qMVf6u1azZUStmUZY857Ulzos';
const GOOGLE_CLIENT_ID = '302899928357-pa32fvkk0n8qsiercjvnfaguutc694fa.apps.googleusercontent.com';
const el = {
  audio: document.getElementById('audioElement'),
  playPause: document.getElementById('playPauseBtn'),
  playPauseIcon: document.getElementById('playPauseIcon'),
  prev: document.getElementById('prevBtn'),
  next: document.getElementById('nextBtn'),
  shuffle: document.getElementById('shuffleBtn'),
  repeat: document.getElementById('repeatBtn'),
  progress: document.getElementById('progressBar'),
  currentTime: document.getElementById('currentTime'),
  totalDuration: document.getElementById('totalDuration'),
  albumArt: document.getElementById('mainAlbumArt'),
  ambientBlob1: document.getElementById('ambientBlob1'),
  ambientBlob2: document.getElementById('ambientBlob2'),
  title: document.getElementById('mainTrackTitle'),
  artist: document.getElementById('mainTrackArtist'),
  playerCard: document.getElementById('playerCard'),
  likeBtn: document.getElementById('likeBtn'),
  likeIcon: document.getElementById('likeIcon'),
  island: document.getElementById('dynamicIsland'),
  islandMiniArt: document.getElementById('islandMiniArt'),
  islandTitle: document.getElementById('islandTitle'),
  islandArtist: document.getElementById('islandArtist'),
  equalizer: document.getElementById('equalizer'),
  islandMiniPlay: document.getElementById('islandMiniPlayBtn'),
  islandMiniPlayIcon: document.getElementById('islandMiniPlayIcon'),
  islandClose: document.getElementById('islandCloseBtn'),
  islandLargeArt: document.getElementById('islandLargeArt'),
  islandExpTitle: document.getElementById('islandExpTitle'),
  islandExpArtist: document.getElementById('islandExpArtist'),
  islandPrev: document.getElementById('islandPrevBtn'),
  islandPlayPause: document.getElementById('islandPlayPauseBtn'),
  islandPlayPauseIcon: document.getElementById('islandPlayPauseIcon'),
  islandNext: document.getElementById('islandNextBtn'),
  tabs: document.querySelectorAll('.tab-btn'),
  contents: document.querySelectorAll('.tab-content'),
  searchInput: document.getElementById('searchInput'),
  searchBtn: document.getElementById('searchBtn'),
  searchStatus: document.getElementById('searchStatus'),
  searchResults: document.getElementById('searchResultsList'),
  ytUrlInput: document.getElementById('ytUrlInput'),
  ytLoadBtn: document.getElementById('ytLoadBtn'),
  localUpload: document.getElementById('localUploadBox'),
  localFile: document.getElementById('localFileInput'),
  queueList: document.getElementById('playlistQueueList'),
  clearQueue: document.getElementById('clearQueueBtn'),
  installBtn: document.getElementById('installAppBtn'),
  lyricsBtn: document.getElementById('lyricsBtn'),
  lyricsModal: document.getElementById('lyricsModal'),
  lyricsClose: document.getElementById('lyricsCloseBtn'),
  lyricsContent: document.getElementById('lyricsContent'),
  sleepTimerBtn: document.getElementById('sleepTimerBtn'),
  sleepTimerModal: document.getElementById('sleepTimerModal'),
  sleepTimerClose: document.getElementById('sleepTimerCloseBtn'),
  sleepTimerStatus: document.getElementById('sleepTimerStatus'),
  timerOptionBtns: document.querySelectorAll('.timer-option-btn'),
  youtubeStatus: document.getElementById('youtubeStatus'),
  playbackStatus: document.getElementById('playbackStatus'),
  ytConnect: document.getElementById('ytConnectBtn'),
  ytDisconnect: document.getElementById('ytDisconnectBtn'),
  ytAccountName: document.getElementById('ytAccountName'),
  ytAccountStatus: document.getElementById('ytAccountStatus'),
  ytAccountAvatar: document.getElementById('ytAccountAvatar'),
  ytAccountAvatarPlaceholder: document.getElementById('ytAccountAvatarPlaceholder'),
  ytPlaylistsStatus: document.getElementById('ytPlaylistsStatus'),
  ytPlaylistsList: document.getElementById('ytPlaylistsList'),
  ytLikedStatus: document.getElementById('ytLikedStatus'),
  ytLikedList: document.getElementById('ytLikedList')
};

let ytPlayer = null;
let ytApiReady = false;
let ytProgressInterval = null;
let lyricsRequestId = 0;
let activeSyncedLyrics = [];
let activeSyncedLyricIndex = -1;
let pendingYouTubePlay = false;
let failedYouTubeVideoId = null;
let ambientColorRequestId = 0;
let currentAmbientArtwork = '';
let mediaSessionHandlersInitialized = false;
let catalogRequestId = 0;
let audiusHost = '';
let ytAccessToken = null;
let googleTokenClient = null;
let ytTokenExpiryTimer = null;
let ytAccountRequestId = 0;

window.addEventListener('DOMContentLoaded', () => {
  loadFromLocalStorage();
  setupEventListeners();
  renderQueue();
  initializeGoogleTokenClient();
  let savedYouTubeToken = null;
  try {
    savedYouTubeToken = sessionStorage.getItem('aadamzz_yt_token');
  } catch (error) {
    console.warn('Unable to restore the YouTube session token:', error);
  }
  if (savedYouTubeToken) {
    handleGoogleTokenResponse({ access_token: savedYouTubeToken });
  } else {
    loadTrendingTracks();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch((error) => {
      console.warn('Service worker registration failed:', error);
    });
  }
  if (state.queue.length > 0) {
    loadTrack(state.currentIndex, false);
  }
});

let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  el.installBtn.style.display = 'flex';
});

el.installBtn.addEventListener('click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      el.installBtn.style.display = 'none';
    }
    deferredPrompt = null;
  }
});

function setupEventListeners() {
  el.tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      el.tabs.forEach(b => b.classList.remove('active'));
      el.contents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const targetTab = document.getElementById(btn.getAttribute('data-tab'));
      if (targetTab) targetTab.classList.add('active');
    });
  });

  el.ytConnect.addEventListener('click', connectYouTubeAccount);
  el.ytDisconnect.addEventListener('click', () => disconnectYouTubeAccount());

  el.playPause.addEventListener('click', togglePlayPause);
  el.islandMiniPlay.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePlayPause();
  });
  el.islandPlayPause.addEventListener('click', togglePlayPause);

  el.prev.addEventListener('click', playPrevious);
  el.islandPrev.addEventListener('click', playPrevious);

  el.next.addEventListener('click', playNext);
  el.islandNext.addEventListener('click', playNext);

  el.shuffle.addEventListener('click', toggleShuffle);
  el.repeat.addEventListener('click', toggleRepeat);

  el.progress.addEventListener('input', (e) => {
    const track = state.queue[state.currentIndex];
    if (track && track.type === 'youtube') {
      if (ytPlayer && typeof ytPlayer.seekTo === 'function' && typeof ytPlayer.getDuration === 'function') {
        const duration = ytPlayer.getDuration();
        const time = (e.target.value / 100) * duration;
        if (Number.isFinite(time) && duration > 0) {
          try {
            ytPlayer.seekTo(time, true);
          } catch (error) {
            console.warn('Unable to seek YouTube playback:', error);
          }
        }
      }
    } else {
      const time = (e.target.value / 100) * el.audio.duration;
      if (Number.isFinite(time)) {
        el.audio.currentTime = time;
      }
    }
  });

  el.audio.addEventListener('timeupdate', updateProgress);
  el.audio.addEventListener('ended', handleTrackEnded);
  el.audio.addEventListener('error', () => {
    if (state.queue[state.currentIndex]?.type !== 'youtube') {
      setPlayingState(false);
      el.playbackStatus.textContent = 'File audio gagal dimuat atau formatnya tidak didukung.';
    }
  });

  el.island.addEventListener('click', () => {
    if (!el.island.classList.contains('expanded')) {
      el.island.classList.add('expanded');
    }
  });

  el.islandClose.addEventListener('click', (e) => {
    e.stopPropagation();
    el.island.classList.remove('expanded');
  });

  el.searchBtn.addEventListener('click', performSearch);
  el.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') performSearch();
  });

  el.ytLoadBtn.addEventListener('click', loadYouTubeTrack);
  el.ytUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loadYouTubeTrack();
  });
  el.localUpload.addEventListener('click', () => el.localFile.click());
  el.localFile.addEventListener('change', handleLocalFilesUpload);

  el.clearQueue.addEventListener('click', () => {
    stopPlayer();
    state.queue.forEach((track) => {
      if (track.type === 'local' && typeof track.url === 'string' && track.url.startsWith('blob:')) {
        URL.revokeObjectURL(track.url);
      }
    });
    state.queue = [];
    state.currentIndex = 0;
    localStorage.removeItem('aura_queue');
    localStorage.removeItem('aura_index');
    renderQueue();
  });

  el.likeBtn.addEventListener('click', () => {
    el.likeBtn.classList.toggle('liked');
    el.likeIcon.classList.toggle('fa-solid');
    el.likeIcon.classList.toggle('fa-regular');
  });

  // --- Lyrics & Sleep Timer Events ---
  el.lyricsBtn.addEventListener('click', () => {
    el.lyricsModal.classList.add('active');
    activeSyncedLyrics = [];
    activeSyncedLyricIndex = -1;
    const track = state.queue[state.currentIndex];
    if (track) {
      if (track.type === 'youtube' && track.title.startsWith('Memuat')) {
        el.lyricsContent.innerHTML = '<p class="lyrics-loading">Menunggu judul lagu dari YouTube...</p>';
        fetchYouTubeMetadata(track.videoId).then((metadata) => {
          if (state.queue[state.currentIndex] !== track) return;
          track.title = metadata.title;
          track.artist = metadata.artist;
          track.artwork = metadata.artwork;
          updateCurrentTrackDetails(track);
          renderQueue();
          saveToLocalStorage();
          fetchLyrics(track.title, track.artist);
        }).catch((error) => {
          console.error('Unable to get track title for lyrics:', error);
          el.lyricsContent.innerHTML = '<p style="color:var(--text-secondary); padding:30px;">Judul lagu gagal dimuat dari YouTube.</p>';
        });
      } else {
        fetchLyrics(track.title, track.artist);
      }
    } else {
      activeSyncedLyrics = [];
      activeSyncedLyricIndex = -1;
      el.lyricsContent.innerHTML = '<p style="color:var(--text-secondary); padding:30px;">Pilih lagu terlebih dahulu untuk melihat lirik.</p>';
    }
  });

  el.lyricsClose.addEventListener('click', () => {
    el.lyricsModal.classList.remove('active');
  });

  el.lyricsModal.addEventListener('click', (e) => {
    if (e.target === el.lyricsModal) el.lyricsModal.classList.remove('active');
  });

  el.sleepTimerBtn.addEventListener('click', () => {
    el.sleepTimerModal.classList.add('active');
  });

  el.sleepTimerClose.addEventListener('click', () => {
    el.sleepTimerModal.classList.remove('active');
  });

  el.sleepTimerModal.addEventListener('click', (e) => {
    if (e.target === el.sleepTimerModal) el.sleepTimerModal.classList.remove('active');
  });

  el.timerOptionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const minutes = parseInt(btn.getAttribute('data-minutes'), 10);
      setSleepTimer(minutes);
    });
  });
}

// --- Auto Lyrics Helpers ---
function cleanTrackTitle(title) {
  if (!title) return '';
  return title
    .replace(/\s*[\[(][^)\]]*(?:official|lyrics?|music video|audio|visualizer|mv|hd|hq|4k)[^)\]]*[\])]/gi, ' ')
    .replace(/\b(?:official(?:\s+(?:music\s+)?video)?|lyrics?|audio|visualizer|hq|hd|4k|mv)\b/gi, ' ')
    .replace(/[|–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSyncedLyrics(syncedLyrics) {
  const timestampPattern = /\[(\d{2,}):(\d{2})(?:\.(\d{2,3}))?\]/g;
  const lines = [];
  for (const rawLine of syncedLyrics.split(/\r?\n/)) {
    const timestamps = [...rawLine.matchAll(timestampPattern)];
    const text = rawLine.replace(timestampPattern, '').trim();
    if (!text || timestamps.length === 0) continue;

    for (const timestamp of timestamps) {
      const minutes = Number(timestamp[1]);
      const seconds = Number(timestamp[2]);
      const fraction = timestamp[3] ? Number(`0.${timestamp[3]}`) : 0;
      lines.push({ time: minutes * 60 + seconds + fraction, text });
    }
  }
  return lines.sort((first, second) => first.time - second.time);
}

function getCurrentPlaybackTime() {
  const track = state.queue[state.currentIndex];
  if (track && track.type === 'youtube' && ytPlayer && typeof ytPlayer.getCurrentTime === 'function') {
    try {
      const currentTime = ytPlayer.getCurrentTime();
      if (Number.isFinite(currentTime)) return currentTime;
    } catch (error) {
      console.warn('Unable to read YouTube time for synced lyrics:', error);
    }
  }
  return Number.isFinite(el.audio.currentTime) ? el.audio.currentTime : 0;
}

function updateSyncedLyrics(currentTime = getCurrentPlaybackTime()) {
  if (!Number.isFinite(currentTime)
    || activeSyncedLyrics.length === 0
    || !el.lyricsModal.classList.contains('active')) return;
  let activeIndex = -1;
  for (let index = 0; index < activeSyncedLyrics.length; index += 1) {
    if (activeSyncedLyrics[index].time > currentTime) break;
    activeIndex = index;
  }
  if (activeIndex === activeSyncedLyricIndex) return;

  const lyricElements = el.lyricsContent.querySelectorAll('.synced-lyric-line');
  lyricElements.forEach((element, index) => {
    element.classList.toggle('active', index === activeIndex);
  });
  activeSyncedLyricIndex = activeIndex;
  const activeElement = lyricElements[activeIndex];
  if (activeElement) activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function fetchLyrics(trackTitle, artistName) {
  const cleanedTitle = cleanTrackTitle(trackTitle);
  const requestId = ++lyricsRequestId;
  activeSyncedLyrics = [];
  activeSyncedLyricIndex = -1;
  if (!cleanedTitle) {
    el.lyricsContent.innerHTML = '<p style="color:var(--text-secondary); padding:30px;">Judul lagu tidak tersedia untuk mencari lirik.</p>';
    return;
  }
  el.lyricsContent.innerHTML = '<p class="lyrics-loading">Mencari lirik otomatis...</p>';

  try {
    const query = [cleanedTitle, artistName].filter(Boolean).join(' ');
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error(`LRCLIB returned HTTP ${res.status}`);

    const data = await res.json();
    if (requestId !== lyricsRequestId) return;
    if (Array.isArray(data) && data.length > 0) {
      const cleanTitleLower = cleanedTitle.toLowerCase();
      const trackMatch = data.find((track) =>
        (track.plainLyrics || track.syncedLyrics) &&
        cleanTrackTitle(track.trackName).toLowerCase() === cleanTitleLower
      ) || data.find((track) => track.plainLyrics || track.syncedLyrics);
      if (trackMatch) {
        if (trackMatch.syncedLyrics) {
          activeSyncedLyrics = parseSyncedLyrics(trackMatch.syncedLyrics);
          if (activeSyncedLyrics.length > 0) {
            el.lyricsContent.innerHTML = `<div class="synced-lyrics">${activeSyncedLyrics.map((line) => `<p class="synced-lyric-line">${escapeHtml(line.text)}</p>`).join('')}</div>`;
            updateSyncedLyrics();
            return;
          }
        }
        const lyrics = (trackMatch.plainLyrics || '').trim();
        if (lyrics) {
          el.lyricsContent.innerHTML = `<div class="plain-lyrics">${escapeHtml(lyrics)}</div>`;
          return;
        }
      }
    }
    el.lyricsContent.innerHTML = '<p style="color:var(--text-secondary); padding:30px;">Lirik belum tersedia untuk lagu ini.</p>';
  } catch (error) {
    if (requestId !== lyricsRequestId) return;
    console.error('Unable to fetch lyrics:', error);
    el.lyricsContent.innerHTML = '<p style="color:var(--text-secondary); padding:30px;">Lirik gagal dimuat. Periksa koneksi internet lalu coba lagi.</p>';
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// --- Sleep Timer Logic ---
let sleepTimerInterval = null;
let sleepTimerRemaining = 0;

function setSleepTimer(minutes) {
  clearInterval(sleepTimerInterval);
  if (minutes <= 0) {
    sleepTimerInterval = null;
    sleepTimerRemaining = 0;
    el.sleepTimerStatus.textContent = 'Sleep timer dimatikan.';
    setTimeout(() => {
      el.sleepTimerModal.classList.remove('active');
      el.sleepTimerStatus.textContent = '';
    }, 1000);
    return;
  }

  sleepTimerRemaining = minutes * 60;
  el.sleepTimerStatus.textContent = `Timer aktif: ${minutes} menit tersisa.`;

  sleepTimerInterval = setInterval(() => {
    sleepTimerRemaining--;
    if (sleepTimerRemaining <= 0) {
      clearInterval(sleepTimerInterval);
      sleepTimerInterval = null;
      sleepTimerRemaining = 0;
      stopPlayer();
      el.islandTitle.textContent = 'Sleep Timer Selesai';
      el.islandArtist.textContent = 'Musik dihentikan otomatis';
      el.island.classList.add('expanded');
      el.sleepTimerStatus.textContent = 'Timer selesai! Musik dihentikan.';
    } else {
      const mins = Math.floor(sleepTimerRemaining / 60);
      const secs = sleepTimerRemaining % 60;
      el.sleepTimerStatus.textContent = `Timer aktif: ${mins}m ${secs < 10 ? '0' : ''}${secs}s tersisa.`;
    }
  }, 1000);

  setTimeout(() => {
    el.sleepTimerModal.classList.remove('active');
  }, 1200);
}

// --- YouTube ID Extractor ---
function extractYouTubeId(url) {
  if (!url) return '';
  const value = url.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;

  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      videoId = parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] || '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : '';
  } catch (error) {
    return '';
  }
}

async function fetchYouTubeMetadata(videoId) {
  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
  try {
    const response = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(videoUrl)}`);
    if (!response.ok) throw new Error(`noembed returned HTTP ${response.status}`);
    const data = await response.json();
    if (!data.title) throw new Error('noembed response did not contain a title');
    return {
      title: data.title,
      artist: data.author_name || 'YouTube Music',
      artwork: data.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    };
  } catch (error) {
    console.warn('Unable to fetch YouTube metadata from noembed:', error);
    try {
      const response = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl)}&format=json`);
      if (!response.ok) throw new Error(`YouTube oEmbed returned HTTP ${response.status}`);
      const data = await response.json();
      if (!data.title) throw new Error('YouTube oEmbed response did not contain a title');
      return {
        title: data.title,
        artist: data.author_name || 'YouTube Music',
        artwork: data.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      };
    } catch (fallbackError) {
      console.error('Unable to fetch YouTube metadata:', fallbackError);
      throw fallbackError;
    }
  }
}

async function updateYouTubeMetadata(track, index) {
  let metadata;
  try {
    metadata = await fetchYouTubeMetadata(track.videoId);
  } catch (error) {
    if (state.queue[index] !== track) return;
    track.title = `Video (${track.videoId})`;
    track.artist = 'YouTube Music';
    if (state.currentIndex === index && state.queue[index] === track) {
      updateCurrentTrackDetails(track);
      if (el.lyricsModal.classList.contains('active')) fetchLyrics(track.title, track.artist);
    }
    el.youtubeStatus.textContent = 'Judul/artis gagal dimuat dari noembed. Pemutaran tetap dapat dicoba.';
    renderQueue();
    saveToLocalStorage();
    return;
  }

  if (state.queue[index] !== track) return;
  track.title = metadata.title;
  track.artist = metadata.artist;
  track.artwork = metadata.artwork;
  if (state.currentIndex === index) {
    updateCurrentTrackDetails(track);
    if (el.lyricsModal.classList.contains('active')) fetchLyrics(track.title, track.artist);
  }
  el.youtubeStatus.textContent = '';
  renderQueue();
  saveToLocalStorage();
}

function updateCurrentTrackDetails(track) {
  const title = track.title || 'Unknown Title';
  const artist = track.artist || 'Unknown Artist';
  const artwork = track.artwork || DEFAULT_ARTWORK;
  el.title.textContent = title;
  el.artist.textContent = artist;
  el.islandTitle.textContent = title;
  el.islandArtist.textContent = artist;
  el.islandExpTitle.textContent = title;
  el.islandExpArtist.textContent = artist;
  setImageSource(el.albumArt, track.artwork);
  setImageSource(el.islandMiniArt, track.artwork);
  setImageSource(el.islandLargeArt, track.artwork);
  updateMediaSessionMetadata({ ...track, title, artist, artwork });
  updateAmbientColor(artwork);
}

function updateMediaSessionMetadata(track) {
  if (!navigator.mediaSession) return;

  if (typeof MediaMetadata !== 'undefined') {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: 'Aadamzz',
        artwork: track.artwork ? [{ src: track.artwork }] : []
      });
    } catch (error) {
      console.warn('Unable to update MediaSession metadata:', error);
    }
  }

  if (mediaSessionHandlersInitialized || typeof navigator.mediaSession.setActionHandler !== 'function') return;
  const handlers = {
    play: () => {
      if (!state.isPlaying) el.playPause.click();
    },
    pause: () => {
      if (state.isPlaying) el.playPause.click();
    },
    previoustrack: () => el.prev.click(),
    nexttrack: () => el.next.click()
  };
  for (const [action, handler] of Object.entries(handlers)) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch (error) {
      console.warn(`MediaSession action "${action}" is unavailable:`, error);
    }
  }
  mediaSessionHandlersInitialized = true;
}

function applyDefaultAmbientColors() {
  el.ambientBlob1.style.backgroundColor = 'rgba(99, 102, 241, 0.45)';
  el.ambientBlob2.style.backgroundColor = 'rgba(236, 72, 153, 0.35)';
}

function updateAmbientColor(artworkUrl) {
  if (artworkUrl === currentAmbientArtwork) return;
  currentAmbientArtwork = artworkUrl;
  const requestId = ++ambientColorRequestId;
  const image = new Image();
  image.crossOrigin = 'Anonymous';
  image.onload = () => {
    if (requestId !== ambientColorRequestId) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas 2D context is unavailable');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Map();

      for (let index = 0; index < pixels.length; index += 4) {
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const alpha = pixels[index + 3];
        const brightness = (red + green + blue) / 3;
        if (alpha < 160 || brightness < 25 || brightness > 240) continue;
        const color = [red, green, blue].map((channel) => Math.min(255, Math.round(channel / 32) * 32));
        const key = color.join(',');
        colors.set(key, (colors.get(key) || 0) + 1);
      }

      const dominantColor = [...colors.entries()].sort((first, second) => second[1] - first[1])[0];
      if (!dominantColor) {
        applyDefaultAmbientColors();
        return;
      }
      const [red, green, blue] = dominantColor[0].split(',').map(Number);
      el.ambientBlob1.style.backgroundColor = `rgba(${red}, ${green}, ${blue}, 0.45)`;
      el.ambientBlob2.style.backgroundColor = `rgba(${255 - red}, ${255 - green}, ${255 - blue}, 0.35)`;
    } catch (error) {
      console.warn('Unable to extract album artwork color; using theme colors:', error);
      applyDefaultAmbientColors();
    }
  };
  image.onerror = () => {
    if (requestId !== ambientColorRequestId) return;
    console.warn('Album artwork is unavailable for ambient color extraction; using theme colors.');
    applyDefaultAmbientColors();
  };
  image.src = artworkUrl || DEFAULT_ARTWORK;
}

// --- Playback Functions ---
async function loadTrack(index, play = true) {
  if (state.queue.length === 0) return;
  if (index < 0) index = state.queue.length - 1;
  if (index >= state.queue.length) index = 0;

  state.currentIndex = index;
  const track = state.queue[index];
  activeSyncedLyrics = [];
  activeSyncedLyricIndex = -1;
  setPlayingState(false);
  el.playbackStatus.textContent = '';
  el.progress.value = 0;
  el.currentTime.textContent = '0:00';
  el.totalDuration.textContent = '0:00';
  updateCurrentTrackDetails({
    title: track.title || 'Unknown Title',
    artist: track.artist || 'Unknown Artist',
    artwork: track.artwork || (track.videoId ? `https://img.youtube.com/vi/${track.videoId}/hqdefault.jpg` : DEFAULT_ARTWORK)
  });
  if (el.lyricsModal.classList.contains('active')
    && track.title
    && !track.title.startsWith('Memuat')) {
    fetchLyrics(track.title, track.artist);
  }

  const ytContainer = document.getElementById('youtube-player-container');

  if (track.type === 'youtube') {
    pendingYouTubePlay = play;
    failedYouTubeVideoId = null;
    el.audio.pause();
    stopYouTubeProgress();
    el.audio.currentTime = 0;
    ytContainer.classList.add('active');
    if (ytApiReady && ytPlayer) {
      playYouTubeInPlayer(track, play);
    } else {
      setPlayingState(false);
      el.youtubeStatus.textContent = 'Memuat YouTube Player...';
    }
  } else {
    pendingYouTubePlay = false;
    failedYouTubeVideoId = null;
    stopYouTubeProgress();
    ytContainer.classList.remove('active');
    if (ytPlayer && typeof ytPlayer.stopVideo === 'function') {
      try {
        ytPlayer.stopVideo();
      } catch (error) {
        console.warn('Unable to stop YouTube playback:', error);
      }
    }
    el.audio.src = track.url;
    el.audio.volume = 1;
    el.audio.muted = false;
    el.audio.load();
    if (play) {
      playAudioTrack(track);
    } else {
      setPlayingState(false);
    }
  }

  renderQueue();
  saveToLocalStorage();
}

async function playAudioTrack(track) {
  el.audio.volume = 1;
  el.audio.muted = false;
  try {
    await el.audio.play();
    if (state.queue[state.currentIndex] === track) {
      setPlayingState(true);
      el.playbackStatus.textContent = '';
    }
  } catch (error) {
    if (state.queue[state.currentIndex] !== track) return;
    console.error('Unable to play audio:', error);
    setPlayingState(false);
    el.playbackStatus.textContent = 'Audio tidak dapat diputar. Periksa format file atau izin pemutaran browser.';
  }
}

function playYouTubeInPlayer(track, play) {
  if (!ytApiReady || !ytPlayer || typeof ytPlayer.loadVideoById !== 'function') {
    pendingYouTubePlay = play;
    el.youtubeStatus.textContent = 'YouTube Player belum siap. Tunggu sebentar lalu tekan Putar lagi.';
    return;
  }
  try {
    failedYouTubeVideoId = null;
    pendingYouTubePlay = play;
    setPlayingState(false);
    ytPlayer.unMute();
    ytPlayer.setVolume(100);
    if (play) {
      ytPlayer.loadVideoById(track.videoId);
    } else {
      ytPlayer.cueVideoById(track.videoId);
    }
    el.youtubeStatus.textContent = '';
  } catch (error) {
    pendingYouTubePlay = false;
    console.error('Unable to load YouTube video:', error);
    el.youtubeStatus.textContent = 'YouTube gagal memuat video ini. Coba tautan lain atau muat ulang halaman.';
    setPlayingState(false);
  }
}

function startYouTubeProgress() {
  clearInterval(ytProgressInterval);
  ytProgressInterval = setInterval(() => {
    if (state.isPlaying && ytPlayer && typeof ytPlayer.getCurrentTime === 'function' && typeof ytPlayer.getDuration === 'function') {
      try {
        const current = ytPlayer.getCurrentTime();
        const duration = ytPlayer.getDuration();
        if (Number.isFinite(current)) updateSyncedLyrics(current);
        if (Number.isFinite(current) && Number.isFinite(duration) && duration > 0) {
          const progressPercent = (current / duration) * 100;
          el.progress.value = progressPercent;
          el.currentTime.textContent = formatTime(current);
          el.totalDuration.textContent = formatTime(duration);
        }
      } catch (error) {
        console.warn('Unable to update YouTube playback progress:', error);
        stopYouTubeProgress();
      }
    }
  }, 500);
}

function stopYouTubeProgress() {
  clearInterval(ytProgressInterval);
}

function togglePlayPause() {
  if (state.queue.length === 0) {
    loadTrack(0, true);
    return;
  }
  const track = state.queue[state.currentIndex] || state.queue[0];

  if (track && track.type === 'youtube') {
    if (!ytApiReady || !ytPlayer) {
      pendingYouTubePlay = true;
      el.youtubeStatus.textContent = 'Memuat YouTube Player...';
      return;
    }
    try {
      failedYouTubeVideoId = null;
      el.youtubeStatus.textContent = '';
      ytPlayer.unMute();
      ytPlayer.setVolume(100);
      if (ytPlayer.getPlayerState() === YT.PlayerState.PLAYING) {
        ytPlayer.pauseVideo();
        setPlayingState(false);
        stopYouTubeProgress();
      } else {
        ytPlayer.playVideo();
        setPlayingState(true);
        startYouTubeProgress();
      }
    } catch (error) {
      console.error('Unable to control YouTube playback:', error);
      el.youtubeStatus.textContent = 'Kontrol YouTube gagal. Coba muat ulang halaman.';
      setPlayingState(false);
    }
  } else if (track) {
    if (el.audio.paused) {
      playAudioTrack(track);
    } else {
      el.audio.pause();
      setPlayingState(false);
    }
  }
}

function setPlayingState(isPlaying) {
  state.isPlaying = isPlaying;
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch (error) {
      console.warn('Unable to update MediaSession playback state:', error);
    }
  }
  if (isPlaying) {
    el.playPauseIcon.className = 'fa-solid fa-pause';
    el.islandMiniPlayIcon.className = 'fa-solid fa-pause';
    el.islandPlayPauseIcon.className = 'fa-solid fa-pause';
    el.equalizer.classList.remove('paused');
    el.playerCard.classList.add('playing');
    el.islandMiniArt.classList.add('spinning');
  } else {
    el.playPauseIcon.className = 'fa-solid fa-play';
    el.islandMiniPlayIcon.className = 'fa-solid fa-play';
    el.islandPlayPauseIcon.className = 'fa-solid fa-play';
    el.equalizer.classList.add('paused');
    el.playerCard.classList.remove('playing');
    el.islandMiniArt.classList.remove('spinning');
  }
}

function stopPlayer() {
  pendingYouTubePlay = false;
  el.audio.pause();
  el.audio.currentTime = 0;
  stopYouTubeProgress();
  if (ytPlayer && typeof ytPlayer.stopVideo === 'function') {
    try {
      ytPlayer.stopVideo();
    } catch (error) {
      console.warn('Unable to stop YouTube playback:', error);
    }
  }
  const ytContainer = document.getElementById('youtube-player-container');
  ytContainer.classList.remove('active');
  setPlayingState(false);
  activeSyncedLyrics = [];
  activeSyncedLyricIndex = -1;
  el.title.textContent = 'Pilih Lagu';
  el.artist.textContent = 'Jelajahi sumber musik di bawah';
  el.islandTitle.textContent = 'Aadamzz';
  el.islandArtist.textContent = 'Siap memutar musik';
  el.islandExpTitle.textContent = 'Aadamzz';
  el.islandExpArtist.textContent = 'Siap memutar musik';
  setImageSource(el.albumArt, DEFAULT_ARTWORK);
  setImageSource(el.islandMiniArt, DEFAULT_ARTWORK);
  setImageSource(el.islandLargeArt, DEFAULT_ARTWORK);
  updateMediaSessionMetadata({ title: 'Aadamzz', artist: 'Siap memutar musik', artwork: DEFAULT_ARTWORK });
  updateAmbientColor(DEFAULT_ARTWORK);
  el.progress.value = 0;
  el.currentTime.textContent = '0:00';
  el.totalDuration.textContent = '0:00';
  el.playbackStatus.textContent = '';
  el.youtubeStatus.textContent = '';
}

function updateProgress() {
  updateSyncedLyrics();
  if (!Number.isFinite(el.audio.duration) || el.audio.duration <= 0) return;
  const progressPercent = (el.audio.currentTime / el.audio.duration) * 100;
  el.progress.value = progressPercent;
  el.currentTime.textContent = formatTime(el.audio.currentTime);
  el.totalDuration.textContent = formatTime(el.audio.duration);
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function playNext() {
  if (state.queue.length === 0) return;
  if (state.isShuffle) {
    let nextIdx = Math.floor(Math.random() * state.queue.length);
    loadTrack(nextIdx, true);
  } else {
    loadTrack(state.currentIndex + 1, true);
  }
}

function playPrevious() {
  if (state.queue.length === 0) return;
  loadTrack(state.currentIndex - 1, true);
}

function toggleShuffle() {
  state.isShuffle = !state.isShuffle;
  el.shuffle.classList.toggle('active', state.isShuffle);
}

function toggleRepeat() {
  if (state.repeatMode === 'off') {
    state.repeatMode = 'all';
    el.repeat.classList.add('active');
    el.repeat.innerHTML = '<i class="fa-solid fa-repeat"></i>';
  } else if (state.repeatMode === 'all') {
    state.repeatMode = 'one';
    el.repeat.classList.add('active');
    el.repeat.innerHTML = '<i class="fa-solid fa-repeat-1"></i>';
  } else {
    state.repeatMode = 'off';
    el.repeat.classList.remove('active');
    el.repeat.innerHTML = '<i class="fa-solid fa-repeat"></i>';
  }
}

function handleTrackEnded() {
  stopYouTubeProgress();
  if (state.repeatMode === 'one') {
    loadTrack(state.currentIndex, true);
  } else if (state.isShuffle || state.currentIndex < state.queue.length - 1 || state.repeatMode === 'all') {
    playNext();
  } else {
    setPlayingState(false);
  }
}

function renderSearchMessage(message) {
  el.searchResults.innerHTML = `<p style="text-align:center; color:var(--text-secondary); padding:20px;">${escapeHtml(message)}</p>`;
}

function initializeGoogleTokenClient() {
  if (googleTokenClient) return true;
  if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === 'TEMPEL_GOOGLE_CLIENT_ID_DISINI') return false;
  if (!window.google || !window.google.accounts || !window.google.accounts.oauth2) return false;

  try {
    googleTokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/youtube.readonly',
      callback: handleGoogleTokenResponse,
      error_callback: handleGoogleTokenError
    });
    return true;
  } catch (error) {
    console.error('Unable to initialize Google Identity Services:', error);
    el.ytAccountStatus.textContent = 'Login Google gagal disiapkan. Periksa Client ID OAuth.';
    return false;
  }
}

function connectYouTubeAccount() {
  if (window.location.protocol === 'file:') {
    el.ytAccountStatus.textContent = 'Login Google memerlukan alamat HTTPS atau localhost, bukan file://.';
    return;
  }
  if (!GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID === 'TEMPEL_GOOGLE_CLIENT_ID_DISINI') {
    el.ytAccountStatus.textContent = 'Tambahkan Google OAuth Client ID pada konstanta GOOGLE_CLIENT_ID di script.js.';
    return;
  }
  if (!initializeGoogleTokenClient()) {
    el.ytAccountStatus.textContent = 'SDK Google belum siap. Tunggu sebentar lalu coba lagi.';
    return;
  }

  el.ytConnect.disabled = true;
  el.ytAccountStatus.textContent = 'Membuka login Google...';
  try {
    googleTokenClient.requestAccessToken({ prompt: 'consent' });
  } catch (error) {
    el.ytConnect.disabled = false;
    console.error('Unable to request YouTube authorization:', error);
    el.ytAccountStatus.textContent = 'Jendela login Google gagal dibuka. Periksa pengaturan popup browser.';
  }
}

function handleGoogleTokenResponse(response) {
  el.ytConnect.disabled = false;
  if (!response || response.error || !response.access_token) {
    const reason = response && response.error_description
      ? response.error_description
      : 'Google tidak memberikan token akses.';
    el.ytAccountStatus.textContent = `Login YouTube gagal: ${reason}`;
    return;
  }

  ytAccessToken = response.access_token;
  try {
    sessionStorage.setItem('aadamzz_yt_token', ytAccessToken);
  } catch (error) {
    console.warn('Unable to persist the YouTube session token:', error);
  }
  clearTimeout(ytTokenExpiryTimer);
  const expiresIn = Number(response.expires_in);
  if (Number.isFinite(expiresIn) && expiresIn > 0) {
    ytTokenExpiryTimer = setTimeout(() => {
      if (ytAccessToken === response.access_token) {
        disconnectYouTubeAccount(false, 'Sesi YouTube berakhir. Hubungkan kembali akun Anda.');
      }
    }, Math.min(expiresIn * 1000, 2147483647));
  }

  el.ytConnect.hidden = true;
  el.ytDisconnect.hidden = false;
  el.ytAccountName.textContent = 'Akun YouTube terhubung';
  el.ytAccountStatus.textContent = 'Mengambil playlist dan video yang disukai...';
  loadYouTubeAccountData(response.access_token);

  const query = el.searchInput.value.trim();
  const requestId = ++catalogRequestId;
  loadMusicCatalog(query || 'top hits indonesia', requestId, !query);
}

function handleGoogleTokenError(error) {
  el.ytConnect.disabled = false;
  const description = error && error.message
    ? error.message
    : 'Pastikan popup login Google diizinkan.';
  el.ytAccountStatus.textContent = `Login Google gagal: ${description}`;
}

function disconnectYouTubeAccount(revokeToken = true, statusMessage = 'Akun YouTube terputus.') {
  const tokenToRevoke = ytAccessToken;
  ytAccessToken = null;
  try {
    sessionStorage.removeItem('aadamzz_yt_token');
  } catch (error) {
    console.warn('Unable to clear the saved YouTube session token:', error);
  }
  ytAccountRequestId += 1;
  clearTimeout(ytTokenExpiryTimer);
  ytTokenExpiryTimer = null;
  el.ytConnect.disabled = false;
  el.ytConnect.hidden = false;
  el.ytDisconnect.hidden = true;
  el.ytAccountName.textContent = 'Belum terhubung';
  el.ytAccountStatus.textContent = statusMessage;
  el.ytAccountAvatar.removeAttribute('src');
  el.ytAccountAvatar.hidden = true;
  el.ytAccountAvatarPlaceholder.hidden = false;
  el.ytPlaylistsStatus.textContent = 'Perlu login';
  el.ytLikedStatus.textContent = 'Perlu login';
  renderAccountEmpty(el.ytPlaylistsList, 'Playlist akan muncul setelah akun terhubung.');
  renderAccountEmpty(el.ytLikedList, 'Video yang disukai akan muncul setelah akun terhubung.');

  if (revokeToken && tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
    try {
      window.google.accounts.oauth2.revoke(tokenToRevoke, (response) => {
        if (response && response.error) {
          console.warn('Google token revocation was not confirmed.');
        }
      });
    } catch (error) {
      console.warn('Unable to revoke the Google access token:', error);
    }
  }
}

async function fetchYouTubeApi(resource, parameters, accessToken = ytAccessToken) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${resource}`);
  Object.entries(parameters).forEach(([name, value]) => {
    url.searchParams.set(name, value);
  });
  const headers = {};
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  } else if (YOUTUBE_API_KEY) {
    url.searchParams.set('key', YOUTUBE_API_KEY);
  } else {
    throw new Error('YouTube Data API key is not configured.');
  }
  const response = await fetch(url.toString(), { headers });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error && data.error.message
      ? data.error.message
      : `YouTube Data API mengembalikan HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function youtubeArtwork(snippet) {
  if (snippet && snippet.artwork) return snippet.artwork;
  const thumbnails = (snippet && snippet.thumbnails) || {};
  return (thumbnails.maxres && thumbnails.maxres.url)
    || (thumbnails.high && thumbnails.high.url)
    || (thumbnails.medium && thumbnails.medium.url)
    || (thumbnails.default && thumbnails.default.url)
    || DEFAULT_ARTWORK;
}

function createYouTubeTrack(videoId, snippet = {}) {
  if (typeof videoId !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null;
  return {
    id: `youtube:${videoId}`,
    title: snippet.title || 'Video YouTube',
    artist: snippet.artist || snippet.videoOwnerChannelTitle || snippet.channelTitle || 'YouTube',
    artwork: youtubeArtwork(snippet),
    type: 'youtube',
    videoId
  };
}

function normalizeYouTubeSearchResult(item) {
  const snippet = item && item.snippet;
  if (typeof snippet?.channelTitle === 'string' && snippet.channelTitle.toLowerCase().includes('vevo')) {
    return null;
  }
  return createYouTubeTrack(item && item.id && item.id.videoId, snippet);
}

async function fetchYouTubeCatalog(term, accessToken) {
  const data = await fetchYouTubeApi('search', {
    part: 'snippet',
    type: 'video',
    videoCategoryId: '10',
    videoEmbeddable: 'true',
    maxResults: '20',
    q: /\blyrics\b/i.test(term) ? term : `${term} lyrics`
  }, accessToken);
  return Array.isArray(data.items)
    ? data.items.map(normalizeYouTubeSearchResult).filter(Boolean)
    : [];
}

async function getAudiusHost() {
  if (audiusHost) return audiusHost;
  const fallbackHost = 'https://discoveryprovider.audius.co';
  try {
    const response = await fetch('https://api.audius.co', {
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) {
      throw new Error(`Audius host discovery returned HTTP ${response.status}`);
    }
    const data = await response.json();
    const discoveredHost = Array.isArray(data.data) ? data.data[0] : '';
    if (typeof discoveredHost !== 'string' || !/^https:\/\//i.test(discoveredHost)) {
      throw new Error('Audius host discovery returned no valid server.');
    }
    audiusHost = new URL(discoveredHost).origin;
    return audiusHost;
  } catch (error) {
    console.warn('Audius host discovery failed; using the public fallback host:', error);
    return fallbackHost;
  }
}

function createAudiusTrack(item, host) {
  if (!item || item.id === undefined || item.id === null) return null;
  return {
    id: `audius:${item.id}`,
    title: item.title || 'Unknown Title',
    artist: item.user?.name || 'Unknown Artist',
    artwork: item.artwork?.['480x480'] || item.artwork?.['150x150'] || DEFAULT_ARTWORK,
    type: 'audius',
    audiusId: String(item.id),
    url: `${host}/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=Aadamzz`
  };
}

async function fetchAudiusCatalog(term, isTrending) {
  const host = await getAudiusHost();
  const endpoint = isTrending
    ? `${host}/v1/tracks/trending?app_name=Aadamzz&limit=25`
    : `${host}/v1/tracks/search?query=${encodeURIComponent(term)}&app_name=Aadamzz&limit=25`;
  const response = await fetch(endpoint, { headers: { Accept: 'application/json' } });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || `Audius API returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  if (!data || !Array.isArray(data.data)) {
    throw new Error('Audius API returned an invalid track list.');
  }
  return data.data.map((item) => createAudiusTrack(item, host)).filter(Boolean);
}

function renderAccountEmpty(container, message) {
  const empty = document.createElement('p');
  empty.className = 'account-empty';
  empty.textContent = message;
  container.replaceChildren(empty);
}

function createAccountListButton(title, subtitle, artwork, iconClass, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'account-list-item';
  if (artwork) {
    const image = document.createElement('img');
    image.alt = '';
    setImageSource(image, artwork);
    button.appendChild(image);
  } else {
    const icon = document.createElement('span');
    icon.className = 'account-list-item-icon';
    const iconElement = document.createElement('i');
    iconElement.className = iconClass;
    icon.appendChild(iconElement);
    button.appendChild(icon);
  }

  const info = document.createElement('span');
  info.className = 'account-list-item-info';
  const titleElement = document.createElement('strong');
  titleElement.textContent = title;
  const subtitleElement = document.createElement('span');
  subtitleElement.textContent = subtitle;
  info.append(titleElement, subtitleElement);
  button.appendChild(info);

  const action = document.createElement('i');
  action.className = 'fa-solid fa-play account-list-item-action';
  button.appendChild(action);
  button.addEventListener('click', onClick);
  return button;
}

function renderYouTubePlaylists(playlists) {
  el.ytPlaylistsList.innerHTML = '';
  if (!playlists.length) {
    renderAccountEmpty(el.ytPlaylistsList, 'Tidak ada playlist yang tersedia pada akun ini.');
    return;
  }

  playlists.forEach((playlist) => {
    const snippet = playlist.snippet || {};
    const count = playlist.contentDetails && Number(playlist.contentDetails.itemCount);
    const button = createAccountListButton(
      snippet.title || 'Playlist YouTube',
      `${Number.isFinite(count) ? count : 0} video · Ketuk untuk memutar`,
      youtubeArtwork(snippet),
      '',
      () => playYouTubePlaylist(playlist, button)
    );
    el.ytPlaylistsList.appendChild(button);
  });
}

function renderYouTubeLikedVideos(videos) {
  el.ytLikedList.innerHTML = '';
  const tracks = videos.map((video) => createYouTubeTrack(video.id, video.snippet)).filter(Boolean);
  if (!tracks.length) {
    renderAccountEmpty(el.ytLikedList, 'Belum ada video yang disukai atau daftar tidak tersedia.');
    return;
  }

  tracks.forEach((track) => {
    const button = createAccountListButton(
      track.title,
      track.artist,
      track.artwork,
      '',
      () => enqueueYouTubeTracks([track])
    );
    el.ytLikedList.appendChild(button);
  });
}

function accountErrorText(error) {
  return error && typeof error.message === 'string'
    ? error.message
    : 'Permintaan YouTube gagal. Coba lagi.';
}

async function loadYouTubeAccountData(accessToken) {
  const requestId = ++ytAccountRequestId;
  el.ytPlaylistsStatus.textContent = 'Memuat...';
  el.ytLikedStatus.textContent = 'Memuat...';
  const results = await Promise.allSettled([
    fetchYouTubeApi('channels', { part: 'snippet', mine: 'true', maxResults: '1' }, accessToken),
    fetchYouTubeApi('playlists', { part: 'snippet,contentDetails', mine: 'true', maxResults: '25' }, accessToken),
    fetchYouTubeApi('videos', { part: 'snippet', myRating: 'like', maxResults: '50' }, accessToken)
  ]);
  if (requestId !== ytAccountRequestId || ytAccessToken !== accessToken) return;

  const authorizationFailure = results.find((result) =>
    result.status === 'rejected' && result.reason && result.reason.status === 401
  );
  if (authorizationFailure) {
    disconnectYouTubeAccount(false, 'Sesi YouTube berakhir. Hubungkan kembali akun Anda.');
    return;
  }

  const [channelResult, playlistResult, likedResult] = results;
  if (channelResult.status === 'fulfilled') {
    const channel = channelResult.value.items && channelResult.value.items[0];
    if (channel && channel.snippet) {
      el.ytAccountName.textContent = channel.snippet.title || 'Akun YouTube terhubung';
      const avatar = channel.snippet.thumbnails
        && ((channel.snippet.thumbnails.default && channel.snippet.thumbnails.default.url)
          || (channel.snippet.thumbnails.medium && channel.snippet.thumbnails.medium.url));
      if (avatar) {
        el.ytAccountAvatar.src = avatar;
        el.ytAccountAvatar.hidden = false;
        el.ytAccountAvatarPlaceholder.hidden = true;
      }
    }
  }

  if (playlistResult.status === 'fulfilled') {
    const playlists = Array.isArray(playlistResult.value.items) ? playlistResult.value.items : [];
    renderYouTubePlaylists(playlists);
    el.ytPlaylistsStatus.textContent = `${playlists.length} playlist`;
  } else {
    renderAccountEmpty(el.ytPlaylistsList, accountErrorText(playlistResult.reason));
    el.ytPlaylistsStatus.textContent = 'Gagal dimuat';
  }

  if (likedResult.status === 'fulfilled') {
    const videos = Array.isArray(likedResult.value.items)
      ? likedResult.value.items.filter((item) => item && item.snippet && item.snippet.categoryId === '10')
      : [];
    renderYouTubeLikedVideos(videos);
    el.ytLikedStatus.textContent = `${videos.length} video`;
  } else {
    renderAccountEmpty(el.ytLikedList, accountErrorText(likedResult.reason));
    el.ytLikedStatus.textContent = 'Gagal dimuat';
  }

  el.ytAccountStatus.textContent = 'Terhubung dengan akun YouTube Anda.';
}

async function fetchYouTubePlaylistTracks(playlistId, accessToken) {
  const tracks = [];
  let pageToken = '';
  do {
    if (ytAccessToken !== accessToken) throw new DOMException('Akun YouTube terputus.', 'AbortError');
    const parameters = {
      part: 'snippet,contentDetails',
      playlistId,
      maxResults: '50'
    };
    if (pageToken) parameters.pageToken = pageToken;
    const page = await fetchYouTubeApi('playlistItems', parameters, accessToken);
    const videoIds = (Array.isArray(page.items) ? page.items : [])
      .map((item) => (item.contentDetails && item.contentDetails.videoId)
        || (item.snippet && item.snippet.resourceId && item.snippet.resourceId.videoId))
      .filter((videoId) => typeof videoId === 'string' && /^[A-Za-z0-9_-]{11}$/.test(videoId));
    if (videoIds.length) {
      const details = await fetchYouTubeApi('videos', {
        part: 'snippet',
        id: [...new Set(videoIds)].join(','),
        maxResults: '50'
      }, accessToken);
      if (ytAccessToken !== accessToken) throw new DOMException('Akun YouTube terputus.', 'AbortError');
      for (const video of Array.isArray(details.items) ? details.items : []) {
        if (!video.snippet || video.snippet.categoryId !== '10') continue;
        const track = createYouTubeTrack(video.id, video.snippet);
        if (track) tracks.push(track);
      }
    }
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return tracks;
}

async function playYouTubePlaylist(playlist, button) {
  if (!ytAccessToken) return;
  const accessToken = ytAccessToken;
  const originalLabel = button.querySelector('.account-list-item-info span').textContent;
  button.disabled = true;
  button.querySelector('.account-list-item-info span').textContent = 'Memuat playlist...';
  try {
    const tracks = await fetchYouTubePlaylistTracks(playlist.id, accessToken);
    if (ytAccessToken !== accessToken) return;
    if (!tracks.length) {
      el.ytPlaylistsStatus.textContent = 'Playlist tidak memiliki video yang dapat diputar.';
      return;
    }
    enqueueYouTubeTracks(tracks);
    el.ytPlaylistsStatus.textContent = `${tracks.length} video ditambahkan ke antrean.`;
  } catch (error) {
    if (ytAccessToken !== accessToken) return;
    if (error.status === 401) {
      disconnectYouTubeAccount(false, 'Sesi YouTube berakhir. Hubungkan kembali akun Anda.');
    } else {
      console.error('Unable to load YouTube playlist:', error);
      el.ytPlaylistsStatus.textContent = `Playlist gagal dimuat: ${accountErrorText(error)}`;
    }
  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.querySelector('.account-list-item-info span').textContent = originalLabel;
    }
  }
}

function enqueueYouTubeTracks(tracks) {
  const validTracks = tracks
    .map((track) => createYouTubeTrack(track.videoId, track))
    .filter(Boolean);
  if (!validTracks.length) return;

  const firstIndex = state.queue.length;
  state.queue.push(...validTracks);
  loadTrack(firstIndex, true);
  el.searchStatus.textContent = 'Memutar video YouTube penuh';
}

async function loadMusicCatalog(query, requestId, isTrending) {
  const term = query || 'top hits indonesia';
  el.searchStatus.textContent = isTrending ? 'Memuat lagu populer...' : 'Mencari lagu...';
  renderSearchMessage(isTrending ? 'Memuat lagu populer...' : 'Mencari lagu...');

  const accessToken = ytAccessToken;
  try {
    const tracks = accessToken
      ? await fetchYouTubeCatalog(term, accessToken)
      : await fetchAudiusCatalog(term, isTrending);
    if (requestId !== catalogRequestId || ytAccessToken !== accessToken) return;
    if (tracks.length) {
      const source = accessToken ? 'YouTube' : 'Audius';
      el.searchStatus.textContent = `${source} ${isTrending ? 'hits populer' : 'hasil pencarian'}`;
      renderSearchResults(tracks);
    } else {
      el.searchStatus.textContent = 'Tidak ada lagu ditemukan';
      renderSearchMessage('Tidak ada lagu yang cocok. Coba kata kunci lain.');
    }
  } catch (error) {
    if (requestId !== catalogRequestId) return;
    if (error.status === 401 && ytAccessToken) {
      disconnectYouTubeAccount(false, 'Sesi YouTube berakhir. Hubungkan kembali akun Anda.');
    }
    console.error('Music catalog request failed:', error);
    el.searchStatus.textContent = 'Katalog musik tidak tersedia';
    renderSearchMessage(`Lagu gagal dimuat: ${accountErrorText(error)}`);
  }
}

function loadTrendingTracks() {
  const requestId = ++catalogRequestId;
  return loadMusicCatalog('top hits indonesia', requestId, true);
}

function performSearch() {
  const query = el.searchInput.value.trim();
  if (!query) return;
  const requestId = ++catalogRequestId;
  return loadMusicCatalog(query, requestId, false);
}

function renderSearchResults(tracks) {
  el.searchResults.innerHTML = '';
  tracks.forEach((track) => {
    const div = document.createElement('div');
    div.className = 'track-item';
    div.innerHTML = `
      <img src="${escapeHtml(track.artwork)}" alt="Cover" class="track-item-img">
      <div class="track-item-info">
        <h5>${escapeHtml(track.title)}</h5>
        <p>${escapeHtml(track.artist)}</p>
      </div>
      <button class="track-item-action" title="Putar"><i class="fa-solid fa-play"></i></button>
    `;
    setImageSource(div.querySelector('.track-item-img'), track.artwork);

    div.addEventListener('click', () => {
      if (track.type === 'youtube') {
        enqueueYouTubeTracks([track]);
      } else if (track.type === 'audius') {
        const trackIndex = state.queue.length;
        state.queue.push(track);
        saveToLocalStorage();
        renderQueue();
        loadTrack(trackIndex, true);
        el.searchStatus.textContent = 'Memutar lagu penuh via Audius';
      }
    });

    el.searchResults.appendChild(div);
  });
}

function setImageSource(image, source) {
  image.onerror = () => {
    image.onerror = null;
    image.src = DEFAULT_ARTWORK;
  };
  image.src = source || DEFAULT_ARTWORK;
}

function onYouTubeIframeAPIReady() {
  try {
    ytPlayer = new YT.Player('youtube-player', {
      height: '220',
      width: '100%',
      playerVars: {
        playsinline: 1,
        controls: 1,
        rel: 0,
        origin: window.location.origin,
        enablejsapi: 1
      },
      events: {
        onReady: () => {
          ytApiReady = true;
          ytPlayer.unMute();
          ytPlayer.setVolume(100);
          const track = state.queue[state.currentIndex];
          if (track && track.type === 'youtube') {
            playYouTubeInPlayer(track, pendingYouTubePlay);
          } else {
            el.youtubeStatus.textContent = '';
          }
        },
        onStateChange: onYTStateChange,
        onError: (event) => {
          const index = state.currentIndex;
          const track = state.queue[index];
          if (!track || track.type !== 'youtube') return;
          const loadedVideoId = ytPlayer && ytPlayer.getVideoData
            ? ytPlayer.getVideoData().video_id
            : '';
          if (loadedVideoId && loadedVideoId !== track.videoId) return;
          pendingYouTubePlay = false;
          failedYouTubeVideoId = track.videoId;
          console.error('YouTube Player error:', event.data);
          setPlayingState(false);
          el.searchStatus.textContent = 'Video musik YouTube tidak dapat diputar.';
          el.youtubeStatus.textContent = 'YouTube tidak dapat memutar video ini. Periksa tautan atau coba video lain.';
        }
      }
    });
  } catch (error) {
    console.error('Unable to initialize YouTube Player:', error);
    el.youtubeStatus.textContent = 'YouTube Player gagal dimulai. Coba muat ulang halaman.';
  }
}

function onYTStateChange(event) {
  const track = state.queue[state.currentIndex];
  if (!track || track.type !== 'youtube') return;
  const loadedVideoId = ytPlayer && ytPlayer.getVideoData
    ? ytPlayer.getVideoData().video_id
    : '';
  if (loadedVideoId && loadedVideoId !== track.videoId) return;

  if (event.data === YT.PlayerState.CUED) {
    if (pendingYouTubePlay || state.isPlaying) {
      pendingYouTubePlay = false;
      try {
        ytPlayer.unMute();
        ytPlayer.setVolume(100);
        ytPlayer.playVideo();
      } catch (error) {
        console.error('Unable to start cued YouTube playback:', error);
        el.youtubeStatus.textContent = 'YouTube gagal memulai pemutaran. Coba tekan Putar lagi.';
        setPlayingState(false);
      }
    }
  } else if (event.data === YT.PlayerState.PLAYING) {
    pendingYouTubePlay = false;
    if (failedYouTubeVideoId === track.videoId) return;
    if (ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING) return;
    try {
      ytPlayer.unMute();
      ytPlayer.setVolume(100);
    } catch (error) {
      console.warn('Unable to set YouTube volume:', error);
    }
    setPlayingState(true);
    el.searchStatus.textContent = 'Memutar lagu penuh via YouTube';
    startYouTubeProgress();
  } else if (event.data === YT.PlayerState.PAUSED) {
    pendingYouTubePlay = false;
    setPlayingState(false);
    stopYouTubeProgress();
  } else if (event.data === YT.PlayerState.ENDED) {
    handleTrackEnded();
  }
}

async function loadYouTubeTrack() {
  const url = el.ytUrlInput.value.trim();
  if (!url) {
    el.youtubeStatus.textContent = 'Tempel tautan YouTube terlebih dahulu.';
    return;
  }

  const videoId = extractYouTubeId(url);
  if (!videoId) {
    el.youtubeStatus.textContent = 'URL YouTube tidak valid. Gunakan tautan youtube.com atau youtu.be.';
    return;
  }

  const track = {
    id: videoId + Date.now(),
    videoId: videoId,
    title: 'Memuat judul...',
    artist: 'YouTube Music',
    artwork: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    type: 'youtube'
  };

  state.queue.push(track);
  const trackIndex = state.queue.length - 1;
  loadTrack(trackIndex, true);
  el.ytUrlInput.value = '';
  updateYouTubeMetadata(track, trackIndex);
}

function handleLocalFilesUpload(e) {
  const files = e.target.files;
  if (!files || files.length === 0) return;

  Array.from(files).forEach(file => {
    const fileUrl = URL.createObjectURL(file);
    const track = {
      id: file.name + Date.now(),
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: 'File Lokal',
      artwork: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100&auto=format&fit=crop&q=60',
      type: 'local',
      url: fileUrl
    };
    state.queue.push(track);
  });

  loadTrack(state.queue.length - files.length, true);
}

function renderQueue() {
  el.queueList.innerHTML = '';
  if (state.queue.length === 0) {
    el.queueList.innerHTML = '<p style="text-align:center; color:var(--text-secondary); padding:20px; font-size:13px;">Antrean kosong</p>';
    return;
  }

  state.queue.forEach((track, index) => {
    const div = document.createElement('div');
    div.className = `track-item ${index === state.currentIndex ? 'active' : ''}`;
    div.innerHTML = `
      <img src="${escapeHtml(track.artwork)}" alt="Cover" class="track-item-img">
      <div class="track-item-info">
        <h5>${escapeHtml(track.title)}</h5>
        <p>${escapeHtml(track.artist)}</p>
      </div>
      <button class="track-item-action remove-btn" title="Hapus"><i class="fa-solid fa-xmark"></i></button>
    `;
    setImageSource(div.querySelector('.track-item-img'), track.artwork);

    div.addEventListener('click', (e) => {
      if (e.target.closest('.remove-btn')) {
        e.stopPropagation();
        removeTrack(index);
        return;
      }
      loadTrack(index, true);
    });

    el.queueList.appendChild(div);
  });
}

function removeTrack(index) {
  const removedTrack = state.queue[index];
  if (!removedTrack) return;
  const wasCurrentTrack = index === state.currentIndex;
  const wasPlaying = state.isPlaying;
  if (removedTrack.type === 'local' && removedTrack.url && removedTrack.url.startsWith('blob:')) {
    URL.revokeObjectURL(removedTrack.url);
  }
  state.queue.splice(index, 1);
  if (state.queue.length === 0) {
    state.currentIndex = 0;
    stopPlayer();
  } else if (wasCurrentTrack) {
    state.currentIndex = Math.min(index, state.queue.length - 1);
    loadTrack(state.currentIndex, wasPlaying);
    return;
  } else if (index < state.currentIndex) {
    state.currentIndex--;
  }
  saveToLocalStorage();
  renderQueue();
}

function saveToLocalStorage() {
  const queueToSave = state.queue.map(t => ({
    ...t,
    url: t.type === 'local' ? null : t.url
  }));
  localStorage.setItem('aura_queue', JSON.stringify(queueToSave));
  localStorage.setItem('aura_index', state.currentIndex);
}

function loadFromLocalStorage() {
  state.queue = [];
  state.currentIndex = 0;
  try {
    const savedQueue = localStorage.getItem('aura_queue');
    const savedIndex = localStorage.getItem('aura_index');
    if (savedQueue) {
      const parsed = JSON.parse(savedQueue);
      if (Array.isArray(parsed)) {
        state.queue = parsed
          .filter((track) => track && (
            (track.type === 'youtube'
              && typeof track.videoId === 'string'
              && /^[A-Za-z0-9_-]{11}$/.test(track.videoId))
            || (track.type === 'audius'
              && typeof track.url === 'string'
              && /^https:\/\//i.test(track.url))
          ))
          .map((track) => {
            const savedTrack = { ...track };
            delete savedTrack.sourceType;
            delete savedTrack.candidateVideoIds;
            return savedTrack;
          });
      }
    }
    if (savedIndex) {
      state.currentIndex = parseInt(savedIndex, 10) || 0;
    }
  } catch (error) {
    console.warn('Unable to restore saved playlist:', error);
  }

  state.currentIndex = state.queue.length
    ? Math.max(0, Math.min(state.currentIndex, state.queue.length - 1))
    : 0;
}