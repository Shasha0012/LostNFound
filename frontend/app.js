const API_URL = 'http://localhost:3000/api';

// Elements
const views = {
    dashboard: document.getElementById('dashboard-view'),
    myItems: document.getElementById('my-items-view'),
    report: document.getElementById('report-view')
};
const btns = {
    dashboard: document.getElementById('btn-dashboard'),
    myItems: document.getElementById('btn-my-items'),
    report: document.getElementById('btn-report')
};

const itemsContainer = document.getElementById('items-container');
const myItemsContainer = document.getElementById('my-items-container');
const metricTotal = document.getElementById('metric-total');
const metricMatches = document.getElementById('metric-matches');
const reportForm = document.getElementById('report-form');
const catSelect = document.getElementById('cat_id');
const filterCatSelect = document.getElementById('filter-category');
const locSelect = document.getElementById('loc_id');
const formMsg = document.getElementById('form-msg');

let allItemsCache = [];

// Routing Function
function switchView(viewName) {
    Object.values(views).forEach(v => v.classList.remove('active'));
    Object.values(btns).forEach(b => b.classList.remove('active'));
    views[viewName].classList.add('active');
    btns[viewName].classList.add('active');
    
    if (viewName === 'dashboard') fetchDashboardData();
    if (viewName === 'report') loadDropdowns();
}

btns.dashboard.addEventListener('click', () => switchView('dashboard'));
btns.myItems.addEventListener('click', () => switchView('myItems'));
btns.report.addEventListener('click', () => switchView('report'));

// Fetch Dropdowns (Categories & Locations)
async function loadDropdowns() {
    if (catSelect.options.length > 1) return; // Already loaded
    try {
        const [catRes, locRes] = await Promise.all([
            fetch(`${API_URL}/categories`),
            fetch(`${API_URL}/locations`)
        ]);
        
        const cats = await catRes.json();
        const locs = await locRes.json();
        
        cats.forEach(c => {
            catSelect.add(new Option(c.cat_name, c.cat_id));
            if(filterCatSelect) filterCatSelect.add(new Option(c.cat_name, c.cat_name));
        });
        
        locs.forEach(l => {
            locSelect.add(new Option(l.building_name, l.loc_id));
        });
    } catch (error) {
        console.error('Error fetching dropdowns:', error);
    }
}

// Fetch Dashboard Items & Metrics
async function fetchDashboardData() {
    try {
        itemsContainer.innerHTML = '<p class="loading">Loading database items...</p>';
        const res = await fetch(`${API_URL}/items`);
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
        const items = await res.json();
        allItemsCache = items;
        
        renderItems(items, itemsContainer);

        metricTotal.innerHTML = `${items.length} <span class="arrow-up">↑</span>`;

        // Fetch Matches Metric
        const matchRes = await fetch(`${API_URL}/matches`);
        if (!matchRes.ok) throw new Error(`HTTP error! status: ${matchRes.status}`);
        const matches = await matchRes.json();
        metricMatches.textContent = matches.length;

        // Fetch Karma Leaderboard
        const leadRes = await fetch(`${API_URL}/leaderboard`);
        if(leadRes.ok) {
            const leaders = await leadRes.json();
            const leaderboardUl = document.getElementById('karma-leaderboard');
            if (leaderboardUl) {
                leaderboardUl.innerHTML = '';
                leaders.forEach((u, i) => {
                    const li = document.createElement('li');
                    let medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':'';
                    li.style.display = 'flex';
                    li.style.justifyContent = 'space-between';
                    li.style.padding = '0.5rem 0';
                    li.style.borderBottom = '1px solid rgba(255,255,255,0.05)';
                    li.innerHTML = `<span>${medal} ${u.name}</span> <span style="color:#fbbf24; font-weight:bold;">${u.karma_points} KP</span>`;
                    leaderboardUl.appendChild(li);
                });
            }
        }

        loadDropdowns(); // Fill filter dropdowns if not already
    } catch (error) {
        console.error('Error:', error);
        itemsContainer.innerHTML = '<p class="msg error">Failed to connect to the backend server.</p>';
    }
}

