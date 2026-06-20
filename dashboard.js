/**
 * TabMind v1.5.5 - Dynamic Relational Dashboard Engine
 */
document.addEventListener('DOMContentLoaded', () => {
  initializeThemeEngine();
  setupViewRouter();
  renderWorkspace();
});

function initializeThemeEngine() {
  const themeToggle = document.getElementById('themeToggle');
  chrome.storage.local.get({ preferredTheme: 'light' }, (result) => {
    document.documentElement.setAttribute('data-theme', result.preferredTheme);
    themeToggle.textContent = result.preferredTheme === 'dark' ? 'Use Light Mode' : 'Use Dark Mode';
  });

  themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const targetTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', targetTheme);
    themeToggle.textContent = targetTheme === 'dark' ? 'Use Light Mode' : 'Use Dark Mode';
    chrome.storage.local.set({ preferredTheme: targetTheme });
  });
}

function setupViewRouter() {
  const navVault = document.getElementById('navVault');
  const navAnalytics = document.getElementById('navAnalytics');
  const panelVault = document.getElementById('panelVault');
  const panelAnalytics = document.getElementById('panelAnalytics');

  navVault.addEventListener('click', () => {
    switchView(navVault, panelVault, [navAnalytics], [panelAnalytics]);
    renderWorkspace();
  });
  navAnalytics.addEventListener('click', () => {
    switchView(navAnalytics, panelAnalytics, [navVault], [panelVault]);
    renderWorkspace();
  });

  function switchView(activeNav, activePanel, inactiveNavs, inactivePanels) {
    activeNav.classList.add('active');
    activePanel.classList.add('active');
    inactiveNavs.forEach(n => n.classList.remove('active'));
    inactivePanels.forEach(p => p.classList.remove('active'));
  }
}

