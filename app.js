/* ───────────────────────────────────────────────────────────────────────────
   PULSE — News Dashboard App Logic
   Fetches RSS via rss2json.com proxy, renders news cards, manages state
   ─────────────────────────────────────────────────────────────────────────── */

// ── State ─────────────────────────────────────────────────────────────────────
const STATE = {
  category: 'all',
  articles:  [],
  filtered:  [],
  bookmarks: JSON.parse(localStorage.getItem('pulse_bookmarks') || '[]'),
  page: 0,
  loading: false,
  searchQuery: '',
  theme: localStorage.getItem('pulse_theme') || 'dark',

  // Personalization Engine Settings
  agentIncludes: localStorage.getItem('pulse_agent_includes') || '',
  agentExcludes: localStorage.getItem('pulse_agent_excludes') || '',
  agentThreshold: parseInt(localStorage.getItem('pulse_agent_threshold') || '20', 10),
  
  // Console logging state
  agentLogs: []
};

// ── Utility ───────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

function timeAgo(dateStr) {
  const now  = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff/60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`;
  return `${Math.floor(diff/86400)}d ago`;
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || div.innerText || '';
}

function cleanDesc(desc) {
  return stripHtml(desc).replace(/\[.*?\]/g, '').trim().slice(0, 200);
}

// ── Agent Console Logger ──────────────────────────────────────────────────────
function logAgent(msg, type = 'info') {
  const consoleBody = $('agent-console-body');
  if (!consoleBody) return;

  const timestamp = new Date().toLocaleTimeString([], { hour12: false });
  let colorClass = 'text-muted';
  if (type === 'success') colorClass = 'text-success';
  if (type === 'warn') colorClass = 'text-accent';
  if (type === 'error') colorClass = 'text-danger';

  const line = document.createElement('div');
  line.className = `console-line ${colorClass}`;
  line.textContent = `[${timestamp}] ${msg}`;
  consoleBody.appendChild(line);

  // Limit lines
  while (consoleBody.children.length > 50) {
    consoleBody.removeChild(consoleBody.firstChild);
  }

  consoleBody.scrollTop = consoleBody.scrollHeight;
}

// ── Smart Categorization Rules ───────────────────────────────────────────────
const CATEGORY_KEYWORDS = {
  ai: [
    'ai', 'artificial intelligence', 'chatgpt', 'openai', 'claude', 'anthropic', 
    'gemini', 'llm', 'deep learning', 'machine learning', 'generative ai', 
    'nvidia', 'copilot', 'midjourney', 'robotics'
  ],
  geopolitics: [
    'geopolitics', 'geopolitical', 'foreign policy', 'sanctions', 'diplomacy', 
    'nato', 'united nations', 'treaty', 'biden', 'putin', 'xi jinping', 
    'taiwan', 'border dispute', 'military aid', 'gaza', 'ukraine', 'summit',
    'sanction', 'election', 'diplomat'
  ],
  mutualfunds: [
    'mutual fund', 'index fund', 'sip', 'expense ratio', 'etf', 'morningstar', 
    'capital gains', 'debt fund', 'equity fund', 'mutualfunds', 'mutualfunds'
  ],
  investments: [
    'investing', 'investment', 'stocks', 'shares', 'nasdaq', 'nyse', 's&p 500', 
    'yield', 'dividend', 'portfolio', 'bear market', 'bull market', 'wall street',
    'stock market', 'ipo', 'equities', 'cryptocurrency', 'bitcoin'
  ],
  finance: [
    'inflation', 'gdp', 'interest rates', 'fed', 'central bank', 'currency', 
    'recession', 'revenue', 'profit', 'deficit', 'banking', 'economy', 'economic'
  ]
};

function getCategoryByContent(title, desc, feedCategory) {
  const content = `${title} ${desc}`.toLowerCase();

  // 1. Check AI
  if (CATEGORY_KEYWORDS.ai.some(kw => content.includes(kw))) {
    return 'ai';
  }
  // 2. Check Geopolitics
  if (CATEGORY_KEYWORDS.geopolitics.some(kw => content.includes(kw))) {
    return 'geopolitics';
  }
  // 3. Check Mutual Funds
  if (CATEGORY_KEYWORDS.mutualfunds.some(kw => content.includes(kw))) {
    return 'mutualfunds';
  }
  // 4. Check Investments
  if (CATEGORY_KEYWORDS.investments.some(kw => content.includes(kw))) {
    return 'investments';
  }
  // 5. Check Finance
  if (CATEGORY_KEYWORDS.finance.some(kw => content.includes(kw))) {
    return 'finance';
  }

  // Fallback to feed category mappings
  if (feedCategory === 'technology' || feedCategory === 'tech') return 'tech';
  return feedCategory;
}

function getCatColors(cat) {
  const colors = {
    finance: 'finance',
    tech: 'tech',
    ai: 'ai',
    geopolitics: 'geopolitics',
    investments: 'investments',
    mutualfunds: 'mutualfunds'
  };
  return colors[cat] || 'all';
}

function getCatLabel(cat) {
  const labels = {
    finance: '💰 Finance',
    tech: '💻 Tech',
    ai: '🤖 AI',
    geopolitics: '🌍 Geopolitics',
    investments: '📈 Investments',
    mutualfunds: '🐷 Mutual Funds'
  };
  return labels[cat] || '🌐 Global';
}

function getPlaceholder(cat) {
  return CONFIG.PLACEHOLDERS[cat] || CONFIG.PLACEHOLDERS.default;
}

function extractImage(item) {
  if (item.thumbnail && item.thumbnail.startsWith('http')) return item.thumbnail;
  if (item.enclosure && item.enclosure.link) return item.enclosure.link;
  const match = (item.content || item.description || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match) return match[1];
  return null;
}

function showToast(msg, icon = '✅') {
  const t = $('toast');
  t.innerHTML = `${icon} ${msg}`;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

// ── Theme ─────────────────────────────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  $('theme-toggle').textContent = theme === 'dark' ? '☀️' : '🌙';
  localStorage.setItem('pulse_theme', theme);
}

applyTheme(STATE.theme);

$('theme-toggle').addEventListener('click', () => {
  STATE.theme = STATE.theme === 'dark' ? 'light' : 'dark';
  applyTheme(STATE.theme);
});

// ── Personalization Score Calculation ───────────────────────────────────────
function calculateRelevance(article) {
  let score = 50; // default baseline score
  const text = `${article.title} ${article.desc}`.toLowerCase();

  // Exclude Keywords Filter (Instant filter out)
  if (STATE.agentExcludes.trim()) {
    const excludes = STATE.agentExcludes.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
    if (excludes.some(ex => text.includes(ex))) {
      return 0; // immediate exclusion
    }
  }

  // Include Keywords Boost
  if (STATE.agentIncludes.trim()) {
    const includes = STATE.agentIncludes.split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
    includes.forEach(inc => {
      if (text.includes(inc)) {
        score += 20; // boost score
      }
    });
  }

  // Normalize score max to 100
  return Math.min(score, 100);
}

// ── Data Fetch ─────────────────────────────────────────────────────────────────
async function fetchNewsData() {
  try {
    const res = await fetch('/news_data.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    return data || [];
  } catch (e) {
    logAgent(`Error reading backend JSON data: ${e.message}`, 'error');
    return [];
  }
}

async function triggerAgent() {
  try {
    const t = $('toast');
    t.innerHTML = '🔄 Agent searching the web...';
    t.classList.add('show');
    
    logAgent('Triggering backend agent search via Tavily API...', 'info');
    const res = await fetch('/api/refresh_news', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ includes: STATE.agentIncludes })
    });
    const data = await res.json();
    logAgent(`Agent response: ${data.message}`, data.status === 'success' ? 'success' : 'error');
    
    t.classList.remove('show');
    if (data.status === 'success') {
      showToast('Agent finished searching! Reloading news...', '✅');
      // Wait a moment for the server to write new data, then reload
      await new Promise(resolve => setTimeout(resolve, 500));
      await loadAllFeeds(STATE.category);
    }
  } catch (e) {
    logAgent(`Error triggering agent: ${e.message}`, 'error');
    showToast('Failed to trigger agent.', '❌');
  }
}

async function loadAllFeeds(category) {
  STATE.loading = true;
  STATE.articles = [];
  STATE.page = 0;

  renderSkeletons();

  logAgent(`Agent initialized. Searching web for latest news in: [${category.toUpperCase()}]`, 'info');

  let all = await fetchNewsData();

  if (category !== 'all') {
    all = all.filter(a => a.category === category);
  }

  logAgent(`Fetched ${all.length} total raw feed items. Filtering and analyzing content...`, 'info');

  // Deduplicate by title
  const seen = new Set();
  all = all
    .filter(a => a.title && a.link)
    .filter(a => {
      const key = a.title.slice(0, 60).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

  // Apply Agent Personalization Score & Filtering
  let passedCount = 0;
  let excludedCount = 0;

  all = all.map(article => {
    const score = calculateRelevance(article);
    return { ...article, relevance: score };
  });

  // Filter based on threshold
  all = all.filter(article => {
    if (article.relevance < STATE.agentThreshold) {
      excludedCount++;
      return false;
    }
    passedCount++;
    return true;
  });

  // Sort: prioritize date but bubble up high relevance stories
  all.sort((a, b) => {
    // Relevance boost sorting
    if (b.relevance !== a.relevance && (b.relevance >= 70 || a.relevance >= 70)) {
      return b.relevance - a.relevance;
    }
    return new Date(b.date) - new Date(a.date);
  });

  STATE.articles = all;
  STATE.loading = false;

  // Update Agent Panel metrics
  $('metric-fetched').textContent = passedCount + excludedCount;
  $('metric-filtered').textContent = passedCount;
  
  const avgRelevance = passedCount 
    ? Math.round(all.reduce((sum, item) => sum + item.relevance, 0) / passedCount)
    : 100;
  $('metric-score').textContent = `${avgRelevance}%`;

  logAgent(`Smart Classifier routed: AI (${all.filter(a=>a.category==='ai').length}), Geopolitics (${all.filter(a=>a.category==='geopolitics').length}), Mutual Funds (${all.filter(a=>a.category==='mutualfunds').length}).`, 'success');
  logAgent(`Personalization applied. ${passedCount} stories passed, ${excludedCount} filtered below ${STATE.agentThreshold}% threshold.`, 'success');

  applySearch();
}

// ── Render ─────────────────────────────────────────────────────────────────────
function renderSkeletons() {
  $('hero-card').className = 'hero-skeleton skeleton';
  $('hero-card').innerHTML = '';
  const grid = $('news-grid');
  grid.innerHTML = Array(6).fill(0)
    .map(() => `<div class="card-skeleton skeleton"></div>`).join('');
  $('load-more-btn').classList.remove('visible');
}

function renderHero(article) {
  const img = article.image || getPlaceholder(article.category);
  const catClass = getCatColors(article.category);
  const catLabel = getCatLabel(article.category);
  const isBookmarked = STATE.bookmarks.some(b => b.id === article.id);

  $('hero-card').className = '';
  $('hero-card').innerHTML = `
    <img class="hero-img" src="${img}" alt="${article.title}"
         onerror="this.src='${getPlaceholder(article.category)}'">
    <div class="hero-overlay"></div>
    <div class="hero-content">
      <div class="hero-meta">
        <span class="cat-badge ${catClass}">${catLabel}</span>
        <span class="hero-source">${article.icon} ${article.source} · ${timeAgo(article.date)}</span>
      </div>
      <h1 class="hero-title">${article.title}</h1>
      <p class="hero-desc">${article.desc}</p>
      <div class="hero-actions">
        <a class="btn-primary" href="${article.link}" target="_blank" rel="noopener">
          Read Story →
        </a>
        <button class="btn-ghost" id="hero-bm-btn" data-id="${article.id}">
          ${isBookmarked ? 'Saved 🔖' : 'Save 🔖'}
        </button>
      </div>
    </div>
  `;

  $('hero-card').addEventListener('click', e => {
    if (e.target.closest('a, button')) return;
    openModal(article);
  });

  $('hero-bm-btn').addEventListener('click', e => {
    e.stopPropagation();
    toggleBookmark(article);
    renderHero(article);
  });
}

// ── Summary Rendering ───────────────────────────────────────────────────────
function generateCategorySummaries(articles) {
  const categories = {};
  
  // Group articles by category
  articles.forEach(article => {
    const cat = article.category;
    if (!categories[cat]) {
      categories[cat] = [];
    }
    categories[cat].push(article);
  });

  // Generate detailed summaries for each category
  const summaries = {};
  const categoryOrder = ['finance', 'tech', 'ai', 'geopolitics', 'investments', 'mutualfunds'];
  
  categoryOrder.forEach(cat => {
    if (categories[cat] && categories[cat].length > 0) {
      const topArticles = categories[cat].slice(0, 5); // Top 5 articles per category
      const headlines = topArticles.map((a, idx) => {
        const cleanDesc = a.desc.replace(/<[^>]*>/g, '').substring(0, 80) + '...';
        return `${idx + 1}. ${a.title}`;
      });
      
      const keyPoints = topArticles.slice(0, 3).map(a => {
        const desc = a.desc.replace(/<[^>]*>/g, '').substring(0, 100);
        return desc.length > 80 ? desc.substring(0, 80) + '...' : desc;
      });
      
      summaries[cat] = {
        count: categories[cat].length,
        headlines: headlines,
        keyPoints: keyPoints,
        label: getCatLabel(cat),
        topArticles: topArticles.slice(0, 3)
      };
    }
  });

  return summaries;
}

function renderSummarySection(articles) {
  const summaries = generateCategorySummaries(articles);
  const summaryGrid = $('summary-grid');
  
  if (!summaryGrid) return;
  
  summaryGrid.innerHTML = '';
  
  if (Object.keys(summaries).length === 0) {
    summaryGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 20px;">No articles to summarize</div>';
    return;
  }

  Object.entries(summaries).forEach(([category, data]) => {
    const item = document.createElement('div');
    item.className = 'summary-item';
    
    const emoji = {
      finance: '💰',
      tech: '💻',
      ai: '🤖',
      geopolitics: '🌍',
      investments: '📈',
      mutualfunds: '🐷'
    }[category] || '📰';
    
    // Build detailed summary HTML
    const headlinesHtml = data.headlines.slice(0, 3).map(h => `<div style="font-size: 12px; margin: 6px 0; color: var(--text-secondary);">• ${h}</div>`).join('');
    
    item.innerHTML = `
      <div class="summary-category">
        <span class="summary-emoji">${emoji}</span>
        <span class="summary-cat-name">${category.charAt(0).toUpperCase() + category.slice(1)}</span>
        <span class="summary-count">${data.count}</span>
      </div>
      <div style="margin-top: 12px;">
        ${headlinesHtml}
      </div>
      <div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 11px; color: var(--text-muted);">
        ${data.keyPoints.map((p, i) => `<div style="margin: 4px 0;">→ ${p}</div>`).join('')}
      </div>
    `;
    
    summaryGrid.appendChild(item);
  });
}

function renderNewsGrid(articles) {
  const grid = $('news-grid');
  const start = STATE.page * CONFIG.ARTICLES_PER_PAGE;
  const slice = articles.slice(start, start + CONFIG.ARTICLES_PER_PAGE);

  if (STATE.page === 0) {
    grid.innerHTML = '';
    if (!slice.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <div class="emoji">📭</div>
          <h3>No articles found</h3>
          <p>Try matching more keywords or lower the threshold in Agent settings.</p>
        </div>`;
      $('load-more-btn').classList.remove('visible');
      return;
    }
  }

  slice.forEach((article, i) => {
    const card = createCard(article, i);
    grid.appendChild(card);
  });

  const total = articles.length;
  const shown = Math.min((STATE.page + 1) * CONFIG.ARTICLES_PER_PAGE, total);
  $('section-meta').textContent = `${shown} of ${total} articles`;

  const hasMore = (STATE.page + 1) * CONFIG.ARTICLES_PER_PAGE < total;
  if (hasMore) $('load-more-btn').classList.add('visible');
  else         $('load-more-btn').classList.remove('visible');
}

function createCard(article, animDelay = 0) {
  const img = article.image || getPlaceholder(article.category);
  const catClass = getCatColors(article.category);
  const catLabel = getCatLabel(article.category);
  const isBookmarked = STATE.bookmarks.some(b => b.id === article.id);

  const card = document.createElement('div');
  card.className = 'news-card';
  card.style.animationDelay = `${animDelay * 80}ms`;
  card.innerHTML = `
    <div class="card-img-wrap">
      <img class="card-img" src="${img}" alt="${article.title}"
           onerror="this.src='${getPlaceholder(article.category)}'">
      <span class="cat-badge card-cat-badge ${catClass}">${catLabel}</span>
      <button class="card-bookmark ${isBookmarked ? 'bookmarked' : ''}" data-id="${article.id}"
              title="${isBookmarked ? 'Remove bookmark' : 'Bookmark'}">
        ${isBookmarked ? '🔖' : '🏷️'}
      </button>
    </div>
    <div class="card-body">
      <div class="card-source-row">
        <span class="card-source">${article.icon} ${article.source}</span>
        <span class="card-time">${timeAgo(article.date)}</span>
      </div>
      <h2 class="card-title">${article.title}</h2>
      <p class="card-desc">${article.desc}</p>
      <div class="card-footer">
        <a class="read-link" href="${article.link}" target="_blank" rel="noopener">
          Read more →
        </a>
        <button class="card-share-btn" title="Share" data-url="${article.link}" data-title="${article.title.replace(/"/g, '&quot;')}">
          📤
        </button>
      </div>
    </div>
  `;

  // Events
  card.addEventListener('click', e => {
    if (e.target.closest('a, button')) return;
    openModal(article);
  });

  card.querySelector('.card-bookmark').addEventListener('click', e => {
    e.stopPropagation();
    toggleBookmark(article);
    const btn = e.currentTarget;
    const bm = STATE.bookmarks.some(b => b.id === article.id);
    btn.classList.toggle('bookmarked', bm);
    btn.textContent = bm ? '🔖' : '🏷️';
    btn.title = bm ? 'Remove bookmark' : 'Bookmark';
  });

  card.querySelector('.card-share-btn').addEventListener('click', e => {
    e.stopPropagation();
    const { url, title } = e.currentTarget.dataset;
    if (navigator.share) {
      navigator.share({ title, url });
    } else {
      navigator.clipboard.writeText(url).then(() => showToast('Link copied!', '🔗'));
    }
  });

  return card;
}

// ── Ticker ─────────────────────────────────────────────────────────────────────
function renderTicker(articles) {
  const inner = $('ticker-inner');
  const top10 = articles.slice(0, 10);
  inner.innerHTML = top10.map((a, i) => `
    <span class="ticker-item">
      <span class="ticker-dot">●</span>
      <a href="${a.link}" target="_blank" rel="noopener"
         style="color:rgba(255,255,255,0.9);text-decoration:none;">
        ${a.title}
      </a>
    </span>
  `).join('');

  // Duplicate for seamless loop
  inner.innerHTML += inner.innerHTML;
}

// ── Modal ─────────────────────────────────────────────────────────────────────
function openModal(article) {
  const img = article.image || getPlaceholder(article.category);
  const catClass = getCatColors(article.category);
  const catLabel = getCatLabel(article.category);
  const isBookmarked = STATE.bookmarks.some(b => b.id === article.id);

  $('modal-content').innerHTML = `
    <img class="modal-hero-img" src="${img}" alt="${article.title}"
         onerror="this.src='${getPlaceholder(article.category)}'">
    <div class="modal-body">
      <div class="modal-meta">
        <span class="cat-badge ${catClass}">${catLabel}</span>
        <span class="modal-source">${article.icon} ${article.source} · ${timeAgo(article.date)}</span>
      </div>
      <h2 class="modal-title">${article.title}</h2>
      <p class="modal-desc">${article.desc || 'No description available.'}</p>
      <div class="modal-actions">
        <a class="btn-primary" href="${article.link}" target="_blank" rel="noopener">
          Read Full Article →
        </a>
        <button class="btn-ghost" id="modal-bm-btn" style="color:var(--text-primary)">
          ${isBookmarked ? 'Saved 🔖' : 'Save Article 🔖'}
        </button>
      </div>
    </div>
  `;

  $('modal-bm-btn').addEventListener('click', () => {
    toggleBookmark(article);
    const bm = STATE.bookmarks.some(b => b.id === article.id);
    $('modal-bm-btn').textContent = bm ? 'Saved 🔖' : 'Save Article 🔖';
  });

  $('article-modal').classList.remove('hidden');
  $('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  $('article-modal').classList.add('hidden');
  $('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

$('close-modal').addEventListener('click', closeModal);
$('modal-overlay').addEventListener('click', closeModal);

// ── Bookmarks ─────────────────────────────────────────────────────────────────
function toggleBookmark(article) {
  const idx = STATE.bookmarks.findIndex(b => b.id === article.id);
  if (idx === -1) {
    STATE.bookmarks.push(article);
    showToast('Article bookmarked!', '🔖');
  } else {
    STATE.bookmarks.splice(idx, 1);
    showToast('Bookmark removed', '🗑️');
  }
  localStorage.setItem('pulse_bookmarks', JSON.stringify(STATE.bookmarks));
  updateBookmarkCount();
  if (!$('bookmarks-panel').classList.contains('hidden')) renderBookmarksPanel();
}

function updateBookmarkCount() {
  $('bookmark-count').textContent = STATE.bookmarks.length;
}

function renderBookmarksPanel() {
  const list = $('bookmarks-list');
  if (!STATE.bookmarks.length) {
    list.innerHTML = `
      <div class="bm-empty">
        <div class="emoji">🔖</div>
        <p>No bookmarks yet.<br>Save articles to read later.</p>
      </div>`;
    return;
  }
  list.innerHTML = STATE.bookmarks.map(a => `
    <div class="bm-card" data-id="${a.id}">
      <img class="bm-thumb" src="${a.image || getPlaceholder(a.category)}"
           alt="" onerror="this.src='${getPlaceholder(a.category)}'">
      <div class="bm-info">
        <div class="bm-title">${a.title}</div>
        <div class="bm-source">${a.icon} ${a.source} · ${timeAgo(a.date)}</div>
      </div>
      <button class="bm-remove" data-id="${a.id}" title="Remove">✕</button>
    </div>
  `).join('');

  list.querySelectorAll('.bm-card').forEach(card => {
    card.addEventListener('click', e => {
      if (e.target.closest('.bm-remove')) return;
      const art = STATE.bookmarks.find(b => b.id === card.dataset.id);
      if (art) { closeBookmarks(); openModal(art); }
    });
  });

  list.querySelectorAll('.bm-remove').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const art = STATE.bookmarks.find(b => b.id === btn.dataset.id);
      if (art) toggleBookmark(art);
    });
  });
}

function openBookmarks() {
  closeAgent();
  renderBookmarksPanel();
  $('bookmarks-panel').classList.remove('hidden');
  $('bookmarks-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeBookmarks() {
  $('bookmarks-panel').classList.add('hidden');
  $('bookmarks-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

$('bookmarks-btn').addEventListener('click', openBookmarks);
$('close-bookmarks').addEventListener('click', closeBookmarks);
$('bookmarks-overlay').addEventListener('click', closeBookmarks);

// ── Agent Panel ─────────────────────────────────────────────────────────────
function openAgent() {
  closeBookmarks();
  $('agent-panel').classList.remove('hidden');
  $('agent-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeAgent() {
  $('agent-panel').classList.add('hidden');
  $('agent-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

$('agent-btn').addEventListener('click', openAgent);
$('close-agent').addEventListener('click', closeAgent);
$('agent-overlay').addEventListener('click', closeAgent);

// Refresh button - trigger web search
if ($('refresh-btn')) {
  $('refresh-btn').addEventListener('click', async () => {
    logAgent('User triggered manual refresh. Starting web search...', 'info');
    await triggerAgent();
  });
}

// Apply Agent settings
$('apply-agent-rules').addEventListener('click', () => {
  STATE.agentIncludes = $('agent-includes').value;
  STATE.agentExcludes = $('agent-excludes').value;
  STATE.agentThreshold = parseInt($('agent-threshold').value, 10);

  localStorage.setItem('pulse_agent_includes', STATE.agentIncludes);
  localStorage.setItem('pulse_agent_excludes', STATE.agentExcludes);
  localStorage.setItem('pulse_agent_threshold', STATE.agentThreshold);

  logAgent(`User updated rules. Threshold: ${STATE.agentThreshold}%`, 'warn');
  showToast('Rules applied!', '🤖');
  triggerAgent();
});

$('agent-threshold').addEventListener('input', e => {
  $('threshold-val').textContent = `${e.target.value}%`;
});

// Seed values on load
$('agent-includes').value = STATE.agentIncludes;
$('agent-excludes').value = STATE.agentExcludes;
$('agent-threshold').value = STATE.agentThreshold;
$('threshold-val').textContent = `${STATE.agentThreshold}%`;

// ── Agent Copilot Local AI Chat Logic ──────────────────────────────────────────
function addChatMessage(content, sender = 'system') {
  const container = $('agent-chat-messages');
  const message = document.createElement('div');
  message.className = `chat-msg ${sender}`;
  message.innerHTML = content;
  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
}

function answerAgentQuery(query) {
  const q = query.toLowerCase();
  
  logAgent(`Copilot processing query: "${query}"`, 'info');

  if (STATE.articles.length === 0) {
    setTimeout(() => {
      addChatMessage("I don't have any news articles loaded to analyze yet! Let me finish fetching first.", 'system');
    }, 500);
    return;
  }

  // Answer matching
  let answer = "";
  if (q.includes("summarize") || q.includes("summary") || q.includes("digest")) {
    const sample = STATE.articles.slice(0, 4);
    answer = `Here is your custom **Daily News Digest** containing current top articles:<br><br>`;
    sample.forEach((art, i) => {
      answer += `${i + 1}. **[${art.category.toUpperCase()}]** ${art.title} _(via ${art.source})_<br>`;
    });
    answer += `<br>Let me know if you want details on any of these categories!`;
  } 
  else if (q.includes("ai") || q.includes("tech") || q.includes("technology")) {
    const match = STATE.articles.filter(a => a.category === 'ai' || a.category === 'tech').slice(0, 3);
    if (match.length) {
      answer = `Here are the latest Tech & AI reports:<br><br>`;
      match.forEach(art => {
        answer += `• **${art.title}**: ${art.desc.slice(0, 100)}... [Source](${art.link})<br><br>`;
      });
    } else {
      answer = "I couldn't find any articles specifically routed to the AI or Tech category in today's streams. Try adding 'AI' or 'tech' to your Include Keywords to override classifications!";
    }
  } 
  else if (q.includes("investment") || q.includes("stock") || q.includes("mutual fund") || q.includes("mutualfund")) {
    const match = STATE.articles.filter(a => a.category === 'investments' || a.category === 'mutualfunds' || a.category === 'finance').slice(0, 3);
    if (match.length) {
      answer = `Here is a briefing of investment & financial market insights:<br><br>`;
      match.forEach(art => {
        answer += `📈 **${art.title}** (via ${art.source})<br>_${art.desc.slice(0, 110)}..._<br><br>`;
      });
    } else {
      answer = "There are no major investment or mutual fund headlines matching today. I'll continue checking global feeds.";
    }
  } 
  else {
    // Custom search within articles
    const searchTerms = q.split(' ');
    const results = STATE.articles.filter(art => {
      const txt = `${art.title} ${art.desc}`.toLowerCase();
      return searchTerms.some(term => term.length > 2 && txt.includes(term));
    }).slice(0, 3);

    if (results.length) {
      answer = `I scanned today's updates and found these matching stories:<br><br>`;
      results.forEach(art => {
        answer += `• **[${art.source}]** ${art.title} [Link](${art.link})<br>`;
      });
    } else {
      answer = `I scanned all ${STATE.articles.length} active headlines but couldn't find exact matches. Try checking your Exclude settings or typing a direct category name like 'AI' or 'Stocks'!`;
    }
  }

  // Simulate thinking
  setTimeout(() => {
    addChatMessage(answer, 'system');
    logAgent(`Copilot response dispatched.`, 'success');
  }, 600);
}

// Chat Send binding
$('agent-chat-send').addEventListener('click', () => {
  const input = $('agent-chat-input');
  const txt = input.value.trim();
  if (!txt) return;

  addChatMessage(txt, 'user');
  input.value = "";
  answerAgentQuery(txt);
});

$('agent-chat-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    $('agent-chat-send').click();
  }
});

// Shortcut buttons binding
$$('.shortcut-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const query = btn.dataset.query;
    addChatMessage(query, 'user');
    answerAgentQuery(query);
  });
});

// ── Search ────────────────────────────────────────────────────────────────────
function applySearch() {
  const q = STATE.searchQuery.toLowerCase().trim();
  STATE.filtered = q
    ? STATE.articles.filter(a =>
        a.title.toLowerCase().includes(q) ||
        a.desc.toLowerCase().includes(q)  ||
        a.source.toLowerCase().includes(q))
    : STATE.articles;

  STATE.page = 0;

  const titleMap = {
    all: 'Latest Updates', 
    finance: 'Finance & Markets',
    tech: 'Tech & Gadgets', 
    ai: 'AI & Intelligence',
    geopolitics: 'Global Geopolitics',
    investments: 'Stock Market & Investments',
    mutualfunds: 'Mutual Funds Insights'
  };
  
  $('section-title').textContent = q ? `Results for "${STATE.searchQuery}"` : titleMap[STATE.category];

  if (STATE.filtered.length) {
    renderHero(STATE.filtered[0]);
    renderSummarySection(STATE.filtered);
    renderNewsGrid(STATE.filtered.slice(1));
    renderTicker(STATE.filtered);
  } else {
    $('hero-card').innerHTML = '';
    $('hero-card').className = '';
    $('summary-grid').innerHTML = '';
    $('news-grid').innerHTML = `
      <div class="empty-state">
        <div class="emoji">🔍</div>
        <h3>No articles found</h3>
        <p>Try searching for other terms or adjusting agent filters.</p>
      </div>`;
    $('ticker-inner').innerHTML = '<span class="ticker-item">No matching items - try a different search</span>';
    $('load-more-btn').classList.remove('visible');
  }
}

let searchTimer;
$('search-input').addEventListener('input', e => {
  STATE.searchQuery = e.target.value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applySearch, 300);
});

