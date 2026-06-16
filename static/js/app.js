// --- GLOBAL STATE ---
let releaseUpdates = [];
let filteredUpdates = [];
let selectedUpdate = null;
let currentFilter = 'all';
let currentTemplate = 'professional';
let readUpdates = new Set();

// --- CONSTANTS ---
const TWITTER_CHAR_LIMIT = 280;
const T_CO_URL_LENGTH = 23;

// --- DOM ELEMENTS ---
const btnRefresh = document.getElementById('btn-refresh');
const btnRetry = document.getElementById('btn-retry');
const btnExport = document.getElementById('btn-export');
const syncStatus = document.getElementById('sync-status');
const timelineContainer = document.getElementById('timeline-container');
const feedLoader = document.getElementById('feed-loader');
const feedError = document.getElementById('feed-error');
const feedEmpty = document.getElementById('feed-empty');

// Stats elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statIssues = document.getElementById('stat-issues');
const statChanges = document.getElementById('stat-changes');

// Search & filter
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const filterChips = document.querySelectorAll('.filter-chip');

// Drawer elements
const tweetDrawer = document.getElementById('tweet-drawer');
const drawerClose = document.getElementById('drawer-close');
const previewBadge = document.getElementById('preview-badge');
const previewDate = document.getElementById('preview-date');
const previewSnippet = document.getElementById('preview-snippet');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const progressCircle = document.getElementById('progress-circle');
const mockupBody = document.getElementById('mockup-body');
const mockupCardTitle = document.getElementById('mockup-card-title');
const btnCopyTweet = document.getElementById('btn-copy-tweet');
const btnPublishTweet = document.getElementById('btn-publish-tweet');
const presetButtons = document.querySelectorAll('.btn-preset');
const btnTheme = document.getElementById('btn-theme');
const themeIndicator = document.querySelector('.theme-indicator');

// --- INIT APP ---
document.addEventListener('DOMContentLoaded', () => {
    // Load saved theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
        updateThemeUI(true);
    } else {
        updateThemeUI(false);
    }
    
    // Load saved read updates
    const savedRead = localStorage.getItem('read_updates');
    if (savedRead) {
        try {
            readUpdates = new Set(JSON.parse(savedRead));
        } catch(e) {
            readUpdates = new Set();
        }
    }
    
    setupEventListeners();
    fetchFeedData();
});

// --- EVENT LISTENERS ---
function setupEventListeners() {
    // Refresh feed
    btnRefresh.addEventListener('click', fetchFeedData);
    btnRetry.addEventListener('click', fetchFeedData);
    btnExport.addEventListener('click', exportToCSV);
    
    // Theme toggle
    btnTheme.addEventListener('click', toggleTheme);
    if (themeIndicator) {
        themeIndicator.addEventListener('click', toggleTheme);
    }
    
    // Live Search
    searchInput.addEventListener('input', handleSearch);
    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchClear.style.display = 'none';
        applyFilters();
    });

    // Category Filter Chips
    filterChips.forEach(chip => {
        chip.addEventListener('click', (e) => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            currentFilter = chip.dataset.filter;
            applyFilters();
        });
    });

    // Drawer Close
    drawerClose.addEventListener('click', closeDrawer);

    // Tweet Textarea Input (Update char counts, progress circle, and live mockup)
    tweetTextarea.addEventListener('input', () => {
        updateComposerMetrics(tweetTextarea.value);
    });

    // Template Selector Buttons
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            presetButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTemplate = btn.dataset.template;
            
            if (selectedUpdate) {
                const tweetText = generateTweetText(selectedUpdate, currentTemplate);
                tweetTextarea.value = tweetText;
                updateComposerMetrics(tweetText);
            }
        });
    });

    // Copy Tweet Content
    btnCopyTweet.addEventListener('click', () => {
        const text = tweetTextarea.value;
        if (!text) return;
        
        navigator.clipboard.writeText(text)
            .then(() => showToast('success', 'Tweet copied to clipboard!'))
            .catch(() => showToast('error', 'Failed to copy text.'));
    });

    // Publish Tweet (X Web Intent)
    btnPublishTweet.addEventListener('click', () => {
        const text = tweetTextarea.value;
        if (!text) return;
        
        const textLen = calculateTwitterLength(text);
        if (textLen > TWITTER_CHAR_LIMIT) {
            showToast('error', 'Tweet exceeds character limit.');
            return;
        }
        
        const urlEncoded = encodeURIComponent(text);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${urlEncoded}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        showToast('info', 'Opened Twitter compositor.');
    });
}

