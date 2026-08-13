/**
 * ABLE — Wellness Music Player Widget (v5)
 * music-player.js
 *
 * Audio: Jamendo API (CC-licensed) with hardcoded fallback tracks
 * Engine: HTML5 Audio API — no iframes for wellness tracks
 * Custom playlist (YouTube/Spotify): embedded via iframe in panel
 */
(function () {
    'use strict';

    // ── Config ────────────────────────────────────────────────────
    const JAMENDO_CLIENT = 'b6747d04';
    const JAMENDO_API    = 'https://api.jamendo.com/v3.0/tracks/';
    const API_PREFS      = '/api/music/preferences';

    // Category → Jamendo search query
    const CAT_QUERY = {
        'Sleep Music':         'ambient sleep',
        'Stress Relief Music': 'calm relax',
        'Focus Music':         'focus study',
        'Breathing Music':     'meditation',
        'Healing Sounds':      'nature peaceful',
        'Meditation Music':    'meditation mindfulness',
    };

    // Fallback tracks shown when Jamendo is unavailable
    // SoundHelix URLs are freely usable royalty-free demo tracks
    const FALLBACK = {
        'Sleep Music': [
            { id:'fb1', title:'Drift & Dream', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3', thumbUrl:'', duration:'5:14', durationSec:314 },
            { id:'fb2', title:'Midnight Calm', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', thumbUrl:'', duration:'6:03', durationSec:363 },
        ],
        'Stress Relief Music': [
            { id:'fb3', title:'Let It Go', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', thumbUrl:'', duration:'5:52', durationSec:352 },
            { id:'fb4', title:'Peaceful Flow', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-11.mp3', thumbUrl:'', duration:'5:21', durationSec:321 },
        ],
        'Focus Music': [
            { id:'fb5', title:'Clear Mind', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3', thumbUrl:'', duration:'5:44', durationSec:344 },
            { id:'fb6', title:'Deep Work', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', thumbUrl:'', duration:'5:32', durationSec:332 },
        ],
        'Breathing Music': [
            { id:'fb7', title:'Breathe In Breathe Out', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-13.mp3', thumbUrl:'', duration:'5:10', durationSec:310 },
            { id:'fb8', title:'Slow Breath', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-16.mp3', thumbUrl:'', duration:'5:05', durationSec:305 },
        ],
        'Healing Sounds': [
            { id:'fb9',  title:'Forest Morning', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', thumbUrl:'', duration:'5:44', durationSec:344 },
            { id:'fb10', title:'Gentle Waves',   artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-12.mp3', thumbUrl:'', duration:'5:33', durationSec:333 },
        ],
        'Meditation Music': [
            { id:'fb11', title:'Inner Peace',  artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', thumbUrl:'', duration:'5:23', durationSec:323 },
            { id:'fb12', title:'Open Awareness', artist:'SoundHelix', audioUrl:'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', thumbUrl:'', duration:'5:01', durationSec:301 },
        ],
    };

    const CATEGORY_MAP = [
        { emoji: '😴', label: 'Sleep',      cat: 'Sleep Music' },
        { emoji: '😰', label: 'Anxiety',    cat: 'Stress Relief Music' },
        { emoji: '🧠', label: 'Focus',      cat: 'Focus Music' },
        { emoji: '🫁', label: 'Breathing',  cat: 'Breathing Music' },
        { emoji: '✨', label: 'Healing',    cat: 'Healing Sounds' },
        { emoji: '🧘', label: 'Meditation', cat: 'Meditation Music' },
    ];

    // ── State ─────────────────────────────────────────────────────
    let tracks        = [];
    let currentIdx    = 0;
    let currentCat    = localStorage.getItem('able_music_cat') || 'Sleep Music';
    let currentVolume = parseInt(localStorage.getItem('able_music_vol') || '80', 10);
    let isPlaying     = false;
    let panelOpen     = false;
    let loadingCat    = false;
    let usingFallback = false;
    let prefs         = { customPlaylistUrl: '', customPlaylistLabel: '' };
    let audioEl       = null;

    // ── CSS ───────────────────────────────────────────────────────
    function injectCSS() {
        if (document.getElementById('mp-css')) return;
        const l = document.createElement('link');
        l.id = 'mp-css'; l.rel = 'stylesheet'; l.href = '/music-player.css';
        document.head.appendChild(l);
    }

    // ── Build widget ──────────────────────────────────────────────
    function buildWidget() {
        // Topbar button
        const btn = document.createElement('button');
        btn.id = 'mpBtn'; btn.className = 'mp-btn icon-button';
        btn.title = 'Wellness Music'; btn.setAttribute('aria-label', 'Wellness music player');
        btn.innerHTML = `
            <svg class="mp-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 18V5l12-2v13"/>
                <circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
            <span class="mp-eq" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span>
            </span>`;

        // Panel
        const panel = document.createElement('div');
        panel.id = 'mpPanel'; panel.className = 'mp-panel';
        panel.innerHTML = buildPanelHTML();

        // Insert button before bell
        const actions = document.querySelector('.topbar-actions');
        if (actions) {
            const bell = actions.querySelector('.icon-button');
            bell ? actions.insertBefore(btn, bell) : actions.prepend(btn);
        }
        document.body.appendChild(panel);

        // Audio element
        audioEl = new Audio();
        audioEl.volume = currentVolume / 100;
        audioEl.addEventListener('ended',      playNext);
        audioEl.addEventListener('error',      onAudioError);
        audioEl.addEventListener('play',       () => { isPlaying = true;  updatePlayBtn(true);  updateBtnGlow(true); });
        audioEl.addEventListener('pause',      () => { isPlaying = false; updatePlayBtn(false); updateBtnGlow(false); });
        audioEl.addEventListener('timeupdate', updateProgress);
        audioEl.addEventListener('loadedmetadata', updateProgress);

        // Events
        btn.addEventListener('click', togglePanel);
        panel.querySelector('#mpCloseBtn').addEventListener('click', closePanel);
        panel.querySelector('#mpCats').addEventListener('click', onCatClick);
        panel.querySelector('#mpPrevBtn').addEventListener('click', playPrev);
        panel.querySelector('#mpPlayBtn').addEventListener('click', togglePlayPause);
        panel.querySelector('#mpNextBtn').addEventListener('click', playNext);
        panel.querySelector('#mpVolSlider').addEventListener('input', onVolumeChange);
        panel.querySelector('#mpProgressBar').addEventListener('click', onSeek);
        panel.querySelector('#mpAddPlaylistToggle').addEventListener('click', togglePlaylistForm);
        panel.querySelector('#mpSavePlaylistBtn').addEventListener('click', savePlaylist);
        panel.querySelector('#mpDeletePlaylistBtn').addEventListener('click', deletePlaylist);
        panel.querySelector('#mpTracklist').addEventListener('click', onTrackClick);

        // Close on outside click
        document.addEventListener('click', e => {
            if (panelOpen && !panel.contains(e.target) && !btn.contains(e.target)) closePanel();
        });
    }

    function buildPanelHTML() {
        const chips = CATEGORY_MAP.map(c =>
            `<button class="mp-cat-chip${c.cat === currentCat ? ' active' : ''}" data-cat="${c.cat}">${c.emoji} ${c.label}</button>`
        ).join('');
        return `
        <div class="mp-header">
            <div class="mp-header-title">🎵 Wellness Music</div>
            <button class="mp-close-btn" id="mpCloseBtn">✕</button>
        </div>

        <div class="mp-section">
            <div class="mp-section-label">What are you feeling?</div>
            <div class="mp-cats" id="mpCats">${chips}</div>
        </div>

        <div class="mp-divider"></div>

        <!-- Now Playing -->
        <div class="mp-now-playing" id="mpNowPlaying">
            <div class="mp-np-empty" id="mpNpEmpty">
                <div style="font-size:2rem;margin-bottom:0.4rem">🎧</div>
                Select a mood above to begin
            </div>
            <div id="mpNpInfo" style="display:none">
                <div class="mp-np-card">
                    <img id="mpNpArt" class="mp-np-art" src="" alt="" style="display:none">
                    <div class="mp-np-thumb-fallback" id="mpNpFallback">🎵</div>
                    <div class="mp-np-text">
                        <div class="mp-np-track"  id="mpNpTrack">—</div>
                        <div class="mp-np-artist" id="mpNpArtist">—</div>
                        <div class="mp-np-license" id="mpNpLicense">Free wellness music</div>
                    </div>
                </div>
                <div class="mp-progress-wrap" id="mpProgressBar">
                    <div class="mp-progress-track">
                        <div class="mp-progress-fill" id="mpProgressFill" style="width:0%"></div>
                    </div>
                    <div class="mp-time-row">
                        <span id="mpTimeCur">0:00</span>
                        <span id="mpTimeTot">—</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Controls -->
        <div class="mp-controls-row">
            <button class="mp-ctrl-btn" id="mpPrevBtn" title="Previous">⏮</button>
            <button class="mp-ctrl-btn mp-ctrl-play" id="mpPlayBtn" title="Play">▶</button>
            <button class="mp-ctrl-btn" id="mpNextBtn" title="Next">⏭</button>
            <div class="mp-vol-wrap">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>
                </svg>
                <input type="range" class="mp-vol-slider" id="mpVolSlider"
                    min="0" max="100" value="${currentVolume}" aria-label="Volume">
            </div>
        </div>

        <div class="mp-divider"></div>

        <!-- Queue -->
        <div class="mp-section">
            <div class="mp-section-label">Queue · <span id="mpCatLabel">${currentCat}</span></div>
            <div class="mp-tracklist" id="mpTracklist">
                <div class="mp-loading">Loading…</div>
            </div>
        </div>

        <a href="music.html" class="mp-open-full-btn">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
            Open full Music Library
        </a>

        <div class="mp-divider"></div>

        <!-- Custom playlist -->
        <div class="mp-add-playlist-row">
            <button class="mp-add-playlist-toggle" id="mpAddPlaylistToggle">
                <span id="mpAddPlaylistIcon">➕</span>
                <span id="mpAddPlaylistLabel">Add your playlist</span>
            </button>
        </div>
        <div id="mpPlaylistForm" style="display:none; padding:0 1.2rem 0.9rem;">
            <p class="mp-playlist-hint">Paste a YouTube or Spotify playlist URL</p>
            <div class="mp-playlist-row">
                <input type="url" class="mp-playlist-input" id="mpPlaylistUrl"
                    placeholder="https://open.spotify.com/playlist/…" autocomplete="off">
                <button class="mp-save-btn" id="mpSavePlaylistBtn">Save</button>
            </div>
            <input type="text" class="mp-playlist-label-input" id="mpPlaylistLabel"
                placeholder="Label (e.g. My Evening Mix)" maxlength="60">
            <!-- Delete button — shown only when a playlist is already saved -->
            <button class="mp-delete-playlist-btn" id="mpDeletePlaylistBtn" style="display:none">
                🗑 Remove saved playlist
            </button>
        </div>
        <!-- Playlist embed -->
        <div id="mpPlaylistEmbed" style="display:none; margin:0 1.2rem 1rem; border-radius:12px; overflow:hidden;"></div>`;
    }

    // ── Panel ─────────────────────────────────────────────────────
    function togglePanel() { panelOpen ? closePanel() : openPanel(); }
    function openPanel() {
        panelOpen = true;
        document.getElementById('mpPanel').classList.add('mp-open');
        if (!tracks.length && !loadingCat) loadCategory(currentCat);
    }
    function closePanel() {
        panelOpen = false;
        document.getElementById('mpPanel').classList.remove('mp-open');
    }

    // ── Load tracks ───────────────────────────────────────────────
    let _loadReqId = 0; // increments on each new request to cancel stale ones
    async function loadCategory(cat) {
        if (loadingCat) return;
        loadingCat    = true;
        usingFallback = false;
        currentCat    = cat;
        tracks        = [];
        setTracklistHTML('<div class="mp-loading">🎵 Loading tracks…</div>');
        updateCatLabel(cat);

        const reqId = ++_loadReqId; // capture this request's unique ID
        let loaded = false;

        // Try Jamendo first
        try {
            const q   = encodeURIComponent(CAT_QUERY[cat] || 'relax');
            const url = `${JAMENDO_API}?client_id=${JAMENDO_CLIENT}&format=json&limit=10&search=${q}&audioformat=mp31&imagesize=200&order=popularity_total`;
            const res  = await fetch(url);
            const data = await res.json();
            // If a newer request was fired while we were awaiting, discard this result
            if (reqId !== _loadReqId) { loadingCat = false; return; }
            if (data.results && data.results.length) {
                tracks = data.results.map(t => ({
                    id: t.id, title: t.name, artist: t.artist_name,
                    audioUrl: t.audio, thumbUrl: t.image || '',
                    duration: fmtDuration(t.duration || 0), durationSec: t.duration || 0,
                    category: cat, source: 'jamendo',
                }));
                loaded = true;
            }
        } catch (_) { /* fall through to fallback */ }

        // If a newer request fired during the catch block, bail out
        if (reqId !== _loadReqId) { loadingCat = false; return; }

        // Fallback to bundled tracks
        if (!loaded) {
            tracks        = (FALLBACK[cat] || FALLBACK['Sleep Music']).map(t => ({ ...t, category: cat }));
            usingFallback = true;
        }

        currentIdx = 0;
        renderTracklist();
        loadingCat = false;
    }

    // ── Audio playback ────────────────────────────────────────────
    function playTrackAt(idx) {
        if (!tracks[idx]) return;
        currentIdx = idx;
        const t    = tracks[idx];
        localStorage.setItem('able_music_cat',   currentCat);
        localStorage.setItem('able_music_title', t.title);
        localStorage.setItem('able_music_idx',   String(idx));

        audioEl.src    = t.audioUrl;
        audioEl.volume = currentVolume / 100;
        audioEl.currentTime = 0;
        audioEl.play().catch(() => updatePlayBtn(false));

        // Update now-playing card
        document.getElementById('mpNpEmpty').style.display = 'none';
        document.getElementById('mpNpInfo').style.display  = '';
        document.getElementById('mpNpTrack').textContent   = t.title;
        document.getElementById('mpNpArtist').textContent  = t.artist;
        document.getElementById('mpNpLicense').textContent = usingFallback
            ? 'Royalty-free fallback track'
            : 'Free music via Jamendo · CC licensed';

        const art  = document.getElementById('mpNpArt');
        const fall = document.getElementById('mpNpFallback');
        if (t.thumbUrl) {
            art.src = t.thumbUrl; art.style.display = 'block';
            if (fall) fall.style.display = 'none';
        } else {
            art.style.display = 'none';
            if (fall) fall.style.display = 'flex';
        }
        renderTracklist();
    }

    function togglePlayPause() {
        if (!tracks.length) { loadCategory(currentCat); return; }
        if (audioEl.paused) {
            if (!audioEl.src) playTrackAt(currentIdx);
            else audioEl.play().catch(() => {});
        } else {
            audioEl.pause();
        }
    }

    function playNext() {
        if (!tracks.length) return;
        playTrackAt((currentIdx + 1) % tracks.length);
    }
    function playPrev() {
        if (!tracks.length) return;
        if (audioEl.currentTime > 3) { audioEl.currentTime = 0; return; }
        playTrackAt((currentIdx - 1 + tracks.length) % tracks.length);
    }
    function onAudioError() {
        showToast('⚠ Could not load track — skipping…', 'warn');
        setTimeout(playNext, 1200);
    }

    // ── Progress ──────────────────────────────────────────────────
    function updateProgress() {
        const dur = audioEl.duration;
        if (!dur || isNaN(dur)) return;
        const pct  = (audioEl.currentTime / dur) * 100;
        const fill = document.getElementById('mpProgressFill');
        const cur  = document.getElementById('mpTimeCur');
        const tot  = document.getElementById('mpTimeTot');
        if (fill) fill.style.width = pct + '%';
        if (cur)  cur.textContent  = fmtDuration(Math.floor(audioEl.currentTime));
        if (tot)  tot.textContent  = fmtDuration(Math.floor(dur));
    }

    function onSeek(e) {
        if (!audioEl.duration || isNaN(audioEl.duration)) return;
        const bar  = e.currentTarget.querySelector('.mp-progress-track');
        if (!bar) return;
        const rect = bar.getBoundingClientRect();
        audioEl.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * audioEl.duration;
    }

    // ── Volume ────────────────────────────────────────────────────
    function onVolumeChange(e) {
        currentVolume  = parseInt(e.target.value, 10);
        audioEl.volume = currentVolume / 100;
        localStorage.setItem('able_music_vol', String(currentVolume));
    }

    // ── UI helpers ────────────────────────────────────────────────
    function updatePlayBtn(playing) {
        const btn = document.getElementById('mpPlayBtn');
        if (btn) { btn.textContent = playing ? '⏸' : '▶'; btn.title = playing ? 'Pause' : 'Play'; }
    }
    function updateBtnGlow(on) {
        const btn = document.getElementById('mpBtn');
        if (btn) btn.classList.toggle('mp-playing', on);
    }
    function updateCatLabel(cat) {
        const el = document.getElementById('mpCatLabel');
        if (el) el.textContent = cat;
    }
    function setTracklistHTML(html) {
        const tl = document.getElementById('mpTracklist');
        if (tl) tl.innerHTML = html;
    }

    function renderTracklist() {
        const tl = document.getElementById('mpTracklist');
        if (!tl) return;
        let html = '';

        if (!tracks.length) {
            html = '<div class="mp-loading">No tracks loaded.</div>';
        } else {
            html = tracks.map((t, i) => {
                const active = (i === currentIdx && !audioEl.paused && audioEl.src);
                return `
                <button class="mp-track-item${active ? ' mp-track-active' : ''}" data-idx="${i}">
                    ${t.thumbUrl
                        ? `<img class="mp-track-thumb" src="${esc(t.thumbUrl)}" alt="" loading="lazy" onerror="this.style.display='none'">`
                        : `<span class="mp-track-thumb mp-track-thumb-ph">🎵</span>`}
                    <div class="mp-track-info">
                        <span class="mp-track-name">${esc(t.title)}</span>
                        <span class="mp-track-artist">${esc(t.artist)}</span>
                    </div>
                    <span class="mp-track-dur">${esc(t.duration)}</span>
                    ${active ? '<span class="mp-track-playing-dot">♪</span>' : ''}
                </button>`;
            }).join('');
        }

        // Custom playlist item at the bottom
        if (prefs.customPlaylistUrl) {
            const label  = prefs.customPlaylistLabel || 'My Playlist';
            const embed  = document.getElementById('mpPlaylistEmbed');
            const active = embed && embed.style.display !== 'none';
            html += `
            <div class="mp-playlist-item-row">
                <button class="mp-track-item mp-track-playlist${active ? ' mp-track-active' : ''}" data-type="playlist" style="flex:1">
                    <span class="mp-track-thumb mp-track-thumb-ph">📎</span>
                    <div class="mp-track-info">
                        <span class="mp-track-name">${esc(label)}</span>
                        <span class="mp-track-artist">Tap to play · Your playlist</span>
                    </div>
                    <span class="mp-track-dur">${active ? '♪' : 'Playlist'}</span>
                </button>
                <button class="mp-playlist-remove-btn" data-action="delete-playlist" title="Remove playlist">🗑</button>
            </div>`;
        }
        tl.innerHTML = html;
    }

    // ── Custom playlist ───────────────────────────────────────────
    function getEmbedUrl(url) {
        if (!url) return null;
        const listM = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
        if (listM && /youtube|youtu\.be/.test(url))
            return `https://www.youtube.com/embed/videoseries?list=${listM[1]}&autoplay=1&rel=0`;
        const vidM = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (vidM) return `https://www.youtube.com/embed/${vidM[1]}?autoplay=1&rel=0`;
        const spM = url.match(/spotify\.com\/(playlist|album|track)\/([a-zA-Z0-9]+)/);
        if (spM) return `https://open.spotify.com/embed/${spM[1]}/${spM[2]}?utm_source=generator&theme=0`;
        return null;
    }

    function playCustomPlaylist() {
        const url  = prefs.customPlaylistUrl;
        const emb  = getEmbedUrl(url);
        if (!emb) { showToast('⚠ Unsupported playlist URL', 'warn'); return; }
        audioEl.pause();
        const wrap  = document.getElementById('mpPlaylistEmbed');
        const isSp  = /spotify/.test(url);
        wrap.innerHTML = `
            <div style="position:relative">
                <iframe src="${emb}" width="100%" height="${isSp ? 232 : 180}"
                    style="border:none;border-radius:12px;display:block"
                    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                    allowfullscreen></iframe>
            </div>`;
        wrap.style.display = 'block';
        renderTracklist();
    }

    function closeCustomPlaylist() {
        const wrap = document.getElementById('mpPlaylistEmbed');
        if (wrap) { wrap.innerHTML = ''; wrap.style.display = 'none'; }
        renderTracklist();
    }

    // ── Playlist form ─────────────────────────────────────────────
    function togglePlaylistForm() {
        const form = document.getElementById('mpPlaylistForm');
        if (!form) return;
        const open = form.style.display !== 'none';
        form.style.display = open ? 'none' : 'block';
        if (!open) {
            // Pre-fill with saved values
            const u = document.getElementById('mpPlaylistUrl');
            const l = document.getElementById('mpPlaylistLabel');
            if (u) u.value = prefs.customPlaylistUrl   || '';
            if (l) l.value = prefs.customPlaylistLabel || '';
            // Show/hide delete button
            const del = document.getElementById('mpDeletePlaylistBtn');
            if (del) del.style.display = prefs.customPlaylistUrl ? 'block' : 'none';
        }
    }

    async function savePlaylist() {
        const urlEl = document.getElementById('mpPlaylistUrl');
        const lblEl = document.getElementById('mpPlaylistLabel');
        const url   = (urlEl?.value || '').trim();
        const label = (lblEl?.value || '').trim();
        if (!url) { urlEl?.focus(); return; }
        if (!getEmbedUrl(url)) { showToast('⚠ Use a YouTube or Spotify URL', 'warn'); return; }

        prefs.customPlaylistUrl   = url;
        prefs.customPlaylistLabel = label;
        document.getElementById('mpPlaylistForm').style.display = 'none';
        document.getElementById('mpAddPlaylistLabel').textContent = label || 'My Playlist';
        document.getElementById('mpAddPlaylistIcon').textContent  = '✏️';

        renderTracklist();
        showToast('✓ Playlist saved! Tap 📎 in the queue to play it.', 'ok');

        // Auto-open the embed
        playCustomPlaylist();

        // Persist to DB
        const token = localStorage.getItem('token');
        if (token) {
            fetch(API_PREFS, {
                method: 'PUT',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: JSON.stringify({ customPlaylistUrl: url, customPlaylistLabel: label })
            }).catch(() => {});
        }
    }

    async function deletePlaylist() {
        if (!confirm('Remove saved playlist?')) return;
        prefs.customPlaylistUrl   = '';
        prefs.customPlaylistLabel = '';
        closeCustomPlaylist();
        document.getElementById('mpPlaylistForm').style.display = 'none';
        document.getElementById('mpDeletePlaylistBtn').style.display = 'none';
        document.getElementById('mpAddPlaylistLabel').textContent = 'Add your playlist';
        document.getElementById('mpAddPlaylistIcon').textContent  = '➕';
        renderTracklist();
        showToast('Playlist removed.', 'ok');
        const token = localStorage.getItem('token');
        if (token) {
            fetch(API_PREFS, {
                method: 'PUT',
                headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
                body: JSON.stringify({ customPlaylistUrl: '', customPlaylistLabel: '' })
            }).catch(() => {});
        }
    }

    async function savePreferredCategory(cat) {
        const token = localStorage.getItem('token');
        if (!token) return;
        fetch(API_PREFS, {
            method: 'PUT',
            headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
            body: JSON.stringify({ preferredCategory: cat })
        }).catch(() => {});
    }

    async function loadPreferences() {
        const token = localStorage.getItem('token');
        if (!token) return;
        try {
            const res  = await fetch(API_PREFS, { headers: { 'Authorization': 'Bearer ' + token } });
            const data = await res.json();
            const mp   = data.musicPreferences || {};
            if (mp.preferredCategory && !localStorage.getItem('able_music_cat')) {
                currentCat = mp.preferredCategory;
                localStorage.setItem('able_music_cat', currentCat);
            }
            prefs.customPlaylistUrl   = mp.customPlaylistUrl   || '';
            prefs.customPlaylistLabel = mp.customPlaylistLabel || '';
            if (prefs.customPlaylistUrl) {
                document.getElementById('mpAddPlaylistLabel').textContent = prefs.customPlaylistLabel || 'My Playlist';
                document.getElementById('mpAddPlaylistIcon').textContent  = '✏️';
            }
            renderTracklist();
        } catch (_) { /* silent */ }
    }

    // ── Event handlers ────────────────────────────────────────────
    function onCatClick(e) {
        const chip = e.target.closest('.mp-cat-chip');
        if (!chip) return;
        document.querySelectorAll('.mp-cat-chip').forEach(c =>
            c.classList.toggle('active', c.dataset.cat === chip.dataset.cat));
        loadCategory(chip.dataset.cat);
        savePreferredCategory(chip.dataset.cat);
        closeCustomPlaylist();
    }

    function onTrackClick(e) {
        // Handle delete button on playlist item
        if (e.target.closest('[data-action="delete-playlist"]')) {
            deletePlaylist();
            return;
        }
        const item = e.target.closest('.mp-track-item');
        if (!item) return;
        if (item.dataset.type === 'playlist') {
            const wrap = document.getElementById('mpPlaylistEmbed');
            if (wrap && wrap.style.display !== 'none') closeCustomPlaylist();
            else playCustomPlaylist();
            return;
        }
        const idx = parseInt(item.dataset.idx, 10);
        if (!isNaN(idx)) playTrackAt(idx);
    }

    // ── Toast ─────────────────────────────────────────────────────
    function showToast(msg, type) {
        const t = document.createElement('div');
        t.textContent  = msg;
        t.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:99999;
            background:${type === 'ok' ? '#064e3b' : '#7f1d1d'};color:#fff;
            font-size:0.78rem;padding:0.6rem 1rem;border-radius:10px;
            box-shadow:0 8px 24px rgba(0,0,0,0.3);pointer-events:none;
            animation:mpIn 0.3s ease;`;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 3000);
    }

    // ── Helpers ───────────────────────────────────────────────────
    function fmtDuration(secs) {
        const s = Math.max(0, Math.floor(secs));
        return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
    function esc(str) {
        return (str || '').replace(/[&<>"']/g, c =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
        );
    }

    // ── Init ──────────────────────────────────────────────────────
    function init() {
        const page = window.location.pathname.split('/').pop() || 'index.html';
        if (['index.html', 'login.html', 'signup.html'].includes(page)) return;
        injectCSS();
        function tryBuild() {
            if (document.querySelector('.topbar-actions')) {
                buildWidget();
                loadPreferences();
                loadCategory(currentCat); // load music immediately
            } else {
                setTimeout(tryBuild, 100);
            }
        }
        tryBuild();
    }

    document.readyState === 'loading'
        ? document.addEventListener('DOMContentLoaded', init)
        : init();
})();