function renderWorkspace() {
  const container = document.getElementById('tabContainer');
  const filterBar = document.getElementById('dynamicFilterBar');
  const ramDisplay = document.getElementById('ramSaved');
  const searchInput = document.getElementById('searchInput');
  const dateFilterInput = document.getElementById('dateFilterInput');
  const dateSort = document.getElementById('dateSort');
  
  const statTotalTabs = document.getElementById('statTotalTabs');
  const statTotalRam = document.getElementById('statTotalRam');

  const defaultTags = [
    { id: 'research', label: 'Research', color: 'purple' },
    { id: 'work', label: 'Work', color: 'blue' },
    { id: 'urgent', label: 'Urgent', color: 'red' }
  ];

  if (!window.activeCategoryFilter) {
    window.activeCategoryFilter = 'all';
  }

  chrome.storage.local.get({ tabList: [], customTags: defaultTags }, (result) => {
    const masterTabsArray = result.tabList;
    const trackingTagsArray = result.customTags;

    const totalRam = masterTabsArray.length * 150;
    if(ramDisplay) ramDisplay.textContent = `${totalRam} MB`;
    if(statTotalTabs) statTotalTabs.textContent = masterTabsArray.length;
    if(statTotalRam) statTotalRam.textContent = `${totalRam} MB`;

    // Automatically draw the filter buttons for custom tags
    if (filterBar) {
      filterBar.innerHTML = `<button class="filter-btn ${window.activeCategoryFilter === 'all' ? 'active' : ''}" data-filter="all">All Channels</button>`;
      
      trackingTagsArray.forEach(tag => {
        const btn = document.createElement('button');
        btn.className = `filter-btn ${window.activeCategoryFilter === tag.id ? 'active' : ''}`;
        btn.setAttribute('data-filter', tag.id);
        btn.textContent = tag.label;
        filterBar.appendChild(btn);
      });

      document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
          e.target.classList.add('active');
          window.activeCategoryFilter = e.target.getAttribute('data-filter');
          processAndDisplayCards();
        });
      });
    }

    function processAndDisplayCards() {
      if (!container) return;
      container.innerHTML = '';
      
      const query = searchInput.value.toLowerCase().trim();
      const explicitFilterDate = dateFilterInput.value; 
      const currentSortOrder = dateSort.value;

      let workingSet = masterTabsArray.filter(tab => {
        const matchesCategory = (window.activeCategoryFilter === 'all' || tab.category === window.activeCategoryFilter);
        
        let cardDateValue = tab.savedAtDateString;
        if (!cardDateValue && tab.savedAt) {
          try {
            const parsedTime = Date.parse(tab.savedAt);
            if (!isNaN(parsedTime)) cardDateValue = new Date(parsedTime).toISOString().split('T')[0];
          } catch(e) {}
        }

        const matchesExplicitDate = (!explicitFilterDate || cardDateValue === explicitFilterDate);
        const matchesSearchQuery = (
          tab.intent.toLowerCase().includes(query) || 
          tab.title.toLowerCase().includes(query) ||
          tab.url.toLowerCase().includes(query)
        );
        return matchesCategory && matchesExplicitDate && matchesSearchQuery;
      });

      workingSet.sort((a, b) => {
        const timestampA = a.savedAtTimestamp || Date.parse(a.savedAt || 0);
        const timestampB = b.savedAtTimestamp || Date.parse(b.savedAt || 0);
        return currentSortOrder === 'newest' ? timestampB - timestampA : timestampA - timestampB;
      });

      if (workingSet.length === 0) {
        container.innerHTML = `<div class="empty-state"><h3>No focus allocations located</h3><p>Refine your search keyword queries or select alternate workspace filters.</p></div>`;
        return;
      }

      workingSet.forEach((tab) => {
        const masterArrayPositionIndex = masterTabsArray.findIndex(t => t.savedAtTimestamp === tab.savedAtTimestamp || (t.url === tab.url && t.savedAt === tab.savedAt));
        const normalizedCategory = tab.category || 'research';
        const displayDate = tab.savedAtDisplay || tab.savedAt;

        // Dynamic lookup to pull the tag color properties
        const activeTagMetadata = trackingTagsArray.find(t => t.id === normalizedCategory);
        const resolvedColorClass = activeTagMetadata ? activeTagMetadata.color : 'purple';
        const resolvedLabel = activeTagMetadata ? activeTagMetadata.label : normalizedCategory;

        let displayDomain = 'View Saved Resource';
        try {
          if (tab.url.startsWith('http://') || tab.url.startsWith('https://')) {
            const urlInstance = new URL(tab.url);
            displayDomain = urlInstance.hostname.replace('www.', '');
          }
        } catch(e) {}

        const cardNode = document.createElement('div');
        cardNode.className = "tab-card";

        cardNode.innerHTML = `
          <div>
            <div class="card-meta">
              <span class="tag ${resolvedColorClass}">#${resolvedLabel}</span>
              <span class="card-date">${displayDate}</span>
            </div>
            <div class="card-intent">"${tab.intent}"</div>
            <a class="card-link" href="${tab.url}" target="_blank">🔗 ${displayDomain}</a>
          </div>
          <div>
            <button class="resolve-btn" data-target-idx="${masterArrayPositionIndex}">Resolve Context</button>
          </div>
        `;
        container.appendChild(cardNode);
      });

      document.querySelectorAll('.resolve-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const targetIndex = parseInt(e.target.getAttribute('data-target-idx'));
          executeContextDeletion(targetIndex);
        });
      });
    }

    processAndDisplayCards();

    if(searchInput) searchInput.addEventListener('input', processAndDisplayCards);
    if(dateFilterInput) dateFilterInput.addEventListener('change', processAndDisplayCards);
    if(dateSort) dateSort.addEventListener('change', processAndDisplayCards);
  });
}

function executeContextDeletion(targetIndex) {
  chrome.storage.local.get({ tabList: [] }, (result) => {
    const currentList = result.tabList;
    currentList.splice(targetIndex, 1);
    chrome.storage.local.set({ tabList: currentList }, () => {
      renderWorkspace();
    });
  });
}