// --- DATA FETCHING ---
async function fetchFeedData() {
    showLoadingState();
    try {
        const response = await fetch('/api/feed');
        const data = await response.json();
        
        if (data.status === 'success') {
            releaseUpdates = data.updates;
            updateStats(releaseUpdates);
            applyFilters();
            
            // Update Sync Status
            const formattedTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            syncStatus.innerHTML = `<i class="fa-solid fa-clock-rotate-left"></i> Synced at ${formattedTime}`;
            showToast('success', 'Successfully synchronized BigQuery release notes!');
        } else {
            showErrorState(data.message || 'An error occurred while fetching the release notes.');
        }
    } catch (error) {
        showErrorState('Network connection error. Please try again.');
    } finally {
        hideLoadingState();
    }
}

// --- CORE LOGIC: FILTER & SEARCH ---
function handleSearch() {
    if (searchInput.value.trim().length > 0) {
        searchClear.style.display = 'flex';
    } else {
        searchClear.style.display = 'none';
    }
    applyFilters();
}

function applyFilters() {
    const searchVal = searchInput.value.toLowerCase().trim();
    
    filteredUpdates = releaseUpdates.filter(update => {
        // 1. Filter by category chip
        if (currentFilter !== 'all') {
            const matchesCategory = update.type.toLowerCase().includes(currentFilter);
            if (!matchesCategory) return false;
        }
        
        // 2. Filter by search term
        if (searchVal) {
            const textMatch = update.text.toLowerCase().includes(searchVal);
            const dateMatch = update.date.toLowerCase().includes(searchVal);
            const typeMatch = update.type.toLowerCase().includes(searchVal);
            return textMatch || dateMatch || typeMatch;
        }
        
        return true;
    });

    renderTimeline();
}

// --- RENDER DYNAMIC TIMELINE ---
function renderTimeline() {
    timelineContainer.innerHTML = '';
    
    if (filteredUpdates.length === 0) {
        feedEmpty.style.display = 'flex';
        return;
    }
    feedEmpty.style.display = 'none';

    // Group items by date to create an elegant vertical grouped timeline
    const dateGroups = {};
    filteredUpdates.forEach(update => {
        if (!dateGroups[update.date]) {
            dateGroups[update.date] = [];
        }
        dateGroups[update.date].push(update);
    });

    Object.keys(dateGroups).forEach(date => {
        // Create Date Group Header
        const groupEl = document.createElement('div');
        groupEl.className = 'timeline-date-group';
        groupEl.innerHTML = `
            <div class="timeline-date-title">
                <i class="fa-regular fa-calendar-check"></i>
                <span>${date}</span>
            </div>
        `;
        timelineContainer.appendChild(groupEl);

        // Append item cards under this date group
        dateGroups[date].forEach(update => {
            const isSelected = selectedUpdate && selectedUpdate.id === update.id;
            const isRead = readUpdates.has(update.id);
            
            const cardEl = document.createElement('div');
            cardEl.className = 'timeline-item';
            cardEl.innerHTML = `
                <div class="timeline-badge-node" style="border-color: var(--cat-${update.type.toLowerCase()}-icon)"></div>
                <div class="timeline-card ${isSelected ? 'selected' : ''} ${isRead ? 'read' : ''}" data-id="${update.id}">
                    <div class="card-header-meta">
                        <span class="type-badge badge-${update.type.toLowerCase()}">
                            ${getBadgeIcon(update.type)} ${update.type}
                        </span>
                        <div class="card-actions" style="display: flex; align-items: center; gap: 8px;">
                            <span class="read-status-badge" style="display: ${isRead ? 'inline-flex' : 'none'}" title="You have viewed this update">
                                <i class="fa-solid fa-circle-check"></i> Seen
                            </span>
                            <button class="btn-card-action copy-card-action" title="Copy to Clipboard">
                                <i class="fa-solid fa-copy"></i>
                            </button>
                            <button class="btn-card-action tweet-action" title="Compose Tweet">
                                <i class="fa-brands fa-x-twitter"></i>
                            </button>
                        </div>
                    </div>
                    <div class="card-body">
                        ${update.content}
                    </div>
                </div>
            `;

            // Card Click Handler (Select update and open composer drawer)
            const card = cardEl.querySelector('.timeline-card');
            card.addEventListener('click', (e) => {
                // Ignore if clicked on an anchor link inside card
                if (e.target.tagName.toLowerCase() === 'a') return;
                
                selectUpdate(update);
            });

            // Copy card text to clipboard click handler
            const copyCardBtn = cardEl.querySelector('.copy-card-action');
            copyCardBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent card selection triggering
                navigator.clipboard.writeText(update.text)
                    .then(() => showToast('success', 'Update copied to clipboard!'))
                    .catch(() => showToast('error', 'Failed to copy.'));
            });

            // Specific Tweet button click handler
            const tweetBtn = cardEl.querySelector('.tweet-action');
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent duplicate card click triggering
                selectUpdate(update);
            });

            timelineContainer.appendChild(cardEl);
        });
    });
}

