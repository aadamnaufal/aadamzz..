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
  installBtn: document.getElementById('installAppBtn')
};

let ytPlayer = null;
let ytApiReady = false;
let ytProgressInterval = null;

window.addEventListener('DOMContentLoaded', () => {
  loadFromLocalStorage();
  setupEventListeners();
  renderQueue();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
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
        ytPlayer.seekTo(time, true);
      }
    } else {
      const time = (e.target.value / 100) * el.audio.duration;
      if (!isNaN(time)) {
        el.audio.currentTime = time;
      }
    }
  });

  el.audio.addEventListener('timeupdate', updateProgress);
  el.audio.addEventListener('ended', handleTrackEnded);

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
}

// --- YouTube ID Extractor ---
function extractYouTubeId(url) {
  if (!url) return '';
  url = url.trim();
  if (url.length === 11 && !url.includes('/') && !url.includes('.')) {
    return url;
  }
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2] && match[2].length === 11) ? match[2] : (url.length === 11 ? url : 'dQw4w9WgXcQ');
}

// --- Noembed & oEmbed Metadata Fetcher ---
async function fetchYouTubeMetadata(videoId) {
  const defaultMeta = {
    title: `Video YouTube (${videoId})`,
    artist: 'YouTube Music',
    artwork: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
  };

  try {
    const res = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.title) {
        return {
          title: data.title,
          artist: data.author_name || defaultMeta.artist,
          artwork: data.thumbnail_url || defaultMeta.artwork
        };
      }
    }
  } catch (e) {}

  try {
    const res2 = await fetch(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`);
    if (res2.ok) {
      const data2 = await res2.json();
      if (data2 && data2.title) {
        return {
          title: data2.title,
          artist: data2.author_name || defaultMeta.artist,
          artwork: data2.thumbnail_url || defaultMeta.artwork
        };
      }
    }
  } catch (e) {}

  return defaultMeta;
}

// --- Playback Functions ---
async function loadTrack(index, play = true) {
  if (state.queue.length === 0) return;
  if (index < 0) index = state.queue.length - 1;
  if (index >= state.queue.length) index = 0;

  state.currentIndex = index;
  const track = state.queue[index];

  el.title.textContent = track.title || 'Unknown Title';
  el.artist.textContent = track.artist || 'Unknown Artist';
  el.islandTitle.textContent = track.title || 'Unknown Title';
  el.islandArtist.textContent = track.artist || 'Unknown Artist';
  el.islandExpTitle.textContent = track.title || 'Unknown Title';
  el.islandExpArtist.textContent = track.artist || 'Unknown Artist';

  const artUrl = track.artwork || (track.videoId ? `https://img.youtube.com/vi/${track.videoId}/hqdefault.jpg` : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80');
  el.albumArt.src = artUrl;
  el.islandMiniArt.src = artUrl;
  el.islandLargeArt.src = artUrl;

  const ytContainer = document.getElementById('youtube-player-container');

  if (track.type === 'youtube') {
    el.audio.pause();
    el.audio.currentTime = 0;
    stopYouTubeProgress();

    // Fetch real metadata if title is still placeholder
    if (track.videoId && (track.title.startsWith('Memuat') || track.title.startsWith('Video YouTube'))) {
      fetchYouTubeMetadata(track.videoId).then(meta => {
        track.title = meta.title;
        track.artist = meta.artist;
        track.artwork = meta.artwork;
        if (state.currentIndex === index) {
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
        renderQueue();
        saveToLocalStorage();
      });
    }

    if (window.location.protocol === 'file:' || !ytApiReady || !ytPlayer || typeof ytPlayer.loadVideoById !== 'function') {
      useYouTubeIframeFallback(track.videoId, play);
    } else {
      try {
        ytContainer.classList.remove('active');
        ytPlayer.loadVideoById(track.videoId);
        if (!play) ytPlayer.pauseVideo();
        if (play) {
          setPlayingState(true);
          startYouTubeProgress();
        }
      } catch (err) {
        useYouTubeIframeFallback(track.videoId, play);
      }
    }
  } else {
    stopYouTubeProgress();
    ytContainer.classList.remove('active');
    if (ytPlayer && typeof ytPlayer.stopVideo === 'function') {
      try { ytPlayer.stopVideo(); } catch (e) {}
    }
    el.audio.src = track.url;
    el.audio.load();
    if (play) {
      el.audio.play().then(() => {
        setPlayingState(true);
      }).catch(err => {
        console.log("Playback error:", err);
        setPlayingState(false);
      });
    }
  }

  renderQueue();
  saveToLocalStorage();
}

function useYouTubeIframeFallback(videoId, play) {
  const ytContainer = document.getElementById('youtube-player-container');
  ytContainer.classList.add('active');
  ytContainer.innerHTML = `<iframe width="100%" height="220" src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=${play ? 1 : 0}&enablejsapi=1" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  if (play) {
    setPlayingState(true);
    startYouTubeProgress();
  }
}

function startYouTubeProgress() {
  clearInterval(ytProgressInterval);
  ytProgressInterval = setInterval(() => {
    if (state.isPlaying && ytPlayer && typeof ytPlayer.getCurrentTime === 'function' && typeof ytPlayer.getDuration === 'function') {
      try {
        const current = ytPlayer.getCurrentTime();
        const duration = ytPlayer.getDuration();
        if (!isNaN(duration) && duration > 0) {
          const progressPercent = (current / duration) * 100;
          el.progress.value = progressPercent;
          el.currentTime.textContent = formatTime(current);
          el.totalDuration.textContent = formatTime(duration);
        }
      } catch (e) {}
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
    const ytContainer = document.getElementById('youtube-player-container');
    if (ytContainer.classList.contains('active')) {
      state.isPlaying = !state.isPlaying;
      setPlayingState(state.isPlaying);
      if (state.isPlaying) startYouTubeProgress();
      else stopYouTubeProgress();
    } else if (ytPlayer && typeof ytPlayer.getPlayerState === 'function') {
      try {
        const stateYT = ytPlayer.getPlayerState();
        if (stateYT === YT.PlayerState.PLAYING) {
          ytPlayer.pauseVideo();
          setPlayingState(false);
          stopYouTubeProgress();
        } else {
          ytPlayer.playVideo();
          setPlayingState(true);
          startYouTubeProgress();
        }
      } catch (e) {
        useYouTubeIframeFallback(track.videoId, !state.isPlaying);
      }
    } else {
      useYouTubeIframeFallback(track.videoId, !state.isPlaying);
    }
  } else {
    if (el.audio.paused) {
      el.audio.play().then(() => setPlayingState(true)).catch(() => loadTrack(state.currentIndex, true));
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
  el.audio.pause();
  el.audio.currentTime = 0;
  stopYouTubeProgress();
  if (ytPlayer && typeof ytPlayer.stopVideo === 'function') {
    try { ytPlayer.stopVideo(); } catch (e) {}
  }
  const ytContainer = document.getElementById('youtube-player-container');
  ytContainer.classList.remove('active');
  ytContainer.innerHTML = '';
  setPlayingState(false);
  el.title.textContent = 'Pilih Lagu';
  el.artist.textContent = 'Jelajahi sumber musik di bawah';
  el.islandTitle.textContent = 'Aura Music';
  el.islandArtist.textContent = 'Siap memutar musik';
}

function updateProgress() {
  if (isNaN(el.audio.duration)) return;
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
  } else if (state.currentIndex < state.queue.length - 1 || state.repeatMode === 'all') {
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
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(`${instance}/search?q=${encodeURIComponent(query)}&filter=music`, {
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (response.ok) {
        const json = await response.json();
        if (json && json.items && json.items.length > 0) {
          data = json.items;
          successInstance = instance;
          break;
        }
      }
    } catch (err) {}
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
      <img src="${track.artwork}" alt="Cover" class="track-item-img">
      <div class="track-item-info">
        <h5>${track.title}</h5>
        <p>${track.artist}</p>
      </div>
      <button class="track-item-action" title="Putar"><i class="fa-solid fa-play"></i></button>
    `;

    div.addEventListener('click', async () => {
      state.queue.push(track);
      const idx = state.queue.length - 1;
      loadTrack(idx, true);
      const meta = await fetchYouTubeMetadata(videoId);
      track.title = meta.title;
      track.artist = meta.artist;
      track.artwork = meta.artwork;
      if (state.currentIndex === idx) {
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
      renderQueue();
      saveToLocalStorage();
    });

    el.searchResults.appendChild(div);
  });
}

function onYouTubeIframeAPIReady() {
  ytApiReady = true;
  try {
    ytPlayer = new YT.Player('youtube-player', {
      height: '0',
      width: '0',
      playerVars: { 'playsinline': 1 },
      events: { 'onStateChange': onYTStateChange }
    });
  } catch (err) {}
}

function onYTStateChange(event) {
  if (event.data === YT.PlayerState.PLAYING) {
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
  if (!url) return;

  const videoId = extractYouTubeId(url);
  if (!videoId) {
    alert('URL YouTube tidak valid!');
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

  const meta = await fetchYouTubeMetadata(videoId);
  track.title = meta.title;
  track.artist = meta.artist;
  track.artwork = meta.artwork;

  if (state.currentIndex === trackIndex) {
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
  renderQueue();
  saveToLocalStorage();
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
      <img src="${track.artwork}" alt="Cover" class="track-item-img">
      <div class="track-item-info">
        <h5>${track.title}</h5>
        <p>${track.artist}</p>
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
  state.queue.splice(index, 1);
  if (state.currentIndex >= index && state.currentIndex > 0) {
    state.currentIndex--;
  }
  saveToLocalStorage();
  renderQueue();
  if (state.queue.length === 0) stopPlayer();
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
        // Cleanse old items containing "YouTube Track" or "Video YouTube" placeholders
        state.queue = parsed.filter(t => t.type !== 'local' && t.title && !t.title.includes('YouTube Track') && !t.title.includes('Video YouTube'));
      }
    }
    if (savedIndex) {
      state.currentIndex = parseInt(savedIndex, 10) || 0;
    }
  } catch (err) {}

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
