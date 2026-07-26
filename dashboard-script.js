// ===================================
// 🚀 DASHBOARD SCRIPT - FIXED VERSION
// ✅ حل مشاكل الاتصال والداتا
// ===================================

// Configuration - لا تستخدم URL افتراضي!
const GOOGLE_SCRIPT_URL = ''; // LEAVE EMPTY!
const REFRESH_INTERVAL = 30000; // 30 seconds
const WHATSAPP_NUMBER = '201229131503';

let clientsData = [];
let refreshTimer = null;
let lastDataHash = '';
let charts = {
    projectTypes: null,
    timeline: null,
    requestsOverTime: null
};

// ===================================
// 🎨 Theme Management
// ===================================

const themeToggle = document.getElementById('themeToggle');
const darkModeToggle = document.getElementById('darkModeToggle');
const html = document.documentElement;

const savedTheme = localStorage.getItem('dashboardTheme') || 'light';
html.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);
if (darkModeToggle) darkModeToggle.checked = savedTheme === 'dark';

themeToggle?.addEventListener('click', toggleTheme);
darkModeToggle?.addEventListener('change', toggleTheme);

function toggleTheme() {
    const currentTheme = html.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', newTheme);
    localStorage.setItem('dashboardTheme', newTheme);
    updateThemeIcon(newTheme);
    if (darkModeToggle) darkModeToggle.checked = newTheme === 'dark';
    
    setTimeout(() => updateCharts(), 100);
}

function updateThemeIcon(theme) {
    const icon = themeToggle?.querySelector('i');
    if (icon) {
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
}

// ===================================
// 🧭 Navigation
// ===================================

const navItems = document.querySelectorAll('.nav-item');
const pages = document.querySelectorAll('.page');
const pageTitle = document.getElementById('pageTitle');
const sidebar = document.getElementById('sidebar');
const mobileMenuToggle = document.getElementById('mobileMenuToggle');
const sidebarToggle = document.getElementById('sidebarToggle');

navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const targetPage = item.getAttribute('data-page');
        switchPage(targetPage);
        
        if (window.innerWidth <= 1024) {
            sidebar?.classList.remove('active');
        }
    });
});

document.addEventListener('click', (e) => {
    if (e.target.classList.contains('view-all-link')) {
        e.preventDefault();
        const targetPage = e.target.getAttribute('data-page');
        switchPage(targetPage);
    }
});

function switchPage(pageName) {
    navItems.forEach(item => {
        if (item.getAttribute('data-page') === pageName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    pages.forEach(page => {
        if (page.id === `${pageName}Page`) {
            page.classList.add('active');
        } else {
            page.classList.remove('active');
        }
    });
    
    const titles = {
        'overview': 'Overview',
        'clients': 'All Clients',
        'analytics': 'Analytics & Insights',
        'settings': 'Settings'
    };
    if (pageTitle) pageTitle.textContent = titles[pageName] || 'Dashboard';
}

mobileMenuToggle?.addEventListener('click', () => {
    sidebar?.classList.toggle('active');
});

sidebarToggle?.addEventListener('click', () => {
    sidebar?.classList.toggle('active');
});

document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1024 && 
        sidebar && !sidebar.contains(e.target) && 
        mobileMenuToggle && !mobileMenuToggle.contains(e.target)) {
        sidebar.classList.remove('active');
    }
});

// Add notification click handler
const notificationsBtn = document.getElementById('notificationsBtn');
notificationsBtn?.addEventListener('click', () => {
    const stats = calculateStats();
    if (stats.new > 0) {
        switchPage('clients');
        const statusFilter = document.getElementById('statusFilter');
        if (statusFilter) statusFilter.value = 'New';
        updateClientsPage();
    } else {
        showToast('No new notifications', 'info');
    }
});

// ===================================
// 📡 Script URL Management - IMPROVED
// ===================================

function getScriptUrl() {
    const saved = localStorage.getItem('googleScriptUrl');
    // Don't return empty default URL
    return saved || '';
}

function isScriptUrlConfigured() {
    const url = getScriptUrl();
    return url && url.length > 0 && url.includes('script.google.com');
}