function getIconForCategory(catName) {
    if(!catName) return '📦';
    catName = catName.toLowerCase();
    if(catName.includes('electronic') || catName.includes('phone')) return '📱';
    if(catName.includes('key')) return '🔑';
    if(catName.includes('bag') || catName.includes('backpack')) return '🎒';
    if(catName.includes('id') || catName.includes('card')) return '🪪';
    if(catName.includes('book') || catName.includes('stationery')) return '📚';
    if(catName.includes('cloth')) return '🧥';
    if(catName.includes('watch')) return '⌚';
    return '📦';
}

function renderItems(items, containerElement) {
    containerElement.innerHTML = '';
    if(items.length === 0) {
        containerElement.innerHTML = '<p style="color:var(--text-muted); text-align:center;">No items found.</p>';
        return;
    }

    items.forEach(item => {
        const icon = getIconForCategory(item.cat_name);
        
        let prefix = item.status === 'Lost' ? 'Lost Report Filed: ' : 'New Found Item: ';
        if (item.status === 'Resolved') prefix = 'Resolved/Matched: ';

        // If there's an image, we can show a tiny camera icon or emoji badge
        const imgIndicator = item.image_url ? '<span style="font-size: 0.9rem; margin-left: 0.5rem;" title="Has Photo">📷</span>' : '';
        const bountyIndicator = item.reward_desc ? `<span class="status-badge-mini" style="background: rgba(251,191,36,0.1); color: #fbbf24; border: 1px solid rgba(251,191,36,0.5); margin-left: 0.5rem;">🚨 BOUNTY: ${item.reward_desc}</span>` : '';

        const card = document.createElement('div');
        card.className = `list-card type-${item.status}`;
        card.innerHTML = `
            <div class="card-icon">${icon}</div>
            <div class="card-content">
                <div class="card-main-text">${prefix}${item.title}${imgIndicator}</div>
                <div class="card-subtext" style="display:flex; align-items:center; flex-wrap:wrap; gap:0.5rem;">
                    <span class="status-badge-mini ${item.status}">${item.status}</span>
                    <span>in ${item.location}</span>
                    <span>• By ${item.reported_by_name}</span>
                    ${bountyIndicator}
                </div>
            </div>
        `;
        
        card.addEventListener('click', () => {
            const modal = document.getElementById('contact-modal');
            document.getElementById('modal-title').textContent = item.status === 'Lost' ? 'Contact Owner' : 'Contact Finder';
            document.getElementById('modal-name').textContent = item.reported_by_name;
            document.getElementById('modal-phone').textContent = item.reported_by_phone || 'No Phone';
            modal.classList.add('active');
        });

        containerElement.appendChild(card);
    });
}

// Filters logic
document.getElementById('apply-filters').addEventListener('click', () => {
    const statusV = document.getElementById('filter-status').value;
    const catV = document.getElementById('filter-category').value;
    
    let filtered = allItemsCache;
    if(statusV !== 'All') filtered = filtered.filter(i => i.status === statusV);
    if(catV !== 'All') filtered = filtered.filter(i => i.cat_name === catV);
    
    renderItems(filtered, itemsContainer);
});

// My Dashboard Logic
document.getElementById('btn-fetch-my-items').addEventListener('click', () => {
    const rollNo = document.getElementById('my-roll-no').value.trim().toLowerCase();
    const filtered = allItemsCache.filter(i => (i.reported_by_name || '').toLowerCase().includes(rollNo));
    renderItems(filtered, myItemsContainer);
});

// Handle Form Submission with Images
reportForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    formMsg.textContent = 'Submitting...';
    formMsg.className = 'msg';

    const formData = new FormData(reportForm);

    try {
        const res = await fetch(`${API_URL}/items`, {
            method: 'POST',
            body: formData
        });

        if (res.ok) {
            formMsg.textContent = 'Item reported successfully!';
            formMsg.classList.add('success');
            reportForm.reset();
        } else {
            const err = await res.json();
            formMsg.textContent = `Error: ${err.error}`;
            formMsg.classList.add('error');
        }
    } catch (error) {
        console.error('Submit error:', error);
        formMsg.textContent = 'Network error. Ensure the server is running.';
        formMsg.classList.add('error');
    }
});

// Initial Load
fetchDashboardData();

// Modal Control Logic
const modal = document.getElementById('contact-modal');
document.getElementById('close-modal').addEventListener('click', () => modal.classList.remove('active'));
modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });
