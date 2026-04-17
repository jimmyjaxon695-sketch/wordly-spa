/**
 * Wordly — Interactive Dictionary SPA
 * Uses the Free Dictionary API: https://dictionaryapi.dev
 */

// ============================================================
// DOM References
// ============================================================
const searchForm = document.getElementById('search-form');
const wordInput = document.getElementById('word-input');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorTitle = document.getElementById('error-title');
const errorMessage = document.getElementById('error-message');
const wordResult = document.getElementById('word-result');
const resultWord = document.getElementById('result-word');
const resultPhonetic = document.getElementById('result-phonetic');
const audioBtn = document.getElementById('audio-btn');
const meaningsContainer = document.getElementById('meanings-container');
const synonymsSection = document.getElementById('synonyms-section');
const synonymsList = document.getElementById('synonyms-list');
const antonymsSection = document.getElementById('antonyms-section');
const antonymsList = document.getElementById('antonyms-list');
const sourceSection = document.getElementById('source-section');
const sourceLink = document.getElementById('source-link');

// ============================================================
// State
// ============================================================
let currentAudio = null;

// ============================================================
// Utility: Show / hide panels
// ============================================================
function showPanel(panel) {
  [loadingState, errorState, wordResult].forEach(el => el.classList.add('hidden'));
  if (panel) panel.classList.remove('hidden');
}

// ============================================================
// Fetch word data from the Free Dictionary API
// ============================================================
async function fetchWord(word) {
  const API_URL = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;

  const response = await fetch(API_URL);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('NOT_FOUND');
    }
    throw new Error('API_ERROR');
  }

  const data = await response.json();
  return data;
}

// ============================================================
// Parse API response: extract phonetic text and audio URL
// ============================================================
function extractPhonetics(entry) {
  let text = '';
  let audioUrl = '';

  if (entry.phonetic) {
    text = entry.phonetic;
  }

  if (entry.phonetics && entry.phonetics.length > 0) {
    for (const p of entry.phonetics) {
      if (!text && p.text) text = p.text;
      if (!audioUrl && p.audio) audioUrl = p.audio;
    }
  }

  return { text, audioUrl };
}

// ============================================================
// Parse API response: collect all synonyms and antonyms
// ============================================================
function extractWordLists(entries) {
  const synonyms = new Set();
  const antonyms = new Set();

  entries.forEach(entry => {
    entry.meanings.forEach(meaning => {
      meaning.synonyms?.forEach(s => synonyms.add(s));
      meaning.antonyms?.forEach(a => antonyms.add(a));
      meaning.definitions?.forEach(def => {
        def.synonyms?.forEach(s => synonyms.add(s));
        def.antonyms?.forEach(a => antonyms.add(a));
      });
    });
  });

  return {
    synonyms: [...synonyms].slice(0, 12),
    antonyms: [...antonyms].slice(0, 12)
  };
}

// ============================================================
// Build a single meaning block (part of speech + definitions)
// ============================================================
function buildMeaningBlock(meaning) {
  const block = document.createElement('div');
  block.className = 'meaning-block';
  block.setAttribute('role', 'region');
  block.setAttribute('aria-label', `${meaning.partOfSpeech} definitions`);

  const pos = document.createElement('span');
  pos.className = 'part-of-speech';
  pos.textContent = meaning.partOfSpeech;
  block.appendChild(pos);

  const list = document.createElement('ul');
  list.className = 'definitions-list';

  meaning.definitions.slice(0, 4).forEach((def, index) => {
    const item = document.createElement('li');
    item.className = 'definition-item';
    item.setAttribute('role', 'listitem');

    const num = document.createElement('span');
    num.className = 'definition-num';
    num.setAttribute('aria-hidden', 'true');
    num.textContent = index + 1;

    const content = document.createElement('div');
    content.className = 'definition-content';

    const defText = document.createElement('p');
    defText.className = 'definition-text';
    defText.textContent = def.definition;
    content.appendChild(defText);

    if (def.example) {
      const example = document.createElement('p');
      example.className = 'example-text';
      example.textContent = `"${def.example}"`;
      content.appendChild(example);
    }

    item.appendChild(num);
    item.appendChild(content);
    list.appendChild(item);
  });

  block.appendChild(list);
  return block;
}