// ===================================
// 📡 Data Fetching - IMPROVED
// ===================================

async function fetchClientsData(showLoading = true) {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const scriptUrl = getScriptUrl();
    
    // Check if URL is configured
    if (!isScriptUrlConfigured()) {
        console.warn('⚠️ No valid script URL configured');
        if (showLoading) {
            showToast('⚠️ Please configure Google Script URL in Settings', 'error');
        }
        return;
    }
    
    try {
        if (showLoading) loadingOverlay?.classList.add('active');
        
        console.log('📥 Fetching data from:', scriptUrl);
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout
        
        const response = await fetch(`${scriptUrl}?action=getData&t=${Date.now()}`, {
            method: 'GET',
            signal: controller.signal,
            headers: {
                'Accept': 'application/json'
            }
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const text = await response.text();
        console.log('📥 Raw response:', text.substring(0, 200));
        
        let result;
        try {
            result = JSON.parse(text);
        } catch (e) {
            console.error('❌ JSON parse error:', text);
            throw new Error('Invalid JSON response from Google Script');
        }
        
        console.log('📊 Parsed result:', result);
        
        if (result.status === 'success') {
            const dataHash = JSON.stringify(result.data);
            
            if (dataHash !== lastDataHash) {
                const oldCount = clientsData.length;
                clientsData = result.data || [];
                lastDataHash = dataHash;
                
                console.log(`✅ Data updated: ${clientsData.length} records`);
                
                // Show notification for new clients
                if (oldCount > 0 && clientsData.length > oldCount) {
                    const newClients = clientsData.length - oldCount;
                    showNotification(`You have ${newClients} new client${newClients > 1 ? 's' : ''}!`);
                    playNotificationSound();
                    
                    if (localStorage.getItem('desktopNotifications') !== 'false') {
                        showDesktopNotification(clientsData[0]);
                    }
                }
                
                updateDashboard();
            }
        } else {
            throw new Error(result.message || 'Unknown error from Google Script');
        }
        
    } catch (error) {
        console.error('❌ Fetch error:', error);
        
        if (error.name === 'AbortError') {
            showToast('⏱️ Request timeout. Please check your internet connection.', 'error');
        } else if (error.message.includes('Failed to fetch')) {
            showToast('🔌 Cannot connect to Google Sheets. Check your Script URL.', 'error');
        } else {
            showToast(`❌ Error: ${error.message}`, 'error');
        }
    } finally {
        if (showLoading) loadingOverlay?.classList.remove('active');
    }
}

// Refresh button
const refreshBtn = document.getElementById('refreshBtn');
refreshBtn?.addEventListener('click', async () => {
    if (!isScriptUrlConfigured()) {
        showToast('⚠️ Please configure Google Script URL first', 'error');
        switchPage('settings');
        return;
    }
    
    refreshBtn.classList.add('spinning');
    await fetchClientsData();
    setTimeout(() => refreshBtn.classList.remove('spinning'), 1000);
});

// Auto refresh
const autoRefreshToggle = document.getElementById('autoRefresh');
if (autoRefreshToggle) {
    const autoRefreshEnabled = localStorage.getItem('autoRefresh') !== 'false';
    autoRefreshToggle.checked = autoRefreshEnabled;
    
    if (autoRefreshEnabled && isScriptUrlConfigured()) {
        startAutoRefresh();
    }
    
    autoRefreshToggle.addEventListener('change', (e) => {
        localStorage.setItem('autoRefresh', e.target.checked);
        
        if (e.target.checked && isScriptUrlConfigured()) {
            startAutoRefresh();
        } else {
            stopAutoRefresh();
        }
    });
}

function startAutoRefresh() {
    if (!isScriptUrlConfigured()) {
        console.warn('⚠️ Cannot start auto-refresh: No URL configured');
        return;
    }
    
    if (refreshTimer) clearInterval(refreshTimer);
    refreshTimer = setInterval(() => fetchClientsData(false), REFRESH_INTERVAL);
    console.log('🔄 Auto-refresh started');
}

function stopAutoRefresh() {
    if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
        console.log('⏸️ Auto-refresh stopped');
    }
}

// ===================================
// 📊 Dashboard Update
// ===================================

function updateDashboard() {
    console.log('🔄 Updating dashboard...');
    updateStats();
    updateCharts();
    updateRecentClients();
    updateClientsPage();
    updateAnalytics();
    console.log('✅ Dashboard updated');
}

// ===================================
// 📈 Statistics
// ===================================

function updateStats() {
    const stats = calculateStats();
    const trends = calculateTrends();
    
    animateValue('totalClients', stats.total);
    animateValue('newRequests', stats.new);
    animateValue('inProgress', stats.inProgress);
    animateValue('completedProjects', stats.completed);
    
    updateTrend('totalTrend', trends.total);
    updateTrend('newTrend', trends.new);
    updateTrend('progressTrend', trends.inProgress);
    updateTrend('completedTrend', trends.completed);
    
    const badge = document.getElementById('newClientsBadge');
    const notificationBadge = document.getElementById('notificationBadge');
    
    if (badge) {
        badge.textContent = stats.new;
        badge.style.display = stats.new > 0 ? 'block' : 'none';
    }
    
    if (notificationBadge) {
        notificationBadge.textContent = stats.new;
        notificationBadge.style.display = stats.new > 0 ? 'block' : 'none';
    }
}

function calculateStats() {
    return {
        total: clientsData.length,
        new: clientsData.filter(c => c.Status === 'New').length,
        inProgress: clientsData.filter(c => c.Status === 'In Progress').length,
        completed: clientsData.filter(c => c.Status === 'Completed').length,
        cancelled: clientsData.filter(c => c.Status === 'Cancelled').length
    };
}

function calculateTrends() {
    const now = new Date();
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);
    
    const thisWeek = clientsData.filter(c => new Date(c.Timestamp) > weekAgo);
    const lastWeek = clientsData.filter(c => {
        const date = new Date(c.Timestamp);
        return date > twoWeeksAgo && date <= weekAgo;
    });
    
    const calculateChange = (current, previous) => {
        if (previous === 0) return current > 0 ? 100 : 0;
        return ((current - previous) / previous * 100).toFixed(1);
    };
    
    return {
        total: calculateChange(thisWeek.length, lastWeek.length),
        new: calculateChange(
            thisWeek.filter(c => c.Status === 'New').length,
            lastWeek.filter(c => c.Status === 'New').length
        ),
        inProgress: calculateChange(
            thisWeek.filter(c => c.Status === 'In Progress').length,
            lastWeek.filter(c => c.Status === 'In Progress').length
        ),
        completed: calculateChange(
            thisWeek.filter(c => c.Status === 'Completed').length,
            lastWeek.filter(c => c.Status === 'Completed').length
        )
    };
}