function getBadgeIcon(type) {
    switch(type.toLowerCase()) {
        case 'feature': return '<i class="fa-solid fa-wand-magic-sparkles"></i>';
        case 'issue': return '<i class="fa-solid fa-circle-exclamation"></i>';
        case 'changed': return '<i class="fa-solid fa-sliders"></i>';
        case 'deprecated': return '<i class="fa-solid fa-ban"></i>';
        default: return '<i class="fa-solid fa-circle-info"></i>';
    }
}

// --- CARD SELECTION & DRAWER CONTROLS ---
function selectUpdate(update) {
    selectedUpdate = update;
    
    // Highlight Card and Mark as Read
    if (!readUpdates.has(update.id)) {
        readUpdates.add(update.id);
        localStorage.setItem('read_updates', JSON.stringify([...readUpdates]));
    }
    
    document.querySelectorAll('.timeline-card').forEach(card => {
        card.classList.remove('selected');
        if (card.dataset.id === update.id) {
            card.classList.add('selected');
            card.classList.add('read');
            const seenBadge = card.querySelector('.read-status-badge');
            if (seenBadge) seenBadge.style.display = 'inline-flex';
        }
    });

    // Populate drawer elements
    previewBadge.className = `type-badge badge-${update.type.toLowerCase()}`;
    previewBadge.innerHTML = `${getBadgeIcon(update.type)} ${update.type}`;
    previewDate.textContent = update.date;
    previewSnippet.innerHTML = update.content;

    // Reset default active template
    currentTemplate = 'professional';
    presetButtons.forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.template === 'professional') {
            btn.classList.add('active');
        }
    });

    // Pre-populate tweet editor
    const tweetText = generateTweetText(update, currentTemplate);
    tweetTextarea.value = tweetText;
    updateComposerMetrics(tweetText);

    // Mockup card title update
    mockupCardTitle.textContent = `BigQuery Update: ${update.type}`;

    // Slide open drawer
    openDrawer();
}

function openDrawer() {
    document.body.classList.add('drawer-open');
}

function closeDrawer() {
    document.body.classList.remove('drawer-open');
    // Remove highlighted card
    document.querySelectorAll('.timeline-card').forEach(card => {
        card.classList.remove('selected');
    });
    selectedUpdate = null;
}

// --- TWEET BUILDER & LENGTH METRICS ---
function generateTweetText(update, templateName) {
    const date = update.date;
    const type = update.type.toUpperCase();
    const link = update.link || "https://cloud.google.com/bigquery/docs/release-notes";
    const text = update.text;
    
    let prefix = "";
    let suffix = "";
    
    if (templateName === 'professional') {
        prefix = `BigQuery Update (${date}) | [${type}]: `;
        suffix = `\n\nRead details: ${link}`;
    } else if (templateName === 'hype') {
        prefix = `🔥 New BigQuery release (${date}) 🔥\n\n[${type}]: `;
        suffix = `\n\n👉 Details: ${link} #GoogleCloud #BigQuery`;
    } else { // minimal
        prefix = `BigQuery [${type}] (${date}): `;
        suffix = ` ${link}`;
    }
    
    // Calculate character limits taking into account X/Twitter's t.co wrapping
    const prefixLength = prefix.length;
    const suffixLength = suffix.replace(link, "12345678901234567890123").length;
    
    const availableLength = TWITTER_CHAR_LIMIT - prefixLength - suffixLength;
    
    let cleanText = text;
    if (cleanText.length > availableLength) {
        cleanText = cleanText.substring(0, availableLength - 3) + "...";
    }
    
    return `${prefix}${cleanText}${suffix}`;
}

// Calculate length of tweet using Twitter rules (URLs always equal 23 chars)
function calculateTwitterLength(text) {
    // Regex matching HTTP or HTTPS urls
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    
    let simulatedText = text;
    const urls = text.match(urlRegex);
    
    if (urls) {
        urls.forEach(url => {
            simulatedText = simulatedText.replace(url, "12345678901234567890123");
        });
    }
    
    return simulatedText.length;
}

function updateComposerMetrics(text) {
    const length = calculateTwitterLength(text);
    charCounter.textContent = `${length} / ${TWITTER_CHAR_LIMIT}`;
    
    // Live mockup update
    mockupBody.textContent = text;
    
    // SVG Circular progress bar calculation
    const radius = 11;
    const circumference = 2 * Math.PI * radius; // ~69.11
    
    progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    
    if (length > TWITTER_CHAR_LIMIT) {
        progressCircle.style.stroke = '#ef4444'; // Red
        charCounter.style.color = '#ef4444';
        btnPublishTweet.disabled = true;
        btnPublishTweet.style.opacity = 0.5;
        
        // Overflow dash calculation
        progressCircle.style.strokeDashoffset = 0;
    } else {
        btnPublishTweet.disabled = length === 0;
        btnPublishTweet.style.opacity = length === 0 ? 0.5 : 1;
        charCounter.style.color = 'var(--text-secondary)';
        
        if (length > TWITTER_CHAR_LIMIT - 20) {
            progressCircle.style.stroke = '#f59e0b'; // Orange alert
        } else {
            progressCircle.style.stroke = '#1d9bf0'; // Twitter Blue
        }
        
        const offset = circumference - (Math.min(length, TWITTER_CHAR_LIMIT) / TWITTER_CHAR_LIMIT) * circumference;
        progressCircle.style.strokeDashoffset = offset;
    }
}

// --- STATS COMPILER ---
function updateStats(updates) {
    statTotal.textContent = updates.length;
    
    const features = updates.filter(u => u.type.toLowerCase() === 'feature').length;
    const issues = updates.filter(u => u.type.toLowerCase() === 'issue').length;
    const changes = updates.filter(u => ['changed', 'deprecated'].includes(u.type.toLowerCase())).length;
    
    animateNumber(statTotal, updates.length);
    animateNumber(statFeatures, features);
    animateNumber(statIssues, issues);
    animateNumber(statChanges, changes);
}

function animateNumber(element, target) {
    let current = 0;
    const duration = 800; // ms
    const stepTime = Math.max(Math.floor(duration / (target || 1)), 25);
    
    if (target === 0) {
        element.textContent = 0;
        return;
    }

    const timer = setInterval(() => {
        current += Math.ceil(target / (duration / stepTime));
        if (current >= target) {
            element.textContent = target;
            clearInterval(timer);
        } else {
            element.textContent = current;
        }
    }, stepTime);
}

// --- TOAST NOTIFICATIONS ---
function showToast(type, message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = '<i class="fa-solid fa-circle-info"></i>';
    if (type === 'success') icon = '<i class="fa-solid fa-circle-check"></i>';
    if (type === 'error') icon = '<i class="fa-solid fa-circle-exclamation"></i>';
    
    toast.innerHTML = `
        ${icon}
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto dismiss after 4 seconds
    setTimeout(() => {
        toast.classList.add('toast-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 4000);
}

// --- UTILITY STATES ---
function showLoadingState() {
    feedLoader.style.display = 'flex';
    feedError.style.display = 'none';
    feedEmpty.style.display = 'none';
    btnRefresh.querySelector('.spinner-icon').classList.add('loading');
    btnRefresh.disabled = true;
}

function hideLoadingState() {
    feedLoader.style.display = 'none';
    btnRefresh.querySelector('.spinner-icon').classList.remove('loading');
    btnRefresh.disabled = false;
}

function showErrorState(msg) {
    feedError.style.display = 'flex';
    document.getElementById('error-message').textContent = msg;
    timelineContainer.innerHTML = '';
}

// --- EXPORT TO CSV ---
function exportToCSV() {
    if (filteredUpdates.length === 0) {
        showToast('error', 'No updates to export.');
        return;
    }
    
    // CSV Headers: Date, Type, Update Text, Link
    const headers = ['Date', 'Type', 'Update Text', 'Link'];
    
    const rows = filteredUpdates.map(upd => [
        upd.date,
        upd.type,
        upd.text.replace(/"/g, '""'), // Escape double quotes
        upd.link
    ]);
    
    // Build CSV string
    let csvContent = headers.map(h => `"${h}"`).join(',') + '\n';
    rows.forEach(row => {
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
    });
    
    // Create download trigger
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `bigquery_release_notes_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast('success', `Exported ${filteredUpdates.length} updates to CSV!`);
}

// --- THEME SWITCHER ---
function toggleTheme() {
    document.body.classList.toggle('light-mode');
    const isLight = document.body.classList.contains('light-mode');
    
    // Save theme preference
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
    
    updateThemeUI(isLight);
    showToast('info', `${isLight ? 'Light' : 'Dark'} mode activated!`);
}

function updateThemeUI(isLight) {
    const themeIcon = btnTheme.querySelector('i');
    const themeText = btnTheme.querySelector('span');
    const sidebarIcon = themeIndicator ? themeIndicator.querySelector('i') : null;
    
    if (isLight) {
        if (themeIcon) themeIcon.className = 'fa-solid fa-sun';
        if (themeText) themeText.textContent = 'Light Mode';
        if (sidebarIcon) sidebarIcon.className = 'fa-solid fa-sun';
    } else {
        if (themeIcon) themeIcon.className = 'fa-solid fa-moon';
        if (themeText) themeText.textContent = 'Dark Mode';
        if (sidebarIcon) sidebarIcon.className = 'fa-solid fa-moon';
    }
}
