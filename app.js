let songs = [];
let folders = [];
let current = null;
let playing = false;
let activeFilter = 'All';
let random = false;
let editingSongId = null;
let appMusicDirectory = null;
const audio = new Audio();
const $ = id => document.getElementById(id);
const supportedAudio = /\.(mp3|m4a|aac|wav|flac|aiff?|ogg|opus)$/i;

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
}

function songTags(song) {
  if (!Array.isArray(song.tags)) song.tags = song.tag ? [song.tag] : [];
  return song.tags;
}

function libraryTags() {
  return [...new Set(songs.flatMap(songTags))].sort((a, b) => a.localeCompare(b));
}

function isSupportedAudio(file) {
  return file.type.startsWith('audio/') || supportedAudio.test(file.name);
}

async function getAppMusicDirectory() {
  if (appMusicDirectory) return appMusicDirectory;
  if (!navigator.storage?.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    appMusicDirectory = await root.getDirectoryHandle('Nulnote Music', { create: true });
    await navigator.storage.persist?.();
    return appMusicDirectory;
  } catch (error) {
    console.warn('Private music storage is unavailable.', error);
    return null;
  }
}

async function saveToAppMusicFolder(files) {
  const directory = await getAppMusicDirectory();
  if (!directory) return files.map(() => null);
  return Promise.all(files.map(async (file, index) => {
    try {
      const storageName = `${Date.now() + index}--${file.name}`;
      const handle = await directory.getFileHandle(storageName, { create: true });
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
      return storageName;
    } catch (error) {
      console.warn(`Could not store ${file.name}.`, error);
      return null;
    }
  }));
}

async function loadAppMusicFolder() {
  const directory = await getAppMusicDirectory();
  if (!directory) return;
  let added = 0;
  try {
    for await (const entry of directory.values()) {
      if (entry.kind !== 'file' || songs.some(song => song.storageName === entry.name)) continue;
      const file = await entry.getFile();
      if (!isSupportedAudio(file)) continue;
      const originalName = file.name.replace(/^\d+--/, '');
      songs.push({ id: Date.now() + added, title: originalName.replace(/\.[^/.]+$/, ''), artist: 'Local file', album: 'Nulnote Music', duration: '—', color: ['#b5d7e4', '#d2b5e4', '#f3b486'][added % 3], tags: ['Imported'], src: URL.createObjectURL(file), storageName: entry.name });
      added += 1;
    }
    if (added) render();
  } catch (error) {
    console.warn('Could not scan the private music folder.', error);
  }
}

