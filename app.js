let songs = [];
let folders = [];
let current = null;
let playing = false;
let activeFilter = 'All';
let random = false;
const audio = new Audio();
const $ = id => document.getElementById(id);

function matchesActiveTag(song) {
  if (activeFilter === 'All') return true;
  if (activeFilter === 'Favorites') return Boolean(song.tagged);
  return song.tag === activeFilter;
}

function playbackQueue() {
  return songs.filter(matchesActiveTag);
}

function resetPlayer(message = 'Choose a song to begin') {
  current = null;
  playing = false;
  audio.pause();
  audio.removeAttribute('src');
  $('playerTitle').textContent = 'Nothing playing';
  $('playerArtist').textContent = message;
  $('progressBar').style.width = '0%';
  updatePlay();
}

function render() {
  const query = $('search').value.toLowerCase();
  const visible = songs.filter(song => matchesActiveTag(song) && `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(query));
  $('songCount').textContent = songs.length;
  $('allCount').textContent = songs.length;
  $('timeCount').textContent = `${Math.round(songs.length * 0.07)}h`;
  const tags = [...new Set(songs.map(song => song.tag))];
  if (songs.some(song => song.tagged) && !tags.includes('Favorites')) tags.unshift('Favorites');
  $('tagCount').textContent = tags.length;
  const tagCount = tag => tag === 'Favorites' ? songs.filter(song => song.tagged).length : songs.filter(song => song.tag === tag).length;
  $('filterRow').innerHTML = `<button class="pill ${activeFilter === 'All' ? 'active' : ''}" data-filter="All">All <span>${songs.length}</span></button>${tags.map(tag => `<button class="pill ${activeFilter === tag ? 'active' : ''}" data-filter="${tag}">${tag} <span>${tagCount(tag)}</span></button>`).join('')}`;
  document.querySelectorAll('.pill').forEach(button => button.onclick = () => {
    activeFilter = button.dataset.filter;
    if (current && !matchesActiveTag(current)) resetPlayer(`Press play to start ${activeFilter}`);
    render();
  });
  $('songList').innerHTML = visible.map(song => `<article class="song" onclick="playSong(${song.id})"><div class="cover" style="background:${song.color}">${song.src ? '♫' : '◒'}</div><div class="song-info"><strong>${song.title}</strong><span>${song.artist} · ${song.album}</span></div><div class="song-actions"><button class="tag-btn ${song.tagged ? 'tagged' : ''}" onclick="event.stopPropagation();toggleTag(${song.id})">${song.tagged ? '★' : '☆'}</button><button class="more-btn" onclick="event.stopPropagation();toast('${song.duration} · ${song.tag}')">•••</button></div></article>`).join('');
  $('emptyState').style.display = visible.length ? 'none' : 'block';
  renderFolders();
}

function playSong(id) {
  current = songs.find(song => song.id === id);
  if (!current) return;
  $('playerTitle').textContent = current.title;
  $('playerArtist').textContent = current.artist;
  $('playerCover').style.background = current.color;
  if (current.src) { audio.src = current.src; audio.play(); playing = true; } else playing = !playing;
  updatePlay();
  toast(playing ? `Playing ${current.title}` : 'Paused');
}

function updatePlay() { $('playBtn').textContent = playing ? 'Ⅱ' : '▶'; }
function nextSong(previous = false) { const queue = playbackQueue(); if (!queue.length) return; let index = Math.max(0, queue.findIndex(song => song.id === current?.id)); index = random ? Math.floor(Math.random() * queue.length) : (index + (previous ? -1 : 1) + queue.length) % queue.length; playSong(queue[index].id); }
function toggleTag(id) {
  const song = songs.find(item => item.id === id);
  if (!song) return;
  song.tagged = !song.tagged;
  if (activeFilter === 'Favorites' && !songs.some(item => item.tagged)) activeFilter = 'All';
  if (current?.id === id && !matchesActiveTag(song)) resetPlayer(`Press play to start ${activeFilter}`);
  render();
  toast(song.tagged ? 'Added to Favorites' : 'Removed from Favorites');
}
function openSheet(id) { closeSheets(); $(id).classList.add('open'); $('sheetBackdrop').classList.add('open'); }
function closeSheets() { document.querySelectorAll('.sheet').forEach(sheet => sheet.classList.remove('open')); document.querySelectorAll('.inline-panel.open').forEach(panel => panel.classList.remove('open')); document.querySelectorAll('.expanded').forEach(trigger => trigger.classList.remove('expanded')); $('sheetBackdrop').classList.remove('open'); }
function toast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => node.classList.remove('show'), 2200); }

function importFiles(fileList, folderId = null, folderName = 'On this iPhone') {
  const audioFiles = [...fileList].filter(file => file.type.startsWith('audio/'));
  audioFiles.forEach((file, index) => songs.unshift({ id: Date.now() + index, title: file.name.replace(/\.[^/.]+$/, ''), artist: 'Local file', album: folderName, duration: '—', color: ['#b5d7e4', '#d2b5e4', '#f3b486'][index % 3], tag: 'Imported', src: URL.createObjectURL(file), folderId }));
  render();
  return audioFiles.length;
}

function togglePanel(id, trigger) {
  const panel = $(id);
  const shouldOpen = !panel.classList.contains('open');
  panel.classList.toggle('open', shouldOpen);
  trigger?.classList.toggle('expanded', shouldOpen);
}
function openFilePicker() { $('fileInput').click(); }
function openFolderPicker() { $('folderInput').click(); }
function toggleFolderManager(trigger) { renderFolders(); togglePanel('folderManager', trigger); }
function renderFolders() {
  const total = folders.length;
  $('folderSummary').textContent = total ? `${total} folder${total === 1 ? '' : 's'} added` : 'No folders added';
  $('folderList').innerHTML = total ? folders.map(folder => `<div class="folder-row"><span class="folder-icon">▦</span><span><strong>${folder.name}</strong><small>${folder.count} song${folder.count === 1 ? '' : 's'}</small></span><button onclick="removeFolder(${folder.id})" aria-label="Remove ${folder.name}">Remove</button></div>`).join('') : '<div class="no-folders"><span>⌁</span><strong>No folders yet</strong><p>Add a music folder from your phone to see it here.</p></div>';
}

function removeFolder(id) {
  const folder = folders.find(item => item.id === id);
  if (!folder) return;
  songs.filter(song => song.folderId === id && song.src).forEach(song => URL.revokeObjectURL(song.src));
  songs = songs.filter(song => song.folderId !== id);
  folders = folders.filter(folderItem => folderItem.id !== id);
  if (current?.folderId === id) { current = null; playing = false; audio.pause(); audio.removeAttribute('src'); $('playerTitle').textContent = 'Nothing playing'; $('playerArtist').textContent = 'Choose a song to begin'; updatePlay(); }
  render();
  toast(`${folder.name} removed`);
}

$('playBtn').onclick = () => { if (!current) { playSong(playbackQueue()[0]?.id); return; } if (current.src) playing ? audio.pause() : audio.play(); playing = !playing; updatePlay(); };
$('nextBtn').onclick = () => nextSong();
$('prevBtn').onclick = () => nextSong(true);
audio.ontimeupdate = () => { $('progressBar').style.width = `${(audio.currentTime / audio.duration * 100) || 0}%`; };
audio.onended = () => nextSong();
$('fileInput').onchange = event => { const count = importFiles(event.target.files); event.target.value = ''; closeSheets(); toast(`${count} song${count === 1 ? '' : 's'} imported`); };
$('folderInput').onchange = event => { const files = [...event.target.files]; if (!files.length) return; const folderName = files[0].webkitRelativePath?.split('/')[0] || 'Music folder'; const folderId = Date.now(); const count = importFiles(files, folderId, folderName); if (count) folders.unshift({ id: folderId, name: folderName, count }); event.target.value = ''; render(); closeSheets(); toast(`${folderName} added`); };
function importOneDrive() { closeSheets(); toast('OneDrive connection is ready to wire up'); }
$('youtubeForm').onsubmit = event => { event.preventDefault(); const url = $('youtubeUrl').value; songs.unshift({ id: Date.now(), title: 'YouTube import', artist: 'From link', album: url.replace(/^https?:\/\//, ''), duration: '—', color: '#ffb4a9', tag: 'Imported', src: null }); render(); closeSheets(); $('youtubeUrl').value = ''; toast('Added to import queue'); };
$('search').oninput = render;
$('sortBtn').onclick = () => { random = !random; $('sortBtn').textContent = random ? 'Random order ↕' : 'Recently added ↕'; toast(random ? 'Random playback enabled' : 'Recently added order'); };
render();
