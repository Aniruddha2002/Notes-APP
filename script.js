/* ============================================================
   NoteFlow – Full Application Logic
   ============================================================ */
(() => {
'use strict';

/* ---------- Splash Screen ---------- */
const splash = document.getElementById('splash-screen');
const app = document.getElementById('app');

// Create particles
const particleContainer = document.getElementById('splash-particles');
for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    const size = Math.random() * 8 + 4;
    p.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:${Math.random()*4}s;animation-duration:${4+Math.random()*4}s;`;
    particleContainer.appendChild(p);
}

setTimeout(() => {
    splash.classList.add('fade-out');
    app.classList.remove('hidden');
}, 2500);

/* ---------- Storage Helpers ---------- */
const KEYS = {
    notes: 'nf_notes',
    todos: 'nf_todos',
    folders: 'nf_folders',
    analytics: 'nf_analytics',
    streak: 'nf_streak',
};

function load(key, fallback) {
    try { const d = localStorage.getItem(key); return d ? JSON.parse(d) : fallback; }
    catch { return fallback; }
}
function save(key, data) { localStorage.setItem(key, JSON.stringify(data)); }

/* ---------- State ---------- */
let notes = load(KEYS.notes, []);
let todos = load(KEYS.todos, []);
let folders = load(KEYS.folders, ['General']);
let analyticsData = load(KEYS.analytics, { dailyCompletions: {}, lastActiveDate: null });
let streakData = load(KEYS.streak, { count: 0, lastDate: null });

let currentNoteId = null;      // editing note
let currentEditTodoId = null;  // editing task
let activeFolder = 'all';

/* ---------- DOM References ---------- */
const $ = id => document.getElementById(id);

// Navigation
const navBtns = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.view');

// Notes
const noteSearch = $('note-search');
const noteTagFilter = $('note-tag-filter');
const notesGrid = $('notes-grid');
const notesEmpty = $('notes-empty');
const newNoteBtn = $('new-note-btn');

// Note Editor
const editorModal = $('note-editor-modal');
const editorTitle = $('editor-title');
const editorContent = $('editor-content');
const editorTagsContainer = $('editor-tags-container');
const editorTagInput = $('editor-tag-input');
const editorFolderSelect = $('editor-folder-select');
const editorMeta = $('editor-meta');
const pinNoteBtn = $('pin-note-btn');
const saveNoteBtn = $('save-note-btn');
const deleteNoteEditorBtn = $('delete-note-editor-btn');
const closeEditorBtn = $('close-editor-btn');

// Rich text
const rtBtns = document.querySelectorAll('.rt-btn');

// Todos
const todoSearch = $('todo-search');
const todoPriorityFilter = $('todo-priority-filter');
const todoStatusFilter = $('todo-status-filter');
const todoInput = $('todo-input');
const todoPriority = $('todo-priority');
const todoDue = $('todo-due');
const todoReminder = $('todo-reminder');
const todoRecurrence = $('todo-recurrence');
const addTodoBtn = $('add-todo-btn');
const pendingList = $('pending-list');
const completedList = $('completed-list');
const pendingCount = $('pending-count');
const completedCount = $('completed-count');
const todosEmpty = $('todos-empty');

// Edit task modal
const editTaskModal = $('edit-task-modal');
const editTaskText = $('edit-task-text');
const editTaskPriority = $('edit-task-priority');
const editTaskDue = $('edit-task-due');
const editTaskReminder = $('edit-task-reminder');
const editTaskRecurrence = $('edit-task-recurrence');
const cancelEditTask = $('cancel-edit-task');
const saveEditTask = $('save-edit-task');

// Analytics
const statStreak = $('stat-streak');
const statCompletedToday = $('stat-completed-today');
const statTotalNotes = $('stat-total-notes');
const statTotalTasks = $('stat-total-tasks');
const weeklyChart = $('weekly-chart');
const progressRingFill = $('progress-ring-fill');
const progressPercent = $('progress-percent');

// Folders
const folderList = $('folder-list');
const addFolderBtn = $('add-folder-btn');
const folderModal = $('folder-modal');
const folderNameInput = $('folder-name-input');
const cancelFolder = $('cancel-folder');
const saveFolder = $('save-folder');

// Reminders
const reminderModal = $('reminder-modal');
const reminderText = $('reminder-text');
const dismissReminder = $('dismiss-reminder');

// Streak sidebar / mobile
const streakCountSidebar = $('streak-count-sidebar');
const streakCountMobile = $('streak-count-mobile');

// Mobile
const hamburgerBtn = $('hamburger-btn');
const sidebar = $('sidebar');

/* ---------- Utility ---------- */
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function escapeHTML(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function stripHTML(html) { const d = document.createElement('div'); d.innerHTML = html; return d.textContent || ''; }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function toast(msg, type = 'info') {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    $('toast-container').appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
}

/* ============================================================
   NAVIGATION
   ============================================================ */
navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        navBtns.forEach(b => b.classList.remove('active'));
        views.forEach(v => v.classList.remove('active-view'));
        btn.classList.add('active');
        $(`view-${btn.dataset.view}`).classList.add('active-view');
        if (btn.dataset.view === 'analytics') renderAnalytics();
        sidebar.classList.remove('open');
    });
});

hamburgerBtn.addEventListener('click', () => sidebar.classList.toggle('open'));
document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', () => o.parentElement.classList.add('hidden'));
});

/* ============================================================
   FOLDERS
   ============================================================ */
function renderFolders() {
    folderList.innerHTML = `<li class="folder-item ${activeFolder === 'all' ? 'active' : ''}" data-folder="all">All Notes</li>`;
    folders.forEach(f => {
        const li = document.createElement('li');
        li.className = `folder-item ${activeFolder === f ? 'active' : ''}`;
        li.dataset.folder = f;
        li.innerHTML = `<span>${escapeHTML(f)}</span><button class="folder-delete" data-name="${escapeHTML(f)}">✕</button>`;
        folderList.appendChild(li);
    });

    // Folder click
    folderList.querySelectorAll('.folder-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (e.target.classList.contains('folder-delete')) return;
            activeFolder = item.dataset.folder;
            renderFolders();
            renderNotes();
        });
    });

    // Folder delete
    folderList.querySelectorAll('.folder-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const name = btn.dataset.name;
            folders = folders.filter(f => f !== name);
            notes.forEach(n => { if (n.folder === name) n.folder = 'General'; });
            save(KEYS.folders, folders);
            save(KEYS.notes, notes);
            if (activeFolder === name) activeFolder = 'all';
            renderFolders();
            renderNotes();
            toast('Folder deleted', 'error');
        });
    });

    // Update editor folder select
    populateFolderSelect(editorFolderSelect);
}

function populateFolderSelect(sel, selected) {
    sel.innerHTML = '';
    folders.forEach(f => {
        const opt = document.createElement('option');
        opt.value = f;
        opt.textContent = f;
        if (f === selected) opt.selected = true;
        sel.appendChild(opt);
    });
}

addFolderBtn.addEventListener('click', () => {
    folderNameInput.value = '';
    folderModal.classList.remove('hidden');
    folderNameInput.focus();
});
cancelFolder.addEventListener('click', () => folderModal.classList.add('hidden'));
saveFolder.addEventListener('click', () => {
    const name = folderNameInput.value.trim();
    if (name && !folders.includes(name)) {
        folders.push(name);
        save(KEYS.folders, folders);
        renderFolders();
        toast('Folder created', 'success');
    }
    folderModal.classList.add('hidden');
});
folderNameInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveFolder.click(); });

/* ============================================================
   NOTES CRUD
   ============================================================ */
function getFilteredNotes() {
    let list = [...notes];
    // Folder filter
    if (activeFolder !== 'all') {
        list = list.filter(n => n.folder === activeFolder);
    }
    // Search
    const q = noteSearch.value.toLowerCase().trim();
    if (q) {
        list = list.filter(n =>
            n.title.toLowerCase().includes(q) ||
            stripHTML(n.content).toLowerCase().includes(q) ||
            (n.tags || []).some(t => t.toLowerCase().includes(q))
        );
    }
    // Tag filter
    const tagF = noteTagFilter.value;
    if (tagF) {
        list = list.filter(n => (n.tags || []).includes(tagF));
    }
    // Pinned first
    list.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    return list;
}

function getAllTags() {
    const tags = new Set();
    notes.forEach(n => (n.tags || []).forEach(t => tags.add(t)));
    return [...tags].sort();
}

function updateTagFilter() {
    const current = noteTagFilter.value;
    noteTagFilter.innerHTML = '<option value="">All Tags</option>';
    getAllTags().forEach(t => {
        const opt = document.createElement('option');
        opt.value = t; opt.textContent = t;
        if (t === current) opt.selected = true;
        noteTagFilter.appendChild(opt);
    });
}

function renderNotes() {
    const filtered = getFilteredNotes();
    notesGrid.innerHTML = '';
    notesEmpty.classList.toggle('hidden', filtered.length > 0);

    filtered.forEach(note => {
        const card = document.createElement('div');
        card.className = `note-card${note.pinned ? ' pinned' : ''}`;
        card.draggable = true;
        card.dataset.id = note.id;

        const plainContent = stripHTML(note.content);
        const preview = plainContent.length > 120 ? plainContent.slice(0, 120) + '…' : plainContent;
        const tagsHTML = (note.tags || []).map(t => `<span class="tag">${escapeHTML(t)}</span>`).join('');
        const folderHTML = note.folder ? `<div class="note-card-folder">📂 ${escapeHTML(note.folder)}</div>` : '';

        card.innerHTML = `
            <button class="quick-delete" data-id="${note.id}" title="Delete">🗑️</button>
            <div class="note-card-title">${escapeHTML(note.title || 'Untitled')}</div>
            ${folderHTML}
            <div class="note-card-body">${escapeHTML(preview)}</div>
            <div class="note-card-footer">
                <span class="note-card-date">${new Date(note.updatedAt || note.createdAt).toLocaleDateString()}</span>
                <div class="note-card-tags">${tagsHTML}</div>
            </div>
        `;

        // Open editor
        card.addEventListener('click', (e) => {
            if (e.target.classList.contains('quick-delete')) return;
            openNoteEditor(note.id);
        });

        // Quick delete
        card.querySelector('.quick-delete').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteNote(note.id);
        });

        // Drag & Drop
        card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', note.id);
            card.classList.add('dragging');
        });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));

        notesGrid.appendChild(card);
    });

    updateTagFilter();
}

// Drag & drop into folders
folderList.addEventListener('dragover', e => e.preventDefault());
folderList.addEventListener('drop', e => {
    e.preventDefault();
    const noteId = e.dataTransfer.getData('text/plain');
    const targetFolder = e.target.closest('.folder-item');
    if (!targetFolder || !noteId) return;
    const folder = targetFolder.dataset.folder;
    const note = notes.find(n => n.id === noteId);
    if (note && folder !== 'all') {
        note.folder = folder;
        note.updatedAt = new Date().toISOString();
        save(KEYS.notes, notes);
        renderNotes();
        toast(`Moved to "${folder}"`, 'success');
    }
});

function deleteNote(id) {
    notes = notes.filter(n => n.id !== id);
    save(KEYS.notes, notes);
    renderNotes();
    toast('Note deleted', 'error');
}

/* ---------- Note Editor ---------- */
let autoSaveTimer = null;

function openNoteEditor(id) {
    currentNoteId = id;
    const note = id ? notes.find(n => n.id === id) : null;

    editorTitle.value = note ? note.title : '';
    editorContent.innerHTML = note ? note.content : '';
    renderEditorTags(note ? (note.tags || []) : []);
    populateFolderSelect(editorFolderSelect, note ? note.folder : folders[0]);
    pinNoteBtn.classList.toggle('active-pin', note ? note.pinned : false);
    editorMeta.textContent = note ? `Created: ${new Date(note.createdAt).toLocaleString()} • Updated: ${new Date(note.updatedAt).toLocaleString()}` : '';
    deleteNoteEditorBtn.style.display = id ? '' : 'none';

    editorModal.classList.remove('hidden');
    if (!id) editorTitle.focus();
    startAutoSave();
}

function startAutoSave() {
    clearInterval(autoSaveTimer);
    autoSaveTimer = setInterval(() => {
        if (!editorModal.classList.contains('hidden')) {
            saveCurrentNote(true);
        }
    }, 5000);
}

function saveCurrentNote(silent = false) {
    const title = editorTitle.value.trim();
    const content = editorContent.innerHTML;
    const tags = getEditorTags();
    const folder = editorFolderSelect.value;
    const pinned = pinNoteBtn.classList.contains('active-pin');

    if (!title && !stripHTML(content)) return;

    if (currentNoteId) {
        const note = notes.find(n => n.id === currentNoteId);
        if (note) {
            note.title = title || 'Untitled';
            note.content = content;
            note.tags = tags;
            note.folder = folder;
            note.pinned = pinned;
            note.updatedAt = new Date().toISOString();
        }
    } else {
        const newNote = {
            id: uid(),
            title: title || 'Untitled',
            content,
            tags,
            folder,
            pinned,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        notes.unshift(newNote);
        currentNoteId = newNote.id;
    }

    save(KEYS.notes, notes);
    renderNotes();
    if (!silent) toast('Note saved', 'success');
}

saveNoteBtn.addEventListener('click', () => { saveCurrentNote(); editorModal.classList.add('hidden'); clearInterval(autoSaveTimer); });
closeEditorBtn.addEventListener('click', () => { saveCurrentNote(true); editorModal.classList.add('hidden'); clearInterval(autoSaveTimer); });
deleteNoteEditorBtn.addEventListener('click', () => {
    if (currentNoteId) { deleteNote(currentNoteId); }
    editorModal.classList.add('hidden');
    clearInterval(autoSaveTimer);
});
pinNoteBtn.addEventListener('click', () => pinNoteBtn.classList.toggle('active-pin'));
newNoteBtn.addEventListener('click', () => { currentNoteId = null; openNoteEditor(null); });

/* Rich Text */
rtBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const cmd = btn.dataset.cmd;
        const val = btn.dataset.val || null;
        document.execCommand(cmd, false, val);
        editorContent.focus();
    });
});

/* Tags in editor */
function renderEditorTags(tags) {
    editorTagsContainer.innerHTML = '';
    tags.forEach(t => {
        const span = document.createElement('span');
        span.className = 'editor-tag';
        span.innerHTML = `${escapeHTML(t)} <button data-tag="${escapeHTML(t)}">&times;</button>`;
        span.querySelector('button').addEventListener('click', () => {
            span.remove();
        });
        editorTagsContainer.appendChild(span);
    });
}

function getEditorTags() {
    return [...editorTagsContainer.querySelectorAll('.editor-tag')].map(el => el.textContent.replace('×', '').trim());
}

editorTagInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        const tag = editorTagInput.value.trim();
        if (tag && !getEditorTags().includes(tag)) {
            const tags = getEditorTags();
            tags.push(tag);
            renderEditorTags(tags);
        }
        editorTagInput.value = '';
    }
});

/* Search & Filter */
noteSearch.addEventListener('input', renderNotes);
noteTagFilter.addEventListener('change', renderNotes);

/* ============================================================
   TO-DO LIST
   ============================================================ */
function getFilteredTodos() {
    let list = [...todos];
    const q = todoSearch.value.toLowerCase().trim();
    if (q) list = list.filter(t => t.text.toLowerCase().includes(q));
    const pf = todoPriorityFilter.value;
    if (pf) list = list.filter(t => t.priority === pf);
    const sf = todoStatusFilter.value;
    if (sf === 'pending') list = list.filter(t => !t.completed);
    else if (sf === 'completed') list = list.filter(t => t.completed);
    return list;
}

function renderTodos() {
    const filtered = getFilteredTodos();
    pendingList.innerHTML = '';
    completedList.innerHTML = '';
    let pCount = 0, cCount = 0;

    filtered.forEach(todo => {
        const li = document.createElement('li');
        li.className = `task-item priority-${todo.priority}${todo.completed ? ' completed' : ''}`;

        const now = new Date();
        let metaHTML = '';
        if (todo.dueDate) {
            const due = new Date(todo.dueDate);
            const overdue = !todo.completed && due < now;
            metaHTML += `<span class="task-due${overdue ? ' overdue' : ''}">📅 ${due.toLocaleString()}</span>`;
        }
        if (todo.reminderTime && !todo.completed) {
            metaHTML += `<span class="task-reminder-badge">🔔 ${new Date(todo.reminderTime).toLocaleString()}</span>`;
        }
        if (todo.recurrence && todo.recurrence !== 'none') {
            metaHTML += `<span class="task-recurrence-badge">🔄 ${todo.recurrence}</span>`;
        }
        const pLabel = { high: '🔴 High', medium: '🟡 Medium', low: '🟢 Low' }[todo.priority];
        metaHTML += `<span class="task-priority-label ${todo.priority}">${pLabel}</span>`;

        li.innerHTML = `
            <input type="checkbox" class="task-checkbox" ${todo.completed ? 'checked' : ''}>
            <div class="task-body">
                <div class="task-text">${escapeHTML(todo.text)}</div>
                <div class="task-meta">${metaHTML}</div>
            </div>
            <div class="task-actions">
                <button class="task-action-btn edit" title="Edit">✏️</button>
                <button class="task-action-btn del" title="Delete">🗑️</button>
            </div>
        `;

        // Toggle complete
        li.querySelector('.task-checkbox').addEventListener('change', (e) => {
            const wasCompleted = todo.completed;
            todo.completed = e.target.checked;
            if (todo.completed && !wasCompleted) {
                recordCompletion();
                // Handle recurrence
                if (todo.recurrence && todo.recurrence !== 'none') {
                    createRecurringTask(todo);
                }
            }
            save(KEYS.todos, todos);
            renderTodos();
        });

        // Edit
        li.querySelector('.edit').addEventListener('click', () => openEditTask(todo.id));

        // Delete
        li.querySelector('.del').addEventListener('click', () => {
            todos = todos.filter(t => t.id !== todo.id);
            save(KEYS.todos, todos);
            renderTodos();
            toast('Task deleted', 'error');
        });

        if (todo.completed) { completedList.appendChild(li); cCount++; }
        else { pendingList.appendChild(li); pCount++; }
    });

    pendingCount.textContent = pCount;
    completedCount.textContent = cCount;
    todosEmpty.classList.toggle('hidden', filtered.length > 0);
}

// Add task
addTodoBtn.addEventListener('click', () => {
    const text = todoInput.value.trim();
    if (!text) return;
    todos.unshift({
        id: uid(),
        text,
        priority: todoPriority.value,
        dueDate: todoDue.value || null,
        reminderTime: todoReminder.value || null,
        recurrence: todoRecurrence.value,
        completed: false,
        reminderNotified: false,
        createdAt: new Date().toISOString(),
    });
    save(KEYS.todos, todos);
    renderTodos();
    todoInput.value = ''; todoDue.value = ''; todoReminder.value = '';
    todoRecurrence.value = 'none'; todoPriority.value = 'medium';
    toast('Task added', 'success');
});
todoInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTodoBtn.click(); });

// Edit task
function openEditTask(id) {
    currentEditTodoId = id;
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    editTaskText.value = todo.text;
    editTaskPriority.value = todo.priority;
    editTaskDue.value = todo.dueDate || '';
    editTaskReminder.value = todo.reminderTime || '';
    editTaskRecurrence.value = todo.recurrence || 'none';
    editTaskModal.classList.remove('hidden');
}
cancelEditTask.addEventListener('click', () => editTaskModal.classList.add('hidden'));
saveEditTask.addEventListener('click', () => {
    const todo = todos.find(t => t.id === currentEditTodoId);
    if (todo) {
        todo.text = editTaskText.value.trim() || todo.text;
        todo.priority = editTaskPriority.value;
        todo.dueDate = editTaskDue.value || null;
        todo.reminderTime = editTaskReminder.value || null;
        todo.recurrence = editTaskRecurrence.value;
        todo.reminderNotified = false;
        save(KEYS.todos, todos);
        renderTodos();
        toast('Task updated', 'success');
    }
    editTaskModal.classList.add('hidden');
});

// Recurring tasks
function createRecurringTask(source) {
    const next = { ...source, id: uid(), completed: false, reminderNotified: false, createdAt: new Date().toISOString() };
    if (source.dueDate) {
        const d = new Date(source.dueDate);
        if (source.recurrence === 'daily') d.setDate(d.getDate() + 1);
        else if (source.recurrence === 'weekly') d.setDate(d.getDate() + 7);
        next.dueDate = d.toISOString().slice(0, 16);
    }
    if (source.reminderTime) {
        const r = new Date(source.reminderTime);
        if (source.recurrence === 'daily') r.setDate(r.getDate() + 1);
        else if (source.recurrence === 'weekly') r.setDate(r.getDate() + 7);
        next.reminderTime = r.toISOString().slice(0, 16);
    }
    todos.unshift(next);
    save(KEYS.todos, todos);
    toast(`Recurring task created (${source.recurrence})`, 'info');
}

// Filters
todoSearch.addEventListener('input', renderTodos);
todoPriorityFilter.addEventListener('change', renderTodos);
todoStatusFilter.addEventListener('change', renderTodos);

/* ============================================================
   REMINDERS
   ============================================================ */
function checkReminders() {
    const now = new Date();
    todos.forEach(todo => {
        if (!todo.completed && todo.reminderTime && !todo.reminderNotified) {
            if (now >= new Date(todo.reminderTime)) {
                showReminder(todo.text);
                todo.reminderNotified = true;
                save(KEYS.todos, todos);
                // Browser notification
                if (Notification.permission === 'granted') {
                    new Notification('NoteFlow Reminder', { body: todo.text, icon: '📝' });
                }
            }
        }
    });
}

function showReminder(text) {
    reminderText.textContent = text;
    reminderModal.classList.remove('hidden');
    // Play sound
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); setTimeout(() => { osc.stop(); ctx.close(); }, 250);
    } catch {}
}

dismissReminder.addEventListener('click', () => reminderModal.classList.add('hidden'));

// Request notification permission
if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
}

// Check every 15 seconds
setInterval(checkReminders, 15000);

/* ============================================================
   ANALYTICS & STREAKS
   ============================================================ */
function recordCompletion() {
    const today = todayStr();
    if (!analyticsData.dailyCompletions[today]) analyticsData.dailyCompletions[today] = 0;
    analyticsData.dailyCompletions[today]++;
    analyticsData.lastActiveDate = today;
    save(KEYS.analytics, analyticsData);
    updateStreak();
}

function updateStreak() {
    const today = todayStr();
    if (streakData.lastDate === today) return; // already counted today

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    if (streakData.lastDate === yesterdayStr || !streakData.lastDate) {
        streakData.count++;
    } else if (streakData.lastDate !== today) {
        streakData.count = 1; // reset
    }
    streakData.lastDate = today;
    save(KEYS.streak, streakData);
    renderStreakBadges();
}

function renderStreakBadges() {
    // Check if streak is still valid
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().slice(0, 10);
    if (streakData.lastDate && streakData.lastDate !== today && streakData.lastDate !== yStr) {
        streakData.count = 0;
        save(KEYS.streak, streakData);
    }

    streakCountSidebar.textContent = streakData.count;
    streakCountMobile.textContent = streakData.count;
}

function renderAnalytics() {
    // Streak
    statStreak.textContent = streakData.count;

    // Completed today
    const today = todayStr();
    const doneToday = analyticsData.dailyCompletions[today] || 0;
    statCompletedToday.textContent = doneToday;

    // Totals
    statTotalNotes.textContent = notes.length;
    statTotalTasks.textContent = todos.length;

    // Weekly chart
    weeklyChart.innerHTML = '';
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weekData = [];
    let maxVal = 1;
    for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const val = analyticsData.dailyCompletions[key] || 0;
        weekData.push({ label: days[d.getDay()], val, key });
        if (val > maxVal) maxVal = val;
    }
    weekData.forEach(item => {
        const wrapper = document.createElement('div');
        wrapper.className = 'bar-wrapper';
        const heightPercent = (item.val / maxVal) * 100;
        wrapper.innerHTML = `
            <span class="bar-value">${item.val}</span>
            <div class="bar" style="height:${Math.max(heightPercent, 3)}%"></div>
            <span class="bar-label">${item.label}</span>
        `;
        weeklyChart.appendChild(wrapper);
    });

    // Progress ring – today's progress (tasks created vs completed today)
    const todaysTasks = todos.filter(t => t.createdAt && t.createdAt.startsWith(today));
    const todaysCompleted = todos.filter(t => t.completed && t.createdAt && t.createdAt.startsWith(today));
    const total = todaysTasks.length || 1;
    const pct = Math.round((todaysCompleted.length / total) * 100);
    const circumference = 2 * Math.PI * 54; // r=54
    progressRingFill.style.strokeDashoffset = circumference - (circumference * pct / 100);
    progressPercent.textContent = `${pct}%`;
}

/* ============================================================
   INIT
   ============================================================ */
function init() {
    renderFolders();
    renderNotes();
    renderTodos();
    renderStreakBadges();
    checkReminders();

    // Check streak validity on load
    const today = todayStr();
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    const yStr = yesterday.toISOString().slice(0, 10);
    if (streakData.lastDate && streakData.lastDate !== today && streakData.lastDate !== yStr) {
        streakData.count = 0;
        save(KEYS.streak, streakData);
        renderStreakBadges();
    }
}

init();

})();