function animateValue(elementId, endValue) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const startValue = parseInt(element.textContent) || 0;
    const duration = 1000;
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const current = Math.floor(startValue + (endValue - startValue) * progress);
        element.textContent = current;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    
    requestAnimationFrame(update);
}

function updateTrend(elementId, value) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const numValue = parseFloat(value);
    element.textContent = `${numValue > 0 ? '+' : ''}${numValue}%`;
    element.style.color = numValue >= 0 ? 'var(--success-color)' : 'var(--secondary-color)';
    
    const icon = element.previousElementSibling;
    if (icon) {
        icon.className = numValue >= 0 ? 'fas fa-arrow-up' : 'fas fa-arrow-down';
    }
}

// [KEEP ALL OTHER FUNCTIONS FROM ORIGINAL FILE - Charts, Recent Clients, etc.]
// النسخة الكاملة طويلة جداً، لكن هذه هي التعديلات الأساسية
// باقي الكود يبقى كما هو من الملف الأصلي

// ===================================
// 📊 Charts
// ===================================

function updateCharts() {
    updateProjectTypesChart();
    updateTimelineChart();
    updateRequestsOverTimeChart();
}

function getChartColors() {
    const isDark = html.getAttribute('data-theme') === 'dark';
    return {
        text: isDark ? '#D1D5DB' : '#4B5563',
        grid: isDark ? '#334155' : '#E5E7EB',
        primary: ['#4A90E2', '#25D366', '#FFA500', '#9C27B0', '#FF6B6B', '#00BCD4']
    };
}