// ============================================================
// Build clickable word pill (synonym / antonym)
// ============================================================
function buildWordPill(word, type) {
  const pill = document.createElement('span');
  pill.className = `word-pill ${type}-pill`;
  pill.textContent = word;
  pill.setAttribute('role', 'listitem');
  pill.setAttribute('tabindex', '0');
  pill.title = `Search for "${word}"`;

  const searchForWord = () => {
    wordInput.value = word;
    searchWord(word);
  };

  pill.addEventListener('click', searchForWord);
  pill.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      searchForWord();
    }
  });

  return pill;
}

// ============================================================
// Render full results to the DOM
// ============================================================
function renderResults(entries) {
  const firstEntry = entries[0];
  const { text: phoneticText, audioUrl } = extractPhonetics(firstEntry);
  const { synonyms, antonyms } = extractWordLists(entries);

  // Word title & phonetic
  resultWord.textContent = firstEntry.word;
  resultPhonetic.textContent = phoneticText || '';

  // Audio button
  if (audioUrl) {
    currentAudio = new Audio(audioUrl);
    audioBtn.classList.remove('hidden');
  } else {
    currentAudio = null;
    audioBtn.classList.add('hidden');
  }

  // Meanings
  meaningsContainer.innerHTML = '';
  entries.forEach(entry => {
    entry.meanings.forEach(meaning => {
      meaningsContainer.appendChild(buildMeaningBlock(meaning));
    });
  });

  // Synonyms
  synonymsList.innerHTML = '';
  if (synonyms.length > 0) {
    synonyms.forEach(word => synonymsList.appendChild(buildWordPill(word, 'synonym')));
    synonymsSection.classList.remove('hidden');
  } else {
    synonymsSection.classList.add('hidden');
  }

  // Antonyms
  antonymsList.innerHTML = '';
  if (antonyms.length > 0) {
    antonyms.forEach(word => antonymsList.appendChild(buildWordPill(word, 'antonym')));
    antonymsSection.classList.remove('hidden');
  } else {
    antonymsSection.classList.add('hidden');
  }

  // Source link
  const sourceUrl = firstEntry.sourceUrls?.[0] || '';
  if (sourceUrl) {
    sourceLink.href = sourceUrl;
    sourceLink.textContent = sourceUrl;
    sourceSection.classList.remove('hidden');
  } else {
    sourceSection.classList.add('hidden');
  }

  showPanel(wordResult);
}

// ============================================================
// Display an error to the user
// ============================================================
function showError(type) {
  if (type === 'NOT_FOUND') {
    errorTitle.textContent = 'Word not found';
    errorMessage.textContent =
      'We couldn\'t find a definition for this word. Try checking the spelling or searching for a different word.';
  } else if (type === 'EMPTY') {
    errorTitle.textContent = 'Please enter a word';
    errorMessage.textContent = 'The search field is empty. Type a word to look it up.';
  } else {
    errorTitle.textContent = 'Something went wrong';
    errorMessage.textContent =
      'There was a problem connecting to the dictionary. Please check your internet connection and try again.';
  }
  showPanel(errorState);
}

// ============================================================
// Main search function
// ============================================================
async function searchWord(word) {
  const trimmed = word.trim();

  // Validate input
  if (!trimmed) {
    showError('EMPTY');
    return;
  }

  // Show loading
  showPanel(loadingState);

  try {
    const data = await fetchWord(trimmed);
    renderResults(data);
  } catch (err) {
    if (err.message === 'NOT_FOUND') {
      showError('NOT_FOUND');
    } else {
      showError('API_ERROR');
      console.error('Dictionary API error:', err);
    }
  }
}

// ============================================================
// Event Listeners
// ============================================================

// Form submission
searchForm.addEventListener('submit', e => {
  e.preventDefault();
  searchWord(wordInput.value);
});

// Audio playback
audioBtn.addEventListener('click', () => {
  if (!currentAudio) return;

  if (audioBtn.classList.contains('playing')) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    audioBtn.classList.remove('playing');
    return;
  }

  audioBtn.classList.add('playing');
  currentAudio.play().catch(() => {
    audioBtn.classList.remove('playing');
  });

  currentAudio.onended = () => {
    audioBtn.classList.remove('playing');
  };
});

// Allow pressing Enter in the input to trigger search (already handled by form submit,
// but this ensures correct behaviour if the form is bypassed)
wordInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    searchWord(wordInput.value);
  }
});
