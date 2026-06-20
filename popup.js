/**
 * TabMind v1.5.5 - Persistent Custom Tag Sync Engine
 */
let selectedCategory = 'research';

document.addEventListener('DOMContentLoaded', () => {
  loadAndRenderChips();
  setupTagCreator();
  setupSaveButton();
});

function loadAndRenderChips() {
  const defaultTags = [
    { id: 'research', label: 'Research', color: 'purple' },
    { id: 'work', label: 'Work', color: 'blue' },
    { id: 'urgent', label: 'Urgent', color: 'red' }
  ];

  chrome.storage.local.get({ customTags: defaultTags }, (result) => {
    const chipContainer = document.getElementById('chipContainer');
    if (!chipContainer) return;
    chipContainer.innerHTML = '';

    result.customTags.forEach(tag => {
      const chip = document.createElement('div');
      chip.className = `cat-chip ${selectedCategory === tag.id ? 'selected' : ''}`;
      chip.setAttribute('data-cat', tag.id);
      
      const labelSpan = document.createElement('span');
      labelSpan.innerText = `#${tag.label}`;
      chip.appendChild(labelSpan);

      // Core Condition: Only allow deletions on tags that aren't part of the system baseline
      const isDefaultTag = ['research', 'work', 'urgent'].includes(tag.id);
      if (!isDefaultTag) {
        const deleteCross = document.createElement('span');
        deleteCross.className = 'delete-tag-x';
        deleteCross.innerText = '×';
        deleteCross.title = 'Remove this tag channel';
        
        deleteCross.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation(); // Stops click from triggering tag selection highlight
          executeTagDeletion(tag.id);
        });
        
        chip.appendChild(deleteCross);
      }
      
      chip.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        selectedCategory = tag.id;
      });

      chipContainer.appendChild(chip);
    });
  });
}

function executeTagDeletion(tagIdTarget) {
  chrome.storage.local.get({ customTags: [] }, (result) => {
    let currentTags = result.customTags;
    currentTags = currentTags.filter(t => t.id !== tagIdTarget);
    
    if (selectedCategory === tagIdTarget) {
      selectedCategory = 'research';
    }

    chrome.storage.local.set({ customTags: currentTags }, () => {
      loadAndRenderChips();
    });
  });
}

function setupTagCreator() {
  const addTagBtn = document.getElementById('addTagBtn');
  if (!addTagBtn) return;

  addTagBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();

    const input = document.getElementById('newTagInput');
    const colorSelect = document.getElementById('newTagColor');
    
    if (!input || !colorSelect) return;
    const rawLabel = input.value.trim();

    if (!rawLabel) return;

    const normalizedId = rawLabel.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const newTagObj = { id: normalizedId, label: rawLabel, color: colorSelect.value };

    const defaultTags = [
      { id: 'research', label: 'Research', color: 'purple' },
      { id: 'work', label: 'Work', color: 'blue' },
      { id: 'urgent', label: 'Urgent', color: 'red' }
    ];

    chrome.storage.local.get({ customTags: defaultTags }, (result) => {
      let tags = result.customTags;

      if (tags.some(t => t.id === normalizedId)) {
        alert('This configuration tag channel already exists.');
        return;
      }

      tags.push(newTagObj);
      chrome.storage.local.set({ customTags: tags }, () => {
        input.value = '';
        selectedCategory = normalizedId; // Sets the new tag as active
        loadAndRenderChips(); // Redraws popup chips
      });
    });
  });
}

function setupSaveButton() {
  const saveBtn = document.getElementById('saveBtn');
  if (!saveBtn) return;

  saveBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    const intentInput = document.getElementById('intentInput').value;

    if (!intentInput.trim()) {
      alert('Please provide a context intent before committing.');
      return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    const now = new Date();
    const savedTab = {
      url: tab.url,
      title: tab.title || 'Untitled Resource',
      intent: intentInput,
      category: selectedCategory, // Saves the tab under your user-created tag ID
      savedAtTimestamp: now.getTime(),
      savedAtDateString: now.toISOString().split('T')[0],
      savedAtDisplay: now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    };

    chrome.storage.local.get({ tabList: [] }, (result) => {
      const currentList = result.tabList;
      currentList.push(savedTab);
      chrome.storage.local.set({ tabList: currentList }, () => {
        chrome.tabs.remove(tab.id);
      });
    });
  });
}