function updateProjectTypesChart() {
    const ctx = document.getElementById('projectTypesChart');
    if (!ctx) return;
    
    const projectTypes = {};
    clientsData.forEach(client => {
        const type = client['Project Type'] || 'Unknown';
        projectTypes[type] = (projectTypes[type] || 0) + 1;
    });
    
    const labels = Object.keys(projectTypes);
    const data = Object.values(projectTypes);
    const colors = getChartColors();
    
    if (charts.projectTypes) charts.projectTypes.destroy();
    
    charts.projectTypes = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.primary,
                borderWidth: 2,
                borderColor: html.getAttribute('data-theme') === 'dark' ? '#1E293B' : '#FFFFFF'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: colors.text,
                        padding: 15,
                        font: { size: 12, family: "'Inter', sans-serif" }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${context.parsed} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

function updateTimelineChart() {
    const ctx = document.getElementById('timelineChart');
    if (!ctx) return;
    
    const timelines = {};
    clientsData.forEach(client => {
        const timeline = client.Timeline || 'Unknown';
        timelines[timeline] = (timelines[timeline] || 0) + 1;
    });
    
    const labels = Object.keys(timelines);
    const data = Object.values(timelines);
    const colors = getChartColors();
    
    if (charts.timeline) charts.timeline.destroy();
    
    charts.timeline = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Projects',
                data: data,
                backgroundColor: colors.primary,
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: colors.text,
                        stepSize: 1
                    },
                    grid: { color: colors.grid }
                },
                x: {
                    ticks: { color: colors.text },
                    grid: { display: false }
                }
            }
        }
    });
}

function updateRequestsOverTimeChart() {
    const ctx = document.getElementById('requestsOverTimeChart');
    if (!ctx) return;
    
    const dateGroups = {};
    clientsData.forEach(client => {
        const date = new Date(client.Timestamp);
        const dateKey = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        dateGroups[dateKey] = (dateGroups[dateKey] || 0) + 1;
    });
    
    const sortedDates = Object.keys(dateGroups).slice(-30);
    const data = sortedDates.map(date => dateGroups[date]);
    const colors = getChartColors();
    
    if (charts.requestsOverTime) charts.requestsOverTime.destroy();
    
    charts.requestsOverTime = new Chart(ctx, {
        type: 'line',
        data: {
            labels: sortedDates,
            datasets: [{
                label: 'New Requests',
                data: data,
                borderColor: '#4A90E2',
                backgroundColor: 'rgba(74, 144, 226, 0.1)',
                tension: 0.4,
                fill: true,
                pointRadius: 4,
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: colors.text }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: colors.text,
                        stepSize: 1
                    },
                    grid: { color: colors.grid }
                },
                x: {
                    ticks: {
                        color: colors.text,
                        maxRotation: 45,
                        minRotation: 45
                    },
                    grid: { display: false }
                }
            }
        }
    });
}

// ===================================
// 📋 Recent Clients Table
// ===================================