// ── Category Tabs ─────────────────────────────────────────────────────────────
$$('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    STATE.category = tab.dataset.category;
    STATE.searchQuery = '';
    $('search-input').value = '';
    loadAllFeeds(STATE.category);
  });
});

// ── Load More ─────────────────────────────────────────────────────────────────
$('load-more-btn').addEventListener('click', () => {
  STATE.page++;
  renderNewsGrid(STATE.filtered.length ? STATE.filtered.slice(1) : STATE.articles.slice(1));
});

// ── Summary Toggle ────────────────────────────────────────────────────────────
const toggleSummaryBtn = $('toggle-summary');
if (toggleSummaryBtn) {
  toggleSummaryBtn.addEventListener('click', () => {
    const content = $('summary-content');
    content.classList.toggle('collapsed');
    toggleSummaryBtn.textContent = content.classList.contains('collapsed') ? '+' : '−';
    toggleSummaryBtn.setAttribute('aria-expanded', !content.classList.contains('collapsed'));
  });
}

// ── Market Data ───────────────────────────────────────────────────────────────
async function fetchMarketData() {
  try {
    const res  = await fetch(CONFIG.COINGECKO, { signal: AbortSignal.timeout(6000) });
    const data = await res.json();
    renderMarketBar(data);
  } catch (e) {
    $('market-bar-inner').innerHTML = `<div class="market-loading">Market data unavailable</div>`;
  }
}

