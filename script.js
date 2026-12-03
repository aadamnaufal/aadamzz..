const state = {
  queue: [
    {
      id: 'demo1',
      title: 'Aura Ambient Dream',
      artist: 'Aura Sounds',
      artwork: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
      type: 'local',
      url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
    },
    {
      id: 'demo2',
      title: 'Midnight Sunset',
      artist: 'Lofi Creator',
      artwork: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
      type: 'local',
      url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3'
    },
    {
      id: 'demo3',
      title: 'Cosmic Journey',
      artist: 'Synthwave',
      artwork: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=80',
      type: 'local',
      url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3'
    }
  ],
  currentIndex: 0,
  isPlaying: false,
  isShuffle: false,
  repeatMode: 'off',
  searchInstances: [
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.ytocal.dev',
    'https://pipedapi.projectsegfau.lt',
    'https://piped.video'
  ]
};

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
  playbackStatus: document.getElementById('playbackStatus')
};

let ytPlayer = null;
let ytApiReady = false;
let ytProgressInterval = null;
let lyricsRequestId = 0;
let pendingYouTubePlay = false;
let failedYouTubeVideoId = null;

window.addEventListener('DOMContentLoaded', () => {
  loadFromLocalStorage();
  setupEventListeners();
  renderQueue();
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
  el.searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') performSearch();
  });

  el.ytLoadBtn.addEventListener('click', loadYouTubeTrack);
  el.ytUrlInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loadYouTubeTrack();
  });
  el.localUpload.addEventListener('click', () => el.localFile.click());
  el.localFile.addEventListener('change', handleLocalFilesUpload);

  el.clearQueue.addEventListener('click', () => {
    state.queue = [];
    state.currentIndex = 0;
    localStorage.removeItem('aura_queue');
    localStorage.removeItem('aura_index');
    renderQueue();
    stopPlayer();
  });

  el.likeBtn.addEventListener('click', () => {
    el.likeBtn.classList.toggle('liked');
    el.likeIcon.classList.toggle('fa-solid');
    el.likeIcon.classList.toggle('fa-regular');
  });

  // --- Lyrics & Sleep Timer Events ---
  el.lyricsBtn.addEventListener('click', () => {
    el.lyricsModal.classList.add('active');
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

async function fetchLyrics(trackTitle, artistName) {
  const cleanedTitle = cleanTrackTitle(trackTitle);
  const requestId = ++lyricsRequestId;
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
        const lyrics = trackMatch.plainLyrics || trackMatch.syncedLyrics;
        el.lyricsContent.innerHTML = `<div style="text-align: left; white-space: pre-wrap; font-family: var(--font-family);">${escapeHtml(lyrics)}</div>`;
        return;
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
  if (state.currentIndex === index) updateCurrentTrackDetails(track);
  el.youtubeStatus.textContent = '';
  renderQueue();
  saveToLocalStorage();
}

function updateCurrentTrackDetails(track) {
  el.title.textContent = track.title;
  el.artist.textContent = track.artist;
  el.islandTitle.textContent = track.title;
  el.islandArtist.textContent = track.artist;
  el.islandExpTitle.textContent = track.title;
  el.islandExpArtist.textContent = track.artist;
  el.albumArt.src = track.artwork;
  el.islandMiniArt.src = track.artwork;
  el.islandLargeArt.src = track.artwork;
}

// --- Playback Functions ---
async function loadTrack(index, play = true) {
  if (state.queue.length === 0) return;
  if (index < 0) index = state.queue.length - 1;
  if (index >= state.queue.length) index = 0;

  state.currentIndex = index;
  const track = state.queue[index];
  setPlayingState(false);
  el.playbackStatus.textContent = '';
  el.progress.value = 0;
  el.currentTime.textContent = '0:00';
  el.totalDuration.textContent = '0:00';
  updateCurrentTrackDetails({
    title: track.title || 'Unknown Title',
    artist: track.artist || 'Unknown Artist',
    artwork: track.artwork || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80'
  });
  const artUrl = track.artwork || (track.videoId ? `https://img.youtube.com/vi/${track.videoId}/hqdefault.jpg` : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80');
  el.albumArt.src = artUrl;
  el.islandMiniArt.src = artUrl;
  el.islandLargeArt.src = artUrl;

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
    setPlayingState(false);
    ytPlayer.unMute();
    ytPlayer.setVolume(100);
    if (play) {
      ytPlayer.loadVideoById(track.videoId);
    } else {
      ytPlayer.cueVideoById(track.videoId);
    }
    pendingYouTubePlay = false;
    el.youtubeStatus.textContent = '';
  } catch (error) {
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
  el.title.textContent = 'Pilih Lagu';
  el.artist.textContent = 'Jelajahi sumber musik di bawah';
  el.islandTitle.textContent = 'Aura Music';
  el.islandArtist.textContent = 'Siap memutar musik';
  el.islandExpTitle.textContent = 'Aura Music';
  el.islandExpArtist.textContent = 'Siap memutar musik';
  el.progress.value = 0;
  el.currentTime.textContent = '0:00';
  el.totalDuration.textContent = '0:00';
  el.playbackStatus.textContent = '';
  el.youtubeStatus.textContent = '';
}

function updateProgress() {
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

async function performSearch() {
  const query = el.searchInput.value.trim();
  if (!query) return;

  el.searchStatus.textContent = 'Mencari...';
  el.searchResults.innerHTML = '<p style="text-align:center; color:var(--text-secondary); padding:20px;">Mencari lagu online...</p>';

  let data = null;
  let successInstance = '';

  for (const instance of state.searchInstances) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`${instance}/search?q=${encodeURIComponent(query)}&filter=music`, {
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`Search endpoint returned HTTP ${response.status}`);
      if (response.ok) {
        const json = await response.json();
        if (json && json.items && json.items.length > 0) {
          data = json.items;
          successInstance = instance;
          break;
        }
      }
    } catch (error) {
      console.warn(`Music search endpoint failed (${instance}):`, error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (!data || data.length === 0) {
    el.searchStatus.textContent = 'Hasil Demostrasi';
    data = [
      {
        type: 'stream',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        title: `${query} - Official Remix (Aura HD)`,
        uploaderName: 'Aura Music Hub',
        thumbnail: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=100&auto=format&fit=crop&q=60'
      },
      {
        type: 'stream',
        url: 'https://youtu.be/9bZkp7q19f0',
        title: `${query} - Acoustic Cover`,
        uploaderName: 'Acoustic Sessions',
        thumbnail: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=100&auto=format&fit=crop&q=60'
      }
    ];
  } else {
    el.searchStatus.textContent = `Ditemukan via ${new URL(successInstance).hostname}`;
  }

  renderSearchResults(data);
}

function renderSearchResults(items) {
  el.searchResults.innerHTML = '';
  items.forEach(item => {
    if (item.type !== 'stream' && !item.url) return;
    const videoId = extractYouTubeId(item.url);
    if (!videoId) return;
    const track = {
      id: videoId + Math.random(),
      videoId: videoId,
      title: item.title || 'Unknown Track',
      artist: item.uploaderName || 'YouTube Artist',
      artwork: item.thumbnail || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      type: 'youtube',
      duration: item.duration
    };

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

    div.addEventListener('click', async () => {
      state.queue.push(track);
      const idx = state.queue.length - 1;
      loadTrack(idx, true);
      updateYouTubeMetadata(track, idx);
    });

    el.searchResults.appendChild(div);
  });
}

function onYouTubeIframeAPIReady() {
  try {
    ytPlayer = new YT.Player('youtube-player', {
      height: '220',
      width: '100%',
      playerVars: { playsinline: 1, controls: 1, rel: 0 },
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
          const track = state.queue[state.currentIndex];
          if (!track || track.type !== 'youtube') return;
          failedYouTubeVideoId = track.videoId;
          console.error('YouTube Player error:', event.data);
          setPlayingState(false);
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

  if (event.data === YT.PlayerState.PLAYING) {
    if (failedYouTubeVideoId === track.videoId) return;
    if (ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING) return;
    try {
      ytPlayer.unMute();
      ytPlayer.setVolume(100);
    } catch (error) {
      console.warn('Unable to set YouTube volume:', error);
    }
    setPlayingState(true);
    startYouTubeProgress();
  } else if (event.data === YT.PlayerState.PAUSED) {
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
  try {
    const savedQueue = localStorage.getItem('aura_queue');
    const savedIndex = localStorage.getItem('aura_index');
    if (savedQueue) {
      const parsed = JSON.parse(savedQueue);
      if (parsed && parsed.length > 0) {
        state.queue = parsed.filter(t => t.type !== 'local');
      }
    }
    if (savedIndex) {
      state.currentIndex = parseInt(savedIndex, 10) || 0;
    }
  } catch (error) {
    console.warn('Unable to restore saved playlist:', error);
  }

  if (!state.queue || state.queue.length === 0) {
    state.queue = [
      {
        id: 'demo1',
        title: 'Aura Ambient Dream',
        artist: 'Aura Sounds',
        artwork: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80',
        type: 'local',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3'
      },
      {
        id: 'demo2',
        title: 'Midnight Sunset',
        artist: 'Lofi Creator',
        artwork: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=80',
        type: 'local',
        url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3'
      }
    ];
    state.currentIndex = 0;
  }
}