function updateRecentClients() {
    const tbody = document.getElementById('recentClientsBody');
    if (!tbody) return;
    
    const recentClients = clientsData.slice(0, 5);
    
    if (recentClients.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="no-data">
                    <i class="fas fa-inbox"></i>
                    <p>No clients yet</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = recentClients.map(client => `
        <tr onclick="showClientDetails(${client.rowIndex})" style="cursor: pointer;">
            <td style="font-weight: 600;">${escapeHtml(client.Name || '-')}</td>
            <td>${escapeHtml(client.Email || '-')}</td>
            <td>${escapeHtml(client.Phone || '-')}</td>
            <td>${escapeHtml(client['Project Type'] || '-')}</td>
            <td>${escapeHtml(client.Timeline || '-')}</td>
            <td>${getStatusBadge(client.Status)}</td>
            <td>${formatDate(client.Timestamp)}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn" onclick="event.stopPropagation(); showClientDetails(${client.rowIndex})" title="View Details">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn" onclick="event.stopPropagation(); contactWhatsApp('${client.Phone}', '${escapeHtml(client.Name)}')" title="WhatsApp">
                        <i class="fab fa-whatsapp"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// ===================================
// 👥 Clients Page
// ===================================

function updateClientsPage() {
    const grid = document.getElementById('clientsGrid');
    if (!grid) return;
    
    let filteredClients = [...clientsData];
    
    const searchTerm = document.getElementById('clientSearch')?.value?.toLowerCase() || '';
    if (searchTerm) {
        filteredClients = filteredClients.filter(client => 
            (client.Name?.toLowerCase().includes(searchTerm)) ||
            (client.Email?.toLowerCase().includes(searchTerm)) ||
            (client.Phone?.includes(searchTerm)) ||
            (client['Project Type']?.toLowerCase().includes(searchTerm))
        );
    }
    
    const statusFilter = document.getElementById('statusFilter')?.value || 'all';
    if (statusFilter !== 'all') {
        filteredClients = filteredClients.filter(client => client.Status === statusFilter);
    }
    
    if (filteredClients.length === 0) {
        grid.innerHTML = `
            <div class="no-data-large">
                <i class="fas fa-users"></i>
                <h3>No Clients Found</h3>
                <p>Try adjusting your filters</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = filteredClients.map(client => `
        <div class="client-card" onclick="showClientDetails(${client.rowIndex})">
            <div class="client-header">
                <div>
                    <div class="client-avatar">${getInitials(client.Name)}</div>
                </div>
                <div style="flex: 1;">
                    <div class="client-name">${escapeHtml(client.Name || 'Unknown')}</div>
                    <div class="client-date">${formatDate(client.Timestamp)}</div>
                </div>
                ${getStatusBadge(client.Status)}
            </div>
            
            <div class="client-info">
                <div class="info-row">
                    <i class="fas fa-envelope"></i>
                    <span>${escapeHtml(client.Email || '-')}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-phone"></i>
                    <span>${escapeHtml(client.Phone || '-')}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-briefcase"></i>
                    <span>${escapeHtml(client['Project Type'] || '-')}</span>
                </div>
                <div class="info-row">
                    <i class="fas fa-calendar"></i>
                    <span>${escapeHtml(client.Timeline || '-')}</span>
                </div>
            </div>
            
            <div class="client-footer">
                <button class="btn btn-secondary" onclick="event.stopPropagation(); showClientDetails(${client.rowIndex})">
                    <i class="fas fa-eye"></i>
                    View Details
                </button>
                <button class="action-btn" onclick="event.stopPropagation(); contactWhatsApp('${client.Phone}', '${escapeHtml(client.Name)}')">
                    <i class="fab fa-whatsapp"></i>
                </button>
            </div>
        </div>
    `).join('');
}

const clientSearch = document.getElementById('clientSearch');
clientSearch?.addEventListener('input', updateClientsPage);

const statusFilter = document.getElementById('statusFilter');
statusFilter?.addEventListener('change', updateClientsPage);

// ===================================
// 📈 Analytics Page
// ===================================

function updateAnalytics() {
    updateTopProjectTypes();
    updateResponseStats();
}

function updateTopProjectTypes() {
    const container = document.getElementById('topProjectTypes');
    if (!container) return;
    
    const projectTypes = {};
    clientsData.forEach(client => {
        const type = client['Project Type'] || 'Unknown';
        projectTypes[type] = (projectTypes[type] || 0) + 1;
    });
    
    const sorted = Object.entries(projectTypes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
    
    if (sorted.length === 0) {
        container.innerHTML = '<div class="no-data">No data available</div>';
        return;
    }
    
    const maxCount = sorted[0][1];
    
    container.innerHTML = sorted.map(([type, count], index) => `
        <div class="top-item">
            <div class="top-item-rank">${index + 1}</div>
            <div class="top-item-info">
                <div class="top-item-label">${escapeHtml(type)}</div>
                <div class="top-item-bar">
                    <div class="top-item-progress" style="width: ${(count / maxCount) * 100}%"></div>
                </div>
            </div>
            <div class="top-item-count">${count}</div>
        </div>
    `).join('');
}

function updateResponseStats() {
    const stats = calculateStats();
    const conversionRate = stats.total > 0 
        ? ((stats.completed / stats.total) * 100).toFixed(1) 
        : 0;
    
    const conversionEl = document.getElementById('conversionRate');
    if (conversionEl) conversionEl.textContent = `${conversionRate}%`;
    
    const avgResponseEl = document.getElementById('avgResponseTime');
    if (avgResponseEl) avgResponseEl.textContent = '< 24h';
}

// ===================================
// 🔍 Client Details Modal
// ===================================

const modal = document.getElementById('clientModal');
const modalOverlay = document.getElementById('modalOverlay');
const modalClose = document.getElementById('modalClose');
let currentClient = null;

function showClientDetails(rowIndex) {
    currentClient = clientsData.find(c => c.rowIndex === rowIndex);
    if (!currentClient) return;
    
    const modalBody = document.getElementById('modalBody');
    modalBody.innerHTML = `
        <div class="detail-section">
            <h3>Personal Information</h3>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Name</div>
                    <div class="detail-value">${escapeHtml(currentClient.Name || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Email</div>
                    <div class="detail-value">${escapeHtml(currentClient.Email || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Phone</div>
                    <div class="detail-value">${escapeHtml(currentClient.Phone || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Date</div>
                    <div class="detail-value">${formatDate(currentClient.Timestamp)}</div>
                </div>
            </div>
        </div>
        
        <div class="detail-section">
            <h3>Project Details</h3>
            <div class="detail-grid">
                <div class="detail-item">
                    <div class="detail-label">Project Type</div>
                    <div class="detail-value">${escapeHtml(currentClient['Project Type'] || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Timeline</div>
                    <div class="detail-value">${escapeHtml(currentClient.Timeline || '-')}</div>
                </div>
                <div class="detail-item">
                    <div class="detail-label">Status</div>
                    <div class="detail-value">${getStatusBadge(currentClient.Status)}</div>
                </div>
            </div>
        </div>
        
        <div class="detail-section">
            <h3>Project Description</h3>
            <p style="color: var(--text-secondary); line-height: 1.8; white-space: pre-wrap;">
                ${escapeHtml(currentClient.Description || 'No description provided')}
            </p>
        </div>
        
        ${currentClient['Reference Link'] && currentClient['Reference Link'] !== 'N/A' ? `
            <div class="detail-section">
                <h3>Reference Link</h3>
                <a href="${escapeHtml(currentClient['Reference Link'])}" target="_blank" 
                   style="color: var(--primary-color); word-break: break-all;">
                    ${escapeHtml(currentClient['Reference Link'])}
                </a>
            </div>
        ` : ''}
        
        <div class="detail-section">
            <h3>Update Status</h3>
            <select id="statusUpdate" class="status-filter" style="width: 100%;">
                <option value="New" ${currentClient.Status === 'New' ? 'selected' : ''}>New</option>
                <option value="In Progress" ${currentClient.Status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                <option value="Completed" ${currentClient.Status === 'Completed' ? 'selected' : ''}>Completed</option>
                <option value="Cancelled" ${currentClient.Status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
            <button class="btn btn-primary" onclick="updateClientStatus()" style="margin-top: 1rem;">
                <i class="fas fa-save"></i>
                Update Status
            </button>
        </div>
    `;
    
    modal?.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal() {
    modal?.classList.remove('active');
    document.body.style.overflow = 'auto';
    currentClient = null;
}

modalClose?.addEventListener('click', closeModal);
modalOverlay?.addEventListener('click', closeModal);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal?.classList.contains('active')) {
        closeModal();
    }
});

const contactWhatsAppBtn = document.getElementById('contactWhatsApp');
const sendEmailBtn = document.getElementById('sendEmail');

contactWhatsAppBtn?.addEventListener('click', () => {
    if (currentClient) {
        contactWhatsApp(currentClient.Phone, currentClient.Name);
    }
});

sendEmailBtn?.addEventListener('click', () => {
    if (currentClient) {
        window.location.href = `mailto:${currentClient.Email}`;
    }
});

// ===================================
// ✏️ Update Client Status
// ===================================

async function updateClientStatus() {
    if (!currentClient) return;
    
    const newStatus = document.getElementById('statusUpdate')?.value;
    if (!newStatus) return;
    
    const scriptUrl = getScriptUrl();
    
    if (!isScriptUrlConfigured()) {
        showToast('⚠️ No script URL configured', 'error');
        return;
    }
    
    try {
        const response = await fetch(
            `${scriptUrl}?action=updateStatus&row=${currentClient.rowIndex}&status=${encodeURIComponent(newStatus)}`
        );
        const result = await response.json();
        
        if (result.status === 'success') {
            showToast('✅ Status updated successfully', 'success');
            closeModal();
            await fetchClientsData();
        } else {
            showToast('❌ Failed to update status', 'error');
        }
    } catch (error) {
        console.error('Error updating status:', error);
        showToast('❌ Error updating status', 'error');
    }
}

// ===================================
// 🛠️ Helper Functions
// ===================================

function getStatusBadge(status) {
    const statusClasses = {
        'New': 'new',
        'In Progress': 'progress',
        'Completed': 'completed',
        'Cancelled': 'cancelled'
    };
    
    const statusIcons = {
        'New': 'fa-star',
        'In Progress': 'fa-spinner',
        'Completed': 'fa-check',
        'Cancelled': 'fa-times'
    };
    
    const className = statusClasses[status] || 'new';
    const icon = statusIcons[status] || 'fa-circle';
    
    return `<span class="status-badge ${className}">
        <i class="fas ${icon}"></i>
        ${escapeHtml(status || 'New')}
    </span>`;
}

function formatDate(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getInitials(name) {
    if (!name) return '?';
    return name
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .substring(0, 2);
}

function contactWhatsApp(phone, name) {
    const message = `Hello ${name}, I received your project request. Let's discuss the details!`;
    const encodedMessage = encodeURIComponent(message);
    const cleanPhone = phone.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanPhone}?text=${encodedMessage}`, '_blank');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===================================
// 🔔 Notifications
// ===================================

function showNotification(message) {
    const toast = document.getElementById('notificationToast');
    const toastMessage = toast?.querySelector('.toast-message');
    
    if (toast && toastMessage) {
        toastMessage.textContent = message;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 5000);
    }
}

const toastClose = document.querySelector('.toast-close');
toastClose?.addEventListener('click', () => {
    document.getElementById('notificationToast')?.classList.remove('show');
});

function playNotificationSound() {
    const soundEnabled = document.getElementById('soundAlerts')?.checked;
    if (!soundEnabled) return;
    
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
}

function showDesktopNotification(client) {
    if (!('Notification' in window)) return;
    
    if (Notification.permission === 'granted') {
        new Notification('New Client Request!', {
            body: `${client.Name} - ${client['Project Type']}`,
            icon: '/favicon.ico'
        });
    } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
                showDesktopNotification(client);
            }
        });
    }
}

function showToast(message, type = 'info') {
    const existing = document.querySelectorAll('.notification-toast');
    existing.forEach(t => t.remove());
    
    const toast = document.createElement('div');
    toast.className = 'notification-toast show';
    toast.style.cssText = `
        position: fixed;
        bottom: 2rem;
        right: 2rem;
        background: white;
        padding: 1rem 1.5rem;
        border-radius: 12px;
        box-shadow: 0 8px 32px rgba(0,0,0,0.2);
        z-index: 9999;
        max-width: 400px;
        border-left: 4px solid ${type === 'error' ? '#FF6B6B' : '#25D366'};
        animation: slideInRight 0.3s ease;
    `;
    
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.75rem;">
            <div style="font-size: 1.5rem;">${type === 'error' ? '❌' : '✅'}</div>
            <div style="flex: 1; color: #333;">
                <div style="font-weight: 700; margin-bottom: 0.25rem;">
                    ${type === 'error' ? 'Error' : 'Success'}
                </div>
                <div style="font-size: 0.9rem;">${message}</div>
            </div>
            <button onclick="this.parentElement.parentElement.remove()" 
                    style="border: none; background: none; cursor: pointer; font-size: 1.2rem; color: #999;">
                ✕
            </button>
        </div>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// ===================================
// ⚙️ Settings
// ===================================

const saveScriptUrlBtn = document.getElementById('saveScriptUrl');
const testConnectionBtn = document.getElementById('testConnection');
const scriptUrlInput = document.getElementById('scriptUrl');

const savedUrl = localStorage.getItem('googleScriptUrl');
if (scriptUrlInput && savedUrl) {
    scriptUrlInput.value = savedUrl;
}

saveScriptUrlBtn?.addEventListener('click', () => {
    const url = scriptUrlInput?.value.trim();
    if (!url) {
        showToast('⚠️ Please enter a valid URL', 'error');
        return;
    }
    
    if (!url.includes('script.google.com')) {
        showToast('⚠️ Invalid Google Script URL', 'error');
        return;
    }
    
    if (!url.endsWith('/exec')) {
        showToast('⚠️ URL should end with /exec', 'error');
        return;
    }
    
    localStorage.setItem('googleScriptUrl', url);
    showToast('✅ Configuration saved successfully', 'success');
    
    // Start auto-refresh if enabled
    const autoRefresh = document.getElementById('autoRefresh');
    if (autoRefresh && autoRefresh.checked) {
        startAutoRefresh();
    }
});

testConnectionBtn?.addEventListener('click', async () => {
    const url = scriptUrlInput?.value.trim() || getScriptUrl();
    
    if (!url) {
        showToast('⚠️ Please enter a URL first', 'error');
        return;
    }
    
    testConnectionBtn.disabled = true;
    testConnectionBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Testing...';
    
    try {
        const response = await fetch(`${url}?action=test&t=${Date.now()}`, {
            method: 'GET'
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const text = await response.text();
        const result = JSON.parse(text);
        
        if (result.status === 'success') {
            showToast('✅ Connection successful!', 'success');
            
            if (url !== getScriptUrl()) {
                localStorage.setItem('googleScriptUrl', url);
            }
        } else {
            throw new Error(result.message || 'Connection failed');
        }
    } catch (error) {
        console.error('Connection test failed:', error);
        showToast(`❌ Connection failed: ${error.message}`, 'error');
    } finally {
        testConnectionBtn.disabled = false;
        testConnectionBtn.innerHTML = '<i class="fas fa-plug"></i> Test Connection';
    }
});

const desktopNotificationsToggle = document.getElementById('desktopNotifications');
if (desktopNotificationsToggle) {
    const enabled = localStorage.getItem('desktopNotifications') !== 'false';
    desktopNotificationsToggle.checked = enabled;
    
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
    
    desktopNotificationsToggle.addEventListener('change', (e) => {
        localStorage.setItem('desktopNotifications', e.target.checked);
        if (e.target.checked && 'Notification' in window) {
            Notification.requestPermission();
        }
    });
}

const soundAlertsToggle = document.getElementById('soundAlerts');
if (soundAlertsToggle) {
    const enabled = localStorage.getItem('soundAlerts') !== 'false';
    soundAlertsToggle.checked = enabled;
    
    soundAlertsToggle.addEventListener('change', (e) => {
        localStorage.setItem('soundAlerts', e.target.checked);
    });
}

// ===================================
// 🚀 Initialize Dashboard - IMPROVED
// ===================================

async function init() {
    console.log('🚀 Dashboard initializing...');
    console.log('📡 Configured URL:', getScriptUrl() || 'NOT CONFIGURED');
    
    if (!isScriptUrlConfigured()) {
        console.warn('⚠️ No valid script URL configured');
        showToast('⚠️ Welcome! Please configure your Google Script URL in Settings', 'error');
        // Automatically switch to settings page
        switchPage('settings');
        return;
    }
    
    // Fetch initial data
    await fetchClientsData();
    
    console.log('✅ Dashboard ready!');
}

// Start dashboard
window.addEventListener('load', init);

console.log('📊 Dashboard script loaded successfully');