function renderMarketBar(data) {
  const bar = $('market-bar-inner');
  const items = Object.entries(CONFIG.CRYPTO_IDS).map(([id, meta]) => {
    const info   = data[id];
    if (!info) return '';
    const price  = info.usd;
    const change = info.usd_24h_change?.toFixed(2);
    const up     = parseFloat(change) >= 0;
    const fmt    = price >= 1000
      ? '$' + price.toLocaleString('en-US', { maximumFractionDigits: 0 })
      : '$' + price.toFixed(4);
    return `
      <div class="market-item">
        <span class="market-symbol">${meta.symbol}</span>
        <span class="market-price">${fmt}</span>
        <span class="market-change ${up ? 'up' : 'down'}">
          ${up ? '▲' : '▼'} ${Math.abs(change)}%
        </span>
      </div>
      <div class="market-divider"></div>
    `;
  });

  bar.innerHTML = `
    <div style="font-size:10px;font-weight:700;letter-spacing:2px;color:var(--text-muted);flex-shrink:0">
      CRYPTO
    </div>
    <div class="market-divider"></div>
    ${items.join('')}
    <div style="font-size:10px;color:var(--text-muted);flex-shrink:0;margin-left:auto">
      Updated ${new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}
    </div>
  `;
}

// ── Keyboard Shortcuts ────────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeModal();
    closeBookmarks();
    closeAgent();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    $('search-input').focus();
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  updateBookmarkCount();

  // Trigger initial web search and load news
  logAgent('App starting... Performing initial web search...', 'info');
  await triggerAgent();

  // Refresh market data every 60 seconds
  setInterval(fetchMarketData, CONFIG.MARKET_REFRESH_MS);

  // Auto-refresh news every 5 minutes with fresh web search
  setInterval(async () => {
    if (!STATE.searchQuery) {
      logAgent('Auto-refresh triggered. Searching web for latest news...', 'info');
      await triggerAgent();
    }
  }, 5 * 60 * 1000);
}

// Create toast element
const toast = document.createElement('div');
toast.id = 'toast';
document.body.appendChild(toast);

// Start app
init();