function matchesActiveTag(song) {
  if (activeFilter === 'All') return true;
  if (activeFilter === 'Favorites') return Boolean(song.tagged);
  return songTags(song).includes(activeFilter);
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
  const visible = songs.filter(song => matchesActiveTag(song) && `${song.title} ${song.artist} ${song.album} ${songTags(song).join(' ')}`.toLowerCase().includes(query));
  $('songCount').textContent = songs.length;
  $('timeCount').textContent = `${Math.round(songs.length * 0.07)}h`;
  const tags = libraryTags();
  if (songs.some(song => song.tagged) && !tags.includes('Favorites')) tags.unshift('Favorites');
  $('tagCount').textContent = tags.length;
  const tagCount = tag => tag === 'Favorites' ? songs.filter(song => song.tagged).length : songs.filter(song => songTags(song).includes(tag)).length;
  $('filterRow').innerHTML = `<button class="pill ${activeFilter === 'All' ? 'active' : ''}" data-filter="All">All <span>${songs.length}</span></button>${tags.map(tag => `<button class="pill ${activeFilter === tag ? 'active' : ''}" data-filter="${escapeHtml(tag)}">${escapeHtml(tag)} <span>${tagCount(tag)}</span></button>`).join('')}`;
  document.querySelectorAll('.pill').forEach(button => button.onclick = () => {
    activeFilter = button.dataset.filter;
    if (current && !matchesActiveTag(current)) resetPlayer(`Press play to start ${activeFilter}`);
    render();
  });
  $('songList').innerHTML = visible.map(song => `<article class="song" onclick="playSong(${song.id})"><div class="cover" style="background:${song.color}">${song.src ? '♫' : '◒'}</div><div class="song-info"><strong>${escapeHtml(song.title)}</strong><span>${escapeHtml(song.artist)} · ${escapeHtml(song.album)}</span>${songTags(song).length ? `<div class="song-tags">${songTags(song).map(tag => `<em>#${escapeHtml(tag)}</em>`).join('')}</div>` : ''}</div><div class="song-actions"><button class="tag-btn ${song.tagged ? 'tagged' : ''}" aria-label="Favorite" onclick="event.stopPropagation();toggleFavorite(${song.id})">${song.tagged ? '★' : '☆'}</button><button class="more-btn" aria-label="Edit tags" onclick="event.stopPropagation();openTagEditor(${song.id})">#</button></div></article>`).join('');
  $('emptyState').style.display = visible.length ? 'none' : 'block';
  renderFolders();
  renderTagsManager();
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
function toggleFavorite(id) {
  const song = songs.find(item => item.id === id);
  if (!song) return;
  song.tagged = !song.tagged;
  if (activeFilter === 'Favorites' && !songs.some(item => item.tagged)) activeFilter = 'All';
  if (current?.id === id && !matchesActiveTag(song)) resetPlayer(`Press play to start ${activeFilter}`);
  render();
  toast(song.tagged ? 'Added to Favorites' : 'Removed from Favorites');
}

function openTagEditor(id) {
  editingSongId = id;
  renderTagEditor();
  openSheet('tagSheet');
  setTimeout(() => $('tagInput').focus(), 50);
}

function openTagsManager() {
  renderTagsManager();
  openSheet('tagsManagerSheet');
}

function renderTagsManager() {
  const list = $('tagManagerList');
  if (!list) return;
  if (!songs.length) {
    list.innerHTML = '<div class="no-folders"><span>#</span><strong>No songs to tag</strong><p>Import music first, then manage its tags here.</p></div>';
    return;
  }
  const availableTags = libraryTags();
  if (songs.some(song => song.tagged)) availableTags.unshift('Favorites');
  list.innerHTML = songs.map(song => {
    const checkboxes = availableTags.map(tag => {
      const selected = tag === 'Favorites' ? Boolean(song.tagged) : songTags(song).includes(tag);
      return `<label class="manager-checkbox"><input type="checkbox" data-checkbox-song="${song.id}" data-checkbox-tag="${escapeHtml(tag)}" ${selected ? 'checked' : ''}><span>#${escapeHtml(tag)}</span></label>`;
    }).join('');
    return `<div class="tag-manager-row"><div class="tag-manager-title"><span class="mini-note">♫</span><strong>${escapeHtml(song.title)}</strong></div>${checkboxes ? `<div class="manager-tags">${checkboxes}</div>` : '<p class="manager-no-tags">Create a tag from the # button in Library first.</p>'}</div>`;
  }).join('');
  document.querySelectorAll('[data-checkbox-tag]').forEach(checkbox => checkbox.onchange = () => setSongTag(Number(checkbox.dataset.checkboxSong), checkbox.dataset.checkboxTag, checkbox.checked));
}

function setSongTag(songId, tag, selected) {
  const song = songs.find(item => item.id === songId);
  if (!song) return;
  if (tag === 'Favorites') {
    song.tagged = selected;
  } else if (selected) {
    if (!songTags(song).includes(tag)) song.tags.push(tag);
  } else {
    song.tags = songTags(song).filter(item => item !== tag);
  }
  if (current?.id === song.id && !matchesActiveTag(song)) resetPlayer(`Press play to start ${activeFilter}`);
  if (activeFilter !== 'All' && !playbackQueue().length) activeFilter = 'All';
  render();
  toast(selected ? `Selected ${tag}` : `Unselected ${tag}`);
}

function renderTagEditor() {
  const song = songs.find(item => item.id === editingSongId);
  if (!song) return;
  $('tagSongTitle').textContent = song.title;
  const assigned = songTags(song);
  const suggestions = libraryTags().filter(tag => !assigned.includes(tag));
  $('songTagList').innerHTML = assigned.length ? assigned.map(tag => `<button class="editor-tag" type="button" data-remove-tag="${escapeHtml(tag)}">#${escapeHtml(tag)} <b>×</b></button>`).join('') : '<p class="tag-editor-empty">No tags assigned yet.</p>';
  $('tagSuggestions').innerHTML = suggestions.length ? suggestions.map(tag => `<button class="suggested-tag" type="button" data-add-tag="${escapeHtml(tag)}">＋ #${escapeHtml(tag)}</button>`).join('') : '<p class="tag-editor-empty">No other tags yet.</p>';
  document.querySelectorAll('[data-remove-tag]').forEach(button => button.onclick = () => removeSongTag(button.dataset.removeTag));
  document.querySelectorAll('[data-add-tag]').forEach(button => button.onclick = () => addSongTag(button.dataset.addTag));
}

function addSongTag(rawTag) {
  const song = songs.find(item => item.id === editingSongId);
  const tag = String(rawTag).trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 24);
  if (!song || !tag) return;
  if (/^(all|favorites)$/i.test(tag)) { toast('That tag name is reserved'); return; }
  const existing = libraryTags().find(item => item.toLowerCase() === tag.toLowerCase()) || tag;
  if (!songTags(song).some(item => item.toLowerCase() === existing.toLowerCase())) song.tags.push(existing);
  $('tagInput').value = '';
  render();
  renderTagEditor();
  toast(`Tagged ${existing}`);
}

function removeSongTag(tag) {
  const song = songs.find(item => item.id === editingSongId);
  if (!song) return;
  song.tags = songTags(song).filter(item => item !== tag);
  if (current?.id === song.id && !matchesActiveTag(song)) resetPlayer(`Press play to start ${activeFilter}`);
  if (activeFilter === tag && !songs.some(item => songTags(item).includes(tag))) activeFilter = 'All';
  render();
  renderTagEditor();
  toast(`Removed ${tag}`);
}
function openSheet(id) { closeSheets(); $(id).classList.add('open'); $('sheetBackdrop').classList.add('open'); }
function closeSheets() { document.querySelectorAll('.sheet').forEach(sheet => sheet.classList.remove('open')); document.querySelectorAll('.inline-panel.open').forEach(panel => panel.classList.remove('open')); document.querySelectorAll('.expanded').forEach(trigger => trigger.classList.remove('expanded')); $('sheetBackdrop').classList.remove('open'); }
function toast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); clearTimeout(window.toastTimer); window.toastTimer = setTimeout(() => node.classList.remove('show'), 2200); }

async function importFiles(fileList, folderId = null, folderName = 'On this iPhone') {
  const audioFiles = [...fileList].filter(isSupportedAudio);
  const storageNames = await saveToAppMusicFolder(audioFiles);
  audioFiles.forEach((file, index) => songs.unshift({ id: Date.now() + index, title: file.name.replace(/\.[^/.]+$/, ''), artist: 'Local file', album: folderName, duration: '—', color: ['#b5d7e4', '#d2b5e4', '#f3b486'][index % 3], tags: ['Imported'], src: URL.createObjectURL(file), folderId, storageName: storageNames[index] }));
  if (audioFiles.length) {
    activeFilter = 'All';
    $('search').value = '';
  }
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

async function removeFolder(id) {
  const folder = folders.find(item => item.id === id);
  if (!folder) return;
  const removedSongs = songs.filter(song => song.folderId === id);
  const directory = await getAppMusicDirectory();
  if (directory) {
    await Promise.all(removedSongs.filter(song => song.storageName).map(song => directory.removeEntry(song.storageName).catch(() => {})));
  }
  removedSongs.filter(song => song.src).forEach(song => URL.revokeObjectURL(song.src));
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
$('fileInput').onchange = async event => { const files = [...event.target.files]; event.target.value = ''; closeSheets(); const count = await importFiles(files); toast(count ? `${count} song${count === 1 ? '' : 's'} imported` : 'No supported audio files found'); };
$('folderInput').onchange = async event => { const files = [...event.target.files]; event.target.value = ''; if (!files.length) return; const folderName = files[0].webkitRelativePath?.split('/')[0] || 'Music folder'; const folderId = Date.now(); closeSheets(); const count = await importFiles(files, folderId, folderName); if (count) folders.unshift({ id: folderId, name: folderName, count }); render(); toast(count ? `${folderName} added` : 'No supported audio files found'); };
function importOneDrive() { closeSheets(); toast('OneDrive connection is ready to wire up'); }
$('youtubeForm').onsubmit = event => { event.preventDefault(); const url = $('youtubeUrl').value; songs.unshift({ id: Date.now(), title: 'YouTube import', artist: 'From link', album: url.replace(/^https?:\/\//, ''), duration: '—', color: '#ffb4a9', tags: ['Imported'], src: null }); render(); closeSheets(); $('youtubeUrl').value = ''; toast('Added to import queue'); };
$('tagForm').onsubmit = event => { event.preventDefault(); addSongTag($('tagInput').value); };
$('search').oninput = render;
$('sortBtn').onclick = () => { random = !random; $('sortBtn').textContent = random ? 'Random order ↕' : 'Recently added ↕'; toast(random ? 'Random playback enabled' : 'Recently added order'); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') loadAppMusicFolder(); });
render();
loadAppMusicFolder();
