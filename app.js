// Version identifier for deployment verification
console.log(" principal 1 ");

// Safe localStorage wrapper to prevent crashes in private windows / webviews
const safeStorage = {
  getItem(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn('LocalStorage read blocked:', e);
      return null;
    }
  },
  setItem(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn('LocalStorage write blocked:', e);
    }
  },
  removeItem(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn('LocalStorage delete blocked:', e);
    }
  }
};

// Natures List (Standard 25 Pokémon Natures)
const NATURES = [
  'Adamant', 'Bashful', 'Bold', 'Brave', 'Calm',
  'Careful', 'Docile', 'Gentle', 'Hardy', 'Hasty',
  'Impish', 'Jolly', 'Lax', 'Lonely', 'Mild',
  'Modest', 'Naive', 'Naughty', 'Quiet', 'Quirky',
  'Rash', 'Relaxed', 'Sassy', 'Serious', 'Timid'
];

// PokéAPI Caching and Data Store
const store = {
  pokemonList: [], // Array of formatted Pokémon names
  itemsList: [],    // Array of formatted Item names
  pokemonDetails: {}, // Cache of pokemon detailed data: { name: { abilities: [], moves: [], sprite: '' } }
  activeSuggestions: null // Tracks current autocomplete suggestion element
};

// Formatting Helper (slug-name -> Display Name)
// e.g. "choice-band" -> "Choice Band", "raging-bolt" -> "Raging Bolt"
function formatSlug(slug) {
  if (!slug) return '';
  
  // Custom manual mappings for clean VGC naming
  const specialCases = {
    'wellspring-mask': 'Wellspring Mask',
    'hearthflame-mask': 'Hearthflame Mask',
    'cornerstone-mask': 'Cornerstone Mask',
    'single-strike': 'Single Strike',
    'rapid-strike': 'Rapid Strike',
    'roaring-moon': 'Roaring Moon',
    'flutter-mane': 'Flutter Mane',
    'great-tusk': 'Great Tusk',
    'scream-tail': 'Scream Tail',
    'brute-bonnet': 'Brute Bonnet',
    'slither-wing': 'Slither Wing',
    'sandy-shocks': 'Sandy Shocks',
    'iron-treads': 'Iron Treads',
    'iron-bundle': 'Iron Bundle',
    'iron-hands': 'Iron Hands',
    'iron-jugulis': 'Iron Jugulis',
    'iron-moth': 'Iron Moth',
    'iron-thorns': 'Iron Thorns',
    'iron-valiant': 'Iron Valiant',
    'iron-leaves': 'Iron Leaves',
    'iron-crown': 'Iron Crown',
    'iron-boulder': 'Iron Boulder',
    'walking-wake': 'Walking Wake',
    'gouging-fire': 'Gouging Fire',
    'raging-bolt': 'Raging Bolt',
    'ting-lu': 'Ting-Lu',
    'chien-pao': 'Chien-Pao',
    'wo-chien': 'Wo-Chien',
    'chi-yu': 'Chi-Yu',
    'ho-oh': 'Ho-Oh',
    'porygon-z': 'Porygon-Z',
    'porygon2': 'Porygon2',
    'jangmo-o': 'Jangmo-o',
    'hakamo-o': 'Hakamo-o',
    'kommo-o': 'Kommo-o',
    'u-turn': 'U-turn',
    'v-create': 'V-create',
    'trick-room': 'Trick Room',
    'will-o-wisp': 'Will-O-Wisp',
    'multi-attack': 'Multi-Attack',
    'freeze-dry': 'Freeze-Dry',
    'baby-doll-eyes': 'Baby-Doll Eyes',
    'tada-lyser': 'Tada-lyser',
    'soft-boiled': 'Soft-Boiled',
    'self-destruct': 'Self-Destruct',
    'double-edge': 'Double-Edge',
    'mud-slap': 'Mud-Slap',
    'lock-on': 'Lock-On',
    'octazooka': 'Octazooka',
    'sand-attack': 'Sand Attack'
  };

  if (specialCases[slug.toLowerCase()]) {
    return specialCases[slug.toLowerCase()];
  }

  // Remove common suffixes that clutter sheet (e.g. -gmax, -mega, -normal, -incarnate)
  let clean = slug;
  const cleanSuffixes = ['-incarnate', '-normal', '-standard', '-altered', '-land', '-average', '-shield', '-active', '-ordinary', '-50', '-solo'];
  for (const suffix of cleanSuffixes) {
    if (clean.endsWith(suffix)) {
      clean = clean.slice(0, -suffix.length);
    }
  }

  return clean
    .split('-')
    .map(word => {
      if (!word) return '';
      // Capitalize first letter of each word
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

// ----------------------------------------------------
// Initialization and PokéAPI Fetching
// ----------------------------------------------------

async function initPokeData() {
  console.log('Initializing PokeAPI datasets...');
  
  // Try loading cached Pokemon names
  const cachedPokemon = safeStorage.getItem('vgc_pokemon_list');
  const cachedItems = safeStorage.getItem('vgc_items_list');
  
  if (cachedPokemon && cachedItems) {
    try {
      store.pokemonList = JSON.parse(cachedPokemon);
      store.itemsList = JSON.parse(cachedItems);
      console.log('Datasets loaded successfully from local storage.');
    } catch (e) {
      console.warn('Failed to parse cached pokemon lists, fetching again.');
      safeStorage.removeItem('vgc_pokemon_list');
      safeStorage.removeItem('vgc_items_list');
    }
  } else {
    try {
      // Fetch Pokemon list (limit to Generation 9 including DLC)
      const pkResponse = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1025');
      const pkData = await pkResponse.json();
      store.pokemonList = pkData.results.map(p => ({
        name: formatSlug(p.name),
        slug: p.name
      }));
      
      // Fetch Item list (fetch broad set, filter to items likely held in battles)
      const itemResponse = await fetch('https://pokeapi.co/api/v2/item?limit=2100');
      const itemData = await itemResponse.json();
      store.itemsList = itemData.results
        .filter(i => {
          const name = i.name;
          // Filter out TMs, berries are good, key items, letter items, fossils, etc.
          return !name.startsWith('tm') && !name.startsWith('tr') && !name.includes('hm') && !name.includes('badge') && !name.includes('key');
        })
        .map(i => ({
          name: formatSlug(i.name),
          slug: i.name
        }));
      
      // Cache lists for 1 week
      safeStorage.setItem('vgc_pokemon_list', JSON.stringify(store.pokemonList));
      safeStorage.setItem('vgc_items_list', JSON.stringify(store.itemsList));
      console.log('Datasets successfully fetched and cached.');
    } catch (error) {
      console.warn('Could not fetch datasets from PokéAPI. Operating in offline/manual mode.', error);
      // Fallback local list of top VGC Pokemon & Items if offline
      store.pokemonList = [
        { name: 'Koraidon', slug: 'koraidon' },
        { name: 'Miraidon', slug: 'miraidon' },
        { name: 'Flutter Mane', slug: 'flutter-mane' },
        { name: 'Urshifu', slug: 'urshifu-single-strike' },
        { name: 'Urshifu (Rapid Strike)', slug: 'urshifu-rapid-strike' },
        { name: 'Amoonguss', slug: 'amoonguss' },
        { name: 'Tornadus', slug: 'tornadus-incarnate' },
        { name: 'Incineroar', slug: 'incineroar' },
        { name: 'Rillaboom', slug: 'rillaboom' },
        { name: 'Ogerpon', slug: 'ogerpon' },
        { name: 'Chien-Pao', slug: 'chien-pao' },
        { name: 'Chi-Yu', slug: 'chi-yu' },
        { name: 'Ting-Lu', slug: 'ting-lu' },
        { name: 'Raging Bolt', slug: 'raging-bolt' },
        { name: 'Gholdengo', slug: 'gholdengo' },
        { name: 'Farigiraf', slug: 'farigiraf' },
        { name: 'Ursaluna', slug: 'ursaluna' },
        { name: 'Pelipper', slug: 'pelipper' },
        { name: 'Archaludon', slug: 'archaludon' }
      ];
      store.itemsList = [
        { name: 'Focus Sash', slug: 'focus-sash' },
        { name: 'Choice Specs', slug: 'choice-specs' },
        { name: 'Choice Scarf', slug: 'choice-scarf' },
        { name: 'Choice Band', slug: 'choice-band' },
        { name: 'Assault Vest', slug: 'assault-vest' },
        { name: 'Leftovers', slug: 'leftovers' },
        { name: 'Life Orb', slug: 'life-orb' },
        { name: 'Clear Amulet', slug: 'clear-amulet' },
        { name: 'Rocky Helmet', slug: 'rocky-helmet' },
        { name: 'Sitrus Berry', slug: 'sitrus-berry' },
        { name: 'Booster Energy', slug: 'booster-energy' },
        { name: 'Mental Herb', slug: 'mental-herb' }
      ];
    }
  }
}

// Fetch and cache details for a specific Pokemon
async function fetchPokemonDetails(slot, slug) {
  const statusIndicator = document.getElementById(`api-status-${slot}`);
  
  // If already cached
  if (store.pokemonDetails[slug]) {
    updateCardAvatar(slot, store.pokemonDetails[slug].sprite);
    return store.pokemonDetails[slug];
  }
  
  if (statusIndicator) {
    statusIndicator.className = 'pokemon-api-status loading';
  }

  try {
    const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${slug}`);
    if (!response.ok) throw new Error('Pokemon not found');
    const data = await response.json();
    
    const details = {
      abilities: data.abilities.map(a => formatSlug(a.ability.name)),
      moves: data.moves.map(m => formatSlug(m.move.name)).sort(),
      sprite: data.sprites.front_default || ''
    };
    
    // Save to cache
    store.pokemonDetails[slug] = details;
    
    // Update card header status & visual avatar
    if (statusIndicator) {
      statusIndicator.className = 'pokemon-api-status loaded';
    }
    updateCardAvatar(slot, details.sprite);
    
    return details;
  } catch (error) {
    console.error(`Error fetching details for Pokemon slug "${slug}":`, error);
    if (statusIndicator) {
      statusIndicator.className = 'pokemon-api-status'; // reset
    }
    return null;
  }
}

// Show a small Pokemon sprite inside the card header
function updateCardAvatar(slot, spriteUrl) {
  const cardHeader = document.querySelector(`.pokemon-card[data-slot="${slot}"] .pokemon-card-header`);
  if (!cardHeader) return;
  
  let img = cardHeader.querySelector('.pokemon-sprite-preview');
  
  if (spriteUrl) {
    if (!img) {
      img = document.createElement('img');
      img.className = 'pokemon-sprite-preview';
      img.style.width = '36px';
      img.style.height = '36px';
      img.style.marginRight = '8px';
      img.style.order = '-1';
      cardHeader.appendChild(img);
    }
    img.src = spriteUrl;
    img.style.display = 'block';
  } else {
    if (img) img.style.display = 'none';
  }
}

// ----------------------------------------------------
// Autocomplete System
// ----------------------------------------------------

function setupAutocomplete(input, getListCallback, onSelectCallback) {
  const slot = input.dataset.slot;
  const moveNum = input.dataset.move;
  
  // Find matching suggestions element
  let sugId = `suggestions-${input.dataset.field}-${slot}`;
  if (moveNum) {
    sugId = `suggestions-move-${slot}-${moveNum}`;
  }
  
  const suggestionsBox = document.getElementById(sugId);
  if (!suggestionsBox) return;

  // Render suggestion dropdown
  function showSuggestions(val) {
    const list = getListCallback(val);
    
    if (list.length === 0) {
      suggestionsBox.style.display = 'none';
      return;
    }
    
    suggestionsBox.innerHTML = '';
    list.slice(0, 8).forEach(item => {
      const itemEl = document.createElement('div');
      itemEl.className = 'suggestion-item';
      
      const text = typeof item === 'string' ? item : item.name;
      itemEl.innerText = text;
      
      // If object with slug (like pokemon), we can show meta
      if (item.slug) {
        const meta = document.createElement('span');
        meta.className = 'suggestion-meta';
        meta.innerText = 'Species';
        itemEl.appendChild(meta);
      }
      
      itemEl.addEventListener('mousedown', (e) => {
        e.preventDefault(); // Prevents input blur before click registers
        input.value = text;
        suggestionsBox.style.display = 'none';
        if (onSelectCallback) onSelectCallback(item, text);
        
        // Trigger print sheet update
        triggerBindingUpdate(input);
      });
      
      suggestionsBox.appendChild(itemEl);
    });
    
    suggestionsBox.style.display = 'block';
    store.activeSuggestions = suggestionsBox;
  }

  // Event Listeners
  input.addEventListener('input', () => {
    showSuggestions(input.value.trim());
  });

  input.addEventListener('focus', () => {
    showSuggestions(input.value.trim());
  });

  input.addEventListener('blur', () => {
    // Timeout to let mousedown register
    setTimeout(() => {
      suggestionsBox.style.display = 'none';
    }, 200);
  });
}

// ----------------------------------------------------
// Real-time Form Binding
// ----------------------------------------------------

function triggerBindingUpdate(input) {
  const val = input.value.trim();
  
  // Trainer Info Binding
  if (input.id === 'trainer-player-name') {
    document.getElementById('preview-player-name').innerText = val;
  } else if (input.id === 'trainer-game-name') {
    document.getElementById('preview-game-name').innerText = val;
  } else if (input.id === 'trainer-team-name') {
    document.getElementById('preview-team-name').innerText = val;
  } else if (input.id === 'trainer-profile-name') {
    document.getElementById('preview-profile-name').innerText = val;
  } else if (input.id === 'trainer-player-id') {
    document.getElementById('preview-player-id').innerText = val;
  }
  
  // Pokemon details binding
  const slot = input.dataset.slot;
  const field = input.dataset.field;
  const moveNum = input.dataset.move;
  
  if (slot) {
    if (field) {
      const previewEl = document.getElementById(`preview-${field}-${slot}`);
      if (previewEl) previewEl.innerText = val;
      
      // When Pokémon species changes, check if it's a valid one to fetch details
      if (field === 'name') {
        let slug = null;
        if (val) {
          if (store.pokemonList && store.pokemonList.length > 0) {
            const found = store.pokemonList.find(p => p.name.toLowerCase() === val.toLowerCase());
            if (found) slug = found.slug;
          } else {
            // Fallback slug generation if main list is still loading
            slug = val.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
          }
        }
        
        if (slug) {
          fetchPokemonDetails(slot, slug);
        } else {
          // If cleared, remove sprite
          updateCardAvatar(slot, '');
          const status = document.getElementById(`api-status-${slot}`);
          if (status) status.className = 'pokemon-api-status';
        }
      }
    } else if (moveNum) {
      const previewEl = document.getElementById(`preview-move-${slot}-${moveNum}`);
      if (previewEl) previewEl.innerText = val;
    }
  }
  
  // Auto-save form
  saveFormState();
  
  // Check if we should enable remote print
  checkRemotePrintStatus();
}

// Set up all static inputs to bind instantly
function bindAllInputs() {
  const allInputs = document.querySelectorAll('input[type="text"]');
  allInputs.forEach(input => {
    input.addEventListener('input', () => triggerBindingUpdate(input));
    input.addEventListener('change', () => triggerBindingUpdate(input));
  });
}

// ----------------------------------------------------
// Local Caching of Form State
// ----------------------------------------------------

function getUserStorageKey() {
  if (currentUser && currentUser.username) {
    return 'vgc_data_' + currentUser.username.trim().toLowerCase();
  }
  return 'vgc_form_state';
}

function saveFormState() {
  const formState = {
    trainer: {
      playerName: document.getElementById('trainer-player-name').value,
      gameName: document.getElementById('trainer-game-name').value,
      teamName: document.getElementById('trainer-team-name').value,
      profileName: document.getElementById('trainer-profile-name').value,
      playerId: document.getElementById('trainer-player-id').value
    },
    slots: []
  };
  
  for (let i = 1; i <= 6; i++) {
    const card = document.querySelector(`.pokemon-card[data-slot="${i}"]`);
    const slotState = {
      name: card.querySelector('.pk-name').value,
      nature: card.querySelector('.pk-nature').value,
      ability: card.querySelector('.pk-ability').value,
      item: card.querySelector('.pk-item').value,
      moves: [
        card.querySelector('.pk-move[data-move="1"]').value,
        card.querySelector('.pk-move[data-move="2"]').value,
        card.querySelector('.pk-move[data-move="3"]').value,
        card.querySelector('.pk-move[data-move="4"]').value
      ]
    };
    formState.slots.push(slotState);
  }
  
  safeStorage.setItem(getUserStorageKey(), JSON.stringify(formState));
}

function loadFormState() {
  const rawState = safeStorage.getItem(getUserStorageKey());
  if (!rawState) {
    if (currentUser && currentUser.username) {
      const pName = document.getElementById('trainer-player-name');
      if (pName && !pName.value.trim()) {
        pName.value = currentUser.username;
        triggerBindingUpdate(pName);
      }
    }
    return false;
  }
  
  try {
    const state = JSON.parse(rawState);
    
    // Restore Trainer Info
    document.getElementById('trainer-player-name').value = state.trainer.playerName || (currentUser ? currentUser.username : '');
    document.getElementById('trainer-game-name').value = state.trainer.gameName || '';
    document.getElementById('trainer-team-name').value = state.trainer.teamName || '';
    document.getElementById('trainer-profile-name').value = state.trainer.profileName || '';
    document.getElementById('trainer-player-id').value = state.trainer.playerId || '';
    
    // Restore Pokémon Cards
    state.slots.forEach((slot, index) => {
      const slotNum = index + 1;
      const card = document.querySelector(`.pokemon-card[data-slot="${slotNum}"]`);
      
      card.querySelector('.pk-name').value = slot.name || '';
      card.querySelector('.pk-nature').value = slot.nature || '';
      card.querySelector('.pk-ability').value = slot.ability || '';
      card.querySelector('.pk-item').value = slot.item || '';
      
      card.querySelector('.pk-move[data-move="1"]').value = slot.moves[0] || '';
      card.querySelector('.pk-move[data-move="2"]').value = slot.moves[1] || '';
      card.querySelector('.pk-move[data-move="3"]').value = slot.moves[2] || '';
      card.querySelector('.pk-move[data-move="4"]').value = slot.moves[3] || '';
    });
    
    // Trigger preview rendering for all inputs
    document.querySelectorAll('input[type="text"]').forEach(input => triggerBindingUpdate(input));
    return true;
  } catch (err) {
    console.error('Failed to parse form state:', err);
    return false;
  }
}

// ----------------------------------------------------
// Example / Autofill Team Setup
// ----------------------------------------------------

const EXAMPLE_TEAM = {
  trainer: {
    playerName: 'Matias González',
    gameName: 'Matias',
    teamName: 'Reg G Hyper Offense',
    profileName: 'MatiSwitch',
    playerId: '9876543'
  },
  slots: [
    {
      name: 'Koraidon',
      nature: 'Jolly',
      ability: 'Orichalcum Pulse',
      item: 'Clear Amulet',
      moves: ['Collision Course', 'Flare Blitz', 'U-turn', 'Protect']
    },
    {
      name: 'Flutter Mane',
      nature: 'Timid',
      ability: 'Protosynthesis',
      item: 'Choice Specs',
      moves: ['Moonblast', 'Dazzling Gleam', 'Shadow Ball', 'Trick']
    },
    {
      name: 'Chi-Yu',
      nature: 'Modest',
      ability: 'Beads of Ruin',
      item: 'Focus Sash',
      moves: ['Heat Wave', 'Dark Pulse', 'Overheat', 'Protect']
    },
    {
      name: 'Raging Bolt',
      nature: 'Modest',
      ability: 'Protosynthesis',
      item: 'Assault Vest',
      moves: ['Thunderclap', 'Draco Meteor', 'Thunderbolt', 'Snarl']
    },
    {
      name: 'Amoonguss',
      nature: 'Relaxed',
      ability: 'Regenerator',
      item: 'Rocky Helmet',
      moves: ['Spore', 'Rage Powder', 'Pollen Puff', 'Protect']
    },
    {
      name: 'Tornadus',
      nature: 'Timid',
      ability: 'Prankster',
      item: 'Covert Cloak',
      moves: ['Tailwind', 'Bleakwind Storm', 'Sunny Day', 'Taunt']
    }
  ]
};

function fillExampleTeam() {
  // Fill trainer info
  document.getElementById('trainer-player-name').value = EXAMPLE_TEAM.trainer.playerName;
  document.getElementById('trainer-game-name').value = EXAMPLE_TEAM.trainer.gameName;
  document.getElementById('trainer-team-name').value = EXAMPLE_TEAM.trainer.teamName;
  document.getElementById('trainer-profile-name').value = EXAMPLE_TEAM.trainer.profileName;
  document.getElementById('trainer-player-id').value = EXAMPLE_TEAM.trainer.playerId;
  
  // Fill Pokemon
  EXAMPLE_TEAM.slots.forEach((slot, index) => {
    const slotNum = index + 1;
    const card = document.querySelector(`.pokemon-card[data-slot="${slotNum}"]`);
    
    card.querySelector('.pk-name').value = slot.name;
    card.querySelector('.pk-nature').value = slot.nature;
    card.querySelector('.pk-ability').value = slot.ability;
    card.querySelector('.pk-item').value = slot.item;
    
    card.querySelector('.pk-move[data-move="1"]').value = slot.moves[0];
    card.querySelector('.pk-move[data-move="2"]').value = slot.moves[1];
    card.querySelector('.pk-move[data-move="3"]').value = slot.moves[2];
    card.querySelector('.pk-move[data-move="4"]').value = slot.moves[3];
  });
  
  // Update UI and Preview
  document.querySelectorAll('input[type="text"]').forEach(input => triggerBindingUpdate(input));
  saveFormState();
}

function clearForm() {
  if (confirm('¿Estás seguro de que deseas limpiar todos los datos del formulario?')) {
    document.querySelectorAll('input[type="text"]').forEach(input => {
      input.value = '';
      triggerBindingUpdate(input);
    });
    // Remove avatars
    for (let i = 1; i <= 6; i++) {
      updateCardAvatar(i, '');
      const status = document.getElementById(`api-status-${i}`);
      if (status) status.className = 'pokemon-api-status';
    }
    safeStorage.removeItem(getUserStorageKey());
    activeTeamSlotId = null;
    renderTeamSlots();
  }
}

// ----------------------------------------------------
// Local Saved Teams / Slots Manager
// ----------------------------------------------------

let activeTeamSlotId = null;

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('vgc-toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.className = `vgc-toast toast-${type}`;
  
  let icon = 'circle-info';
  if (type === 'success') icon = 'circle-check';
  if (type === 'error') icon = 'circle-exclamation';
  
  toast.innerHTML = `<i class="fa-solid fa-${icon}"></i> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px) scale(0.95)';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function getSavedTeamsStorageKey() {
  if (currentUser && currentUser.username) {
    return 'vgc_saved_teams_' + currentUser.username.trim().toLowerCase();
  }
  return 'vgc_saved_teams_guest';
}

function getSavedTeams() {
  const raw = safeStorage.getItem(getSavedTeamsStorageKey());
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Error al leer equipos guardados:', e);
    return [];
  }
}

function setSavedTeams(teams) {
  safeStorage.setItem(getSavedTeamsStorageKey(), JSON.stringify(teams));
}

function getCurrentFormData() {
  const formState = {
    trainer: {
      playerName: document.getElementById('trainer-player-name')?.value || '',
      gameName: document.getElementById('trainer-game-name')?.value || '',
      teamName: document.getElementById('trainer-team-name')?.value || '',
      profileName: document.getElementById('trainer-profile-name')?.value || '',
      playerId: document.getElementById('trainer-player-id')?.value || ''
    },
    slots: []
  };

  for (let i = 1; i <= 6; i++) {
    const card = document.querySelector(`.pokemon-card[data-slot="${i}"]`);
    const slotState = {
      name: card ? card.querySelector('.pk-name')?.value || '' : '',
      nature: card ? card.querySelector('.pk-nature')?.value || '' : '',
      ability: card ? card.querySelector('.pk-ability')?.value || '' : '',
      item: card ? card.querySelector('.pk-item')?.value || '' : '',
      moves: [
        card ? card.querySelector('.pk-move[data-move="1"]')?.value || '' : '',
        card ? card.querySelector('.pk-move[data-move="2"]')?.value || '' : '',
        card ? card.querySelector('.pk-move[data-move="3"]')?.value || '' : '',
        card ? card.querySelector('.pk-move[data-move="4"]')?.value || '' : ''
      ]
    };
    formState.slots.push(slotState);
  }
  return formState;
}

function formatSlotDate(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderTeamSlots() {
  const container = document.getElementById('teams-slots-list');
  const countBadge = document.getElementById('teams-count-badge');
  if (!container) return;

  const teams = getSavedTeams();
  if (countBadge) {
    countBadge.innerText = `${teams.length} ${teams.length === 1 ? 'equipo' : 'equipos'}`;
  }

  if (teams.length === 0) {
    container.innerHTML = `
      <div class="teams-slots-empty">
        <i class="fa-solid fa-boxes-stacked"></i>
        <p>No tenés equipos guardados aún.</p>
        <small>Armá tu planilla o importá un equipo con Poképaste y hacé clic en <strong>"Guardar Equipo"</strong> para guardarlo en un slot local.</small>
      </div>
    `;
    return;
  }

  container.innerHTML = teams.map((team, index) => {
    const isActive = team.id === activeTeamSlotId;
    const pkChips = (team.slots || []).map((s, sIdx) => {
      const name = s.name && s.name.trim() ? s.name.trim() : `Pk ${sIdx + 1}`;
      const filled = Boolean(s.name && s.name.trim());
      return `<span class="team-pk-chip ${filled ? 'filled' : 'empty'}">${escapeHtml(name)}</span>`;
    }).join('');

    return `
      <div class="team-slot-card ${isActive ? 'active' : ''}" data-team-id="${team.id}">
        <div class="team-slot-main">
          <span class="team-slot-badge">Slot #${index + 1}</span>
          <div class="team-slot-details">
            <div class="team-slot-header-row">
              <h4 class="team-slot-name">${escapeHtml(team.name || 'Equipo sin nombre')}</h4>
              ${isActive ? '<span class="team-slot-active-tag"><i class="fa-solid fa-circle-check"></i> Activo</span>' : ''}
              <span class="team-slot-timestamp">${formatSlotDate(team.updatedAt || team.createdAt)}</span>
            </div>
            <div class="team-slot-pokemon-chips">
              ${pkChips}
            </div>
          </div>
        </div>
        <div class="team-slot-actions">
          <button type="button" class="btn-slot-load" data-team-id="${team.id}" title="Cargar este equipo en la planilla">
            <i class="fa-solid fa-arrow-up-from-bracket"></i> Cargar
          </button>
          <button type="button" class="btn-slot-update" data-team-id="${team.id}" title="Actualizar este slot con la planilla actual">
            <i class="fa-solid fa-arrows-rotate"></i>
          </button>
          <button type="button" class="btn-slot-delete" data-team-id="${team.id}" title="Eliminar este slot">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Attach event listeners for each slot card's actions
  container.querySelectorAll('.btn-slot-load').forEach(btn => {
    btn.addEventListener('click', () => loadTeamSlot(btn.dataset.teamId));
  });

  container.querySelectorAll('.btn-slot-update').forEach(btn => {
    btn.addEventListener('click', () => updateExistingTeamSlot(btn.dataset.teamId));
  });

  container.querySelectorAll('.btn-slot-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteTeamSlot(btn.dataset.teamId));
  });
}

function loadTeamSlot(teamId) {
  const teams = getSavedTeams();
  const team = teams.find(t => t.id === teamId);
  if (!team) {
    showToast('No se encontró el equipo seleccionado.', 'error');
    return;
  }

  activeTeamSlotId = team.id;

  // Restaurar Entrenador
  if (team.trainer) {
    const pName = document.getElementById('trainer-player-name');
    if (pName) pName.value = team.trainer.playerName || (currentUser ? currentUser.username : '');
    const gName = document.getElementById('trainer-game-name');
    if (gName) gName.value = team.trainer.gameName || '';
    const tName = document.getElementById('trainer-team-name');
    if (tName) tName.value = team.name || team.trainer.teamName || '';
    const prName = document.getElementById('trainer-profile-name');
    if (prName) prName.value = team.trainer.profileName || '';
    const pId = document.getElementById('trainer-player-id');
    if (pId) pId.value = team.trainer.playerId || '';
  }

  // Restaurar Pokémon
  if (Array.isArray(team.slots)) {
    team.slots.forEach((slot, index) => {
      const slotNum = index + 1;
      const card = document.querySelector(`.pokemon-card[data-slot="${slotNum}"]`);
      if (!card) return;

      card.querySelector('.pk-name').value = slot.name || '';
      card.querySelector('.pk-nature').value = slot.nature || '';
      card.querySelector('.pk-ability').value = slot.ability || '';
      card.querySelector('.pk-item').value = slot.item || '';

      for (let m = 1; m <= 4; m++) {
        const moveInput = card.querySelector(`.pk-move[data-move="${m}"]`);
        if (moveInput) moveInput.value = (slot.moves && slot.moves[m - 1]) || '';
      }
    });
  }

  // Refrescar inputs, preview de la planilla y sprites
  document.querySelectorAll('input[type="text"]').forEach(input => triggerBindingUpdate(input));
  saveFormState();
  renderTeamSlots();

  showToast(`Equipo "${team.name || 'Slot'}" cargado con éxito.`, 'success');
}

function updateExistingTeamSlot(teamId) {
  const teams = getSavedTeams();
  const idx = teams.findIndex(t => t.id === teamId);
  if (idx === -1) return;

  const currentData = getCurrentFormData();
  teams[idx].trainer = currentData.trainer;
  teams[idx].slots = currentData.slots;
  teams[idx].updatedAt = Date.now();
  if (currentData.trainer.teamName && currentData.trainer.teamName.trim()) {
    teams[idx].name = currentData.trainer.teamName.trim();
  }

  setSavedTeams(teams);
  activeTeamSlotId = teamId;
  renderTeamSlots();
  showToast(`Slot "${teams[idx].name}" actualizado con el equipo actual.`, 'success');
}

function deleteTeamSlot(teamId) {
  const teams = getSavedTeams();
  const team = teams.find(t => t.id === teamId);
  if (!team) return;

  if (confirm(`¿Estás seguro de que deseas eliminar el equipo "${team.name}"?`)) {
    const updated = teams.filter(t => t.id !== teamId);
    setSavedTeams(updated);
    if (activeTeamSlotId === teamId) {
      activeTeamSlotId = null;
    }
    renderTeamSlots();
    showToast('Equipo eliminado de tus slots.', 'info');
  }
}

function createNewTeamSlot() {
  const teamNameInput = document.getElementById('trainer-team-name');
  if (teamNameInput) {
    teamNameInput.value = '';
    triggerBindingUpdate(teamNameInput);
  }

  for (let i = 1; i <= 6; i++) {
    const card = document.querySelector(`.pokemon-card[data-slot="${i}"]`);
    if (card) {
      card.querySelectorAll('input[type="text"]').forEach(input => {
        input.value = '';
        triggerBindingUpdate(input);
      });
      updateCardAvatar(i, '');
      const status = document.getElementById(`api-status-${i}`);
      if (status) status.className = 'pokemon-api-status';
    }
  }

  activeTeamSlotId = null;
  saveFormState();
  renderTeamSlots();
  showToast('Planilla lista para armar un nuevo equipo.', 'info');
}

function openSaveTeamModal() {
  const modal = document.getElementById('save-team-modal');
  const nameInput = document.getElementById('save-team-name-input');
  const chipsContainer = document.getElementById('save-team-preview-chips');
  const targetGroup = document.getElementById('save-team-target-group');
  const targetSelect = document.getElementById('save-team-target-select');

  if (!modal) return;

  const currentData = getCurrentFormData();
  const existingTeams = getSavedTeams();

  // Nombre sugerido
  let suggestedName = currentData.trainer.teamName ? currentData.trainer.teamName.trim() : '';
  if (!suggestedName) {
    if (activeTeamSlotId) {
      const activeTeam = existingTeams.find(t => t.id === activeTeamSlotId);
      if (activeTeam) suggestedName = activeTeam.name;
    } else {
      suggestedName = `Equipo #${existingTeams.length + 1}`;
    }
  }
  if (nameInput) nameInput.value = suggestedName;

  // Chips de preview de los 6 Pokémon
  if (chipsContainer) {
    chipsContainer.innerHTML = currentData.slots.map((s, idx) => {
      const hasName = Boolean(s.name && s.name.trim());
      const pName = hasName ? s.name.trim() : `Slot ${idx + 1} (Vacío)`;
      return `<span class="team-pk-chip ${hasName ? 'filled' : 'empty'}">${escapeHtml(pName)}</span>`;
    }).join('');
  }

  // Selector de destino si hay equipos existentes
  if (targetGroup && targetSelect) {
    if (existingTeams.length > 0) {
      targetGroup.style.display = 'block';
      let optionsHtml = '<option value="new">+ Crear como un nuevo slot de equipo</option>';
      existingTeams.forEach(t => {
        const isSelected = t.id === activeTeamSlotId;
        optionsHtml += `<option value="${t.id}" ${isSelected ? 'selected' : ''}>Sobrescribir: ${escapeHtml(t.name)}</option>`;
      });
      targetSelect.innerHTML = optionsHtml;
    } else {
      targetGroup.style.display = 'none';
      targetSelect.innerHTML = '<option value="new">+ Crear como un nuevo slot de equipo</option>';
    }
  }

  modal.style.display = 'flex';
  if (nameInput) {
    setTimeout(() => {
      nameInput.focus();
      nameInput.select();
    }, 50);
  }
}

function closeSaveTeamModal() {
  const modal = document.getElementById('save-team-modal');
  if (modal) modal.style.display = 'none';
}

function confirmSaveTeamModal() {
  const nameInput = document.getElementById('save-team-name-input');
  const targetSelect = document.getElementById('save-team-target-select');

  const teamName = (nameInput && nameInput.value.trim()) ? nameInput.value.trim() : 'Equipo Sin Nombre';
  const targetMode = targetSelect ? targetSelect.value : 'new';

  const currentData = getCurrentFormData();
  currentData.trainer.teamName = teamName;

  // Actualizar también el campo del formulario visual
  const trainerTeamNameInput = document.getElementById('trainer-team-name');
  if (trainerTeamNameInput) {
    trainerTeamNameInput.value = teamName;
    triggerBindingUpdate(trainerTeamNameInput);
  }

  const teams = getSavedTeams();

  if (targetMode === 'new' || !targetMode) {
    const newTeam = {
      id: 'team_' + Date.now(),
      name: teamName,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      trainer: currentData.trainer,
      slots: currentData.slots
    };
    teams.unshift(newTeam);
    activeTeamSlotId = newTeam.id;
    setSavedTeams(teams);
    showToast(`¡Equipo "${teamName}" guardado en un nuevo slot!`, 'success');
  } else {
    const idx = teams.findIndex(t => t.id === targetMode);
    if (idx !== -1) {
      teams[idx].name = teamName;
      teams[idx].trainer = currentData.trainer;
      teams[idx].slots = currentData.slots;
      teams[idx].updatedAt = Date.now();
      activeTeamSlotId = teams[idx].id;
      setSavedTeams(teams);
      showToast(`¡Slot "${teamName}" actualizado con éxito!`, 'success');
    }
  }

  saveFormState();
  renderTeamSlots();
  closeSaveTeamModal();
}

function initSavedTeamsSystem() {
  const headerSaveBtn = document.getElementById('header-save-team-btn');
  const cardSaveBtn = document.getElementById('card-save-team-btn');
  const cardNewBtn = document.getElementById('card-new-team-btn');

  const modal = document.getElementById('save-team-modal');
  const closeBtn = document.getElementById('close-save-team-modal');
  const cancelBtn = document.getElementById('cancel-save-team-btn');
  const confirmBtn = document.getElementById('confirm-save-team-btn');
  const nameInput = document.getElementById('save-team-name-input');

  if (headerSaveBtn) headerSaveBtn.addEventListener('click', openSaveTeamModal);
  if (cardSaveBtn) cardSaveBtn.addEventListener('click', openSaveTeamModal);
  if (cardNewBtn) cardNewBtn.addEventListener('click', createNewTeamSlot);

  if (closeBtn) closeBtn.addEventListener('click', closeSaveTeamModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeSaveTeamModal);
  if (confirmBtn) confirmBtn.addEventListener('click', confirmSaveTeamModal);

  if (nameInput) {
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirmSaveTeamModal();
      }
    });
  }

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeSaveTeamModal();
    });
  }

  renderTeamSlots();
}

function isShadowBanned() {
  const playerName = document.getElementById('trainer-player-name').value.toLowerCase().trim();
  
  const shouldBan = (
    playerName.includes('juan velasco') || 
    playerName.includes('juan velazco') || 
    playerName.includes('juan ve el asco')
  );

  if (shouldBan) {
    // Silently clear everything without asking
    document.querySelectorAll('input[type="text"]').forEach(input => {
      input.value = '';
      triggerBindingUpdate(input);
    });
    for (let i = 1; i <= 6; i++) {
      updateCardAvatar(i, '');
      const status = document.getElementById(`api-status-${i}`);
      if (status) status.className = 'pokemon-api-status';
    }
    safeStorage.removeItem(getUserStorageKey());

    return true;
  }
  return false;
}

// ----------------------------------------------------
// PDF Generation & Print
// ----------------------------------------------------

function downloadPDF() {
  const element = document.getElementById('print-preview');
  
  if (typeof html2pdf === 'undefined') {
    alert('La librería para generar PDF local se está cargando o fue bloqueada por tu navegador. Como alternativa, haz clic en "Imprimir Ficha" y selecciona "Guardar como PDF".');
    return;
  }

  // Ensure the page fits exactly into an A4 PDF sheet using html2pdf configuration
  const opt = {
    margin: 0,
    filename: 'lista_de_equipo_vgc.pdf',
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { 
      scale: 2, 
      useCORS: true,
      scrollX: 0,
      scrollY: 0
    },
    jsPDF: { 
      unit: 'mm', 
      format: 'a4', 
      orientation: 'portrait' 
    }
  };

  // Temporarily scale print element to ensure perfect conversion
  const originalTransform = element.style.transform;
  const originalLeft = element.style.left;
  const originalPosition = element.style.position;
  
  // Reset mobile scaling transform before PDF capturing to avoid blurry or cropped PDF
  element.style.transform = 'none';
  element.style.left = '0';
  element.style.position = 'static';
  element.style.boxShadow = 'none';
  element.style.border = 'none';

  html2pdf().from(element).set(opt).save()
    .then(() => {
      // Restore styling for screen display
      element.style.transform = originalTransform;
      element.style.left = originalLeft;
      element.style.position = originalPosition;
      element.style.boxShadow = '';
      element.style.border = '';
    })
    .catch(err => {
      console.error('Error compiling PDF:', err);
      alert('Hubo un error al compilar el PDF. Te recomendamos usar el botón "Imprimir Ficha" y elegir la opción "Guardar como PDF" en tu navegador. Detalle: ' + err.message);
      
      // Restore layout
      element.style.transform = originalTransform;
      element.style.left = originalLeft;
      element.style.position = originalPosition;
      element.style.boxShadow = '';
      element.style.border = '';
    });
}

function printSheet() {
  window.print();
}

// ----------------------------------------------------
// Setup Application & Autocomplete Hooks
// ----------------------------------------------------

function setupAllAutocompletes() {
  for (let i = 1; i <= 6; i++) {
    const card = document.querySelector(`.pokemon-card[data-slot="${i}"]`);
    
    const nameInput = card.querySelector('.pk-name');
    const natureInput = card.querySelector('.pk-nature');
    const abilityInput = card.querySelector('.pk-ability');
    const itemInput = card.querySelector('.pk-item');
    const moveInputs = card.querySelectorAll('.pk-move');

    // 1. Pokémon Name Autocomplete
    setupAutocomplete(
      nameInput,
      (val) => {
        if (!val) return [];
        return store.pokemonList.filter(p => p.name.toLowerCase().includes(val.toLowerCase()));
      },
      async (item) => {
        // Fetch details when selected from dropdown
        const details = await fetchPokemonDetails(i, item.slug);
        if (details) {
          // If ability field is empty, recommend the first ability
          if (!abilityInput.value.trim() && details.abilities.length > 0) {
            abilityInput.value = details.abilities[0];
            triggerBindingUpdate(abilityInput);
          }
        }
      }
    );

    // 2. Nature Autocomplete
    setupAutocomplete(
      natureInput,
      (val) => {
        // Return full list on focus, or filter if typing
        if (!val) return NATURES;
        return NATURES.filter(n => n.toLowerCase().startsWith(val.toLowerCase()));
      }
    );

    // 3. Ability Autocomplete (queries cached abilities of currently selected Pokémon)
    setupAutocomplete(
      abilityInput,
      (val) => {
        const pkName = nameInput.value.trim();
        const found = store.pokemonList.find(p => p.name.toLowerCase() === pkName.toLowerCase());
        
        let abilitiesSource = [];
        if (found && store.pokemonDetails[found.slug]) {
          abilitiesSource = store.pokemonDetails[found.slug].abilities;
        }
        
        if (!val) return abilitiesSource;
        return abilitiesSource.filter(a => a.toLowerCase().includes(val.toLowerCase()));
      }
    );

    // 4. Held Item Autocomplete
    setupAutocomplete(
      itemInput,
      (val) => {
        if (!val) return [];
        return store.itemsList.filter(item => item.name.toLowerCase().includes(val.toLowerCase()));
      }
    );

    // 5. Moves Autocomplete (queries cached moves of currently selected Pokémon)
    moveInputs.forEach(moveInput => {
      setupAutocomplete(
        moveInput,
        (val) => {
          const pkName = nameInput.value.trim();
          const found = store.pokemonList.find(p => p.name.toLowerCase() === pkName.toLowerCase());
          
          let movesSource = [];
          if (found && store.pokemonDetails[found.slug]) {
            movesSource = store.pokemonDetails[found.slug].moves;
          }
          
          if (!val) return movesSource;
          return movesSource.filter(m => m.toLowerCase().includes(val.toLowerCase()));
        }
      );
    });
  }
}

// ----------------------------------------------------
// Mobile Responsive Enhancements
// ----------------------------------------------------

function adjustPreviewScale() {
  const previewWrapper = document.querySelector('.preview-wrapper');
  const sheet = document.getElementById('print-preview');
  if (!previewWrapper || !sheet) return;
  
  // Reset style tags to measure natural dimensions
  sheet.style.transform = '';
  sheet.style.transformOrigin = '';
  sheet.style.position = '';
  sheet.style.left = '';
  previewWrapper.style.height = '';
  
  const wrapperWidth = previewWrapper.clientWidth;
  
  // If the tab is transitioning, clientWidth might temporarily be 0.
  // We schedule a retry to re-evaluate scale once layout paint is complete.
  if (wrapperWidth === 0) {
    setTimeout(adjustPreviewScale, 50);
    return;
  }
  
  const sheetWidth = 794; // Standard A4 pixel width at 96 DPI
  
  if (wrapperWidth < sheetWidth + 32) {
    const scale = (wrapperWidth - 32) / sheetWidth;
    const leftOffset = (wrapperWidth - (sheetWidth * scale)) / 2;
    
    sheet.style.transform = `scale(${scale})`;
    sheet.style.transformOrigin = 'top left';
    sheet.style.position = 'relative';
    sheet.style.left = `${leftOffset}px`;
    
    // Scale container height to prevent extra whitespace at bottom
    const sheetHeight = 1123; // Standard A4 pixel height
    previewWrapper.style.height = `${sheetHeight * scale + 32}px`;
  }
}

function setupMobileTabs() {
  const tabButtons = document.querySelectorAll('.tab-btn');
  const mainContent = document.querySelector('.main-content');
  
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      const tab = btn.dataset.tab;
      if (tab === 'preview') {
        mainContent.classList.add('show-preview');
        setTimeout(adjustPreviewScale, 80);
      } else {
        mainContent.classList.remove('show-preview');
      }
    });
  });
  
  window.addEventListener('resize', adjustPreviewScale);
}

// ----------------------------------------------------
// Remote Printing & Email Logic
// ----------------------------------------------------
function checkRemotePrintStatus() {
  const btn = document.getElementById('remote-print-btn');
  if (!btn) return;
  
  const playerName = document.getElementById('trainer-player-name').value.trim();
  let allPokemonFilled = true;
  for (let i = 1; i <= 6; i++) {
    const name = document.querySelector(`.pokemon-card[data-slot="${i}"] .pk-name`).value.trim();
    if (!name) allPokemonFilled = false;
  }
  
  if (playerName && allPokemonFilled) {
    btn.disabled = false;
    btn.style.opacity = '1';
    btn.style.cursor = 'pointer';
    btn.title = 'Enviar PDF a imprimir remota';
  } else {
    btn.disabled = true;
    btn.style.opacity = '0.5';
    btn.style.cursor = 'not-allowed';
    btn.title = 'Llena el nombre del jugador y los 6 Pokémon para habilitar';
  }
}

function generateShowdownText() {
  let text = '';
  for (let i = 1; i <= 6; i++) {
    const card = document.querySelector(`.pokemon-card[data-slot="${i}"]`);
    if (!card) continue;
    
    const name = card.querySelector('.pk-name').value.trim();
    if (!name) continue; // Si no hay nombre, saltamos este slot
    
    const item = card.querySelector('.pk-item').value.trim();
    const ability = card.querySelector('.pk-ability').value.trim();
    const nature = card.querySelector('.pk-nature').value.trim();
    
    const m1 = card.querySelector('.pk-move[data-move="1"]').value.trim();
    const m2 = card.querySelector('.pk-move[data-move="2"]').value.trim();
    const m3 = card.querySelector('.pk-move[data-move="3"]').value.trim();
    const m4 = card.querySelector('.pk-move[data-move="4"]').value.trim();
    
    text += `${name} ${item ? '@ ' + item : ''}\n`;
    if (ability) text += `Ability: ${ability}\n`;
    text += `Level: 50\n`;
    if (nature) text += `${nature} Nature\n`;
    
    if (m1) text += `- ${m1}\n`;
    if (m2) text += `- ${m2}\n`;
    if (m3) text += `- ${m3}\n`;
    if (m4) text += `- ${m4}\n`;
    
    text += '\n';
  }
  return text.trim();
}

async function sendRemotePrint(code) {
  if (code !== '223927') {
    throw new Error('Código incorrecto.');
  }

  // Recolectar datos del entrenador
  const playerName = document.getElementById('trainer-player-name').value.trim() || 'Desconocido';
  const gameName = document.getElementById('trainer-game-name').value.trim() || '-';
  const teamName = document.getElementById('trainer-team-name').value.trim() || '-';
  const profileName = document.getElementById('trainer-profile-name').value.trim() || '-';
  const playerId = document.getElementById('trainer-player-id').value.trim() || '-';

  const showdownData = generateShowdownText();
  
  const emailBody = `¡Hola!

El jugador ${playerName} ha enviado un equipo para imprimir.

DATOS DEL ENTRENADOR:
- Nombre: ${playerName}
- Nombre en el Juego: ${gameName}
- Nombre del Equipo: ${teamName}
- Nombre de Perfil Play! Pokémon: ${profileName}
- Player ID: ${playerId}

=================================
POKEPASTE DEL EQUIPO
(Cópialo y pégalo en el generador)
=================================

${showdownData}`;

  const formData = new FormData();
  formData.append("access_key", "d4a89157-221e-4e3f-8fd4-7ec0d70a3675");
  formData.append("subject", `Impresión Remota VGC: Equipo de ${playerName}`);
  formData.append("from_name", "Generador VGC Remoto");
  formData.append("message", emailBody);

  // Send the email request via Web3Forms
  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    body: formData
  });
  
  const result = await response.json();
  if (!result.success) throw new Error(result.message || 'Error del servidor de correo');
  
  return true;
}

// ----------------------------------------------------
// Pokepaste / Showdown Import Logic
// ----------------------------------------------------

async function handleTeamImport(input) {
  let text = input.trim();
  
  // Soporte Poképaste: Fetch asincrónico si detecta URL
  if (text.includes('pokepast.es/')) {
    try {
      let url = text;
      if (!url.startsWith('http')) url = 'https://' + url;
      if (url.endsWith('/')) url = url.slice(0, -1);
      if (!url.endsWith('/raw')) url += '/raw';
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Network response was not ok');
      text = await response.text();
    } catch (e) {
      alert('Error fetching Pokepaste URL: ' + e.message);
      return;
    }
  }

  const blocks = text.split(/\n\s*\n/).map(b => b.trim()).filter(b => b.length > 0);
  
  for (let i = 0; i < Math.min(blocks.length, 6); i++) {
    const lines = blocks[i].split('\n').map(l => l.trim());
    if (lines.length === 0) continue;
    
    // Extracción de Nombre, Apodo y Objeto
    const firstLine = lines[0];
    let name = '';
    let nickname = '';
    let item = '';
    
    const atParts = firstLine.split('@');
    let pokemonPart = atParts[0].trim();
    if (atParts.length > 1) {
      item = atParts[1].trim();
    }
    
    // Limpiar indicador de género (M) o (F)
    pokemonPart = pokemonPart.replace(/\(M\)|\(F\)/gi, '').trim();
    
    // Separar Apodo de Nombre real
    const nicknameMatch = pokemonPart.match(/(.*)\((.*)\)/);
    if (nicknameMatch) {
      nickname = nicknameMatch[1].trim();
      name = nicknameMatch[2].trim();
    } else {
      name = pokemonPart;
    }

    let ability = '';
    let nature = '';
    const moves = [];
    let level = 50;
    const evs = {};
    const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

    // Extraer propiedades línea por línea
    for (let j = 1; j < lines.length; j++) {
      const line = lines[j];
      
      if (line.startsWith('Ability:')) {
        ability = line.replace('Ability:', '').trim();
      } else if (line.endsWith('Nature')) {
        nature = line.replace('Nature', '').trim();
      } else if (line.startsWith('Level:')) {
        level = parseInt(line.replace('Level:', '').trim()) || 50;
      } else if (line.startsWith('EVs:')) {
        const evParts = line.replace('EVs:', '').split('/');
        evParts.forEach(part => {
          const [val, stat] = part.trim().split(' ');
          if (stat) evs[stat.toLowerCase()] = parseInt(val);
        });
      } else if (line.startsWith('IVs:')) {
        const ivParts = line.replace('IVs:', '').split('/');
        ivParts.forEach(part => {
          const [val, stat] = part.trim().split(' ');
          if (stat) ivs[stat.toLowerCase()] = parseInt(val);
        });
      } else if (line.startsWith('-')) {
        if (moves.length < 4) {
          moves.push(line.replace('-', '').trim());
        }
      }
    }

    // Inyección directo en las clases y convenciones del proyecto
    const slot = i + 1;
    const setAndTrigger = (selector, val) => {
      const el = document.querySelector(`.pokemon-card[data-slot="${slot}"] ${selector}`);
      if (el) {
        el.value = val;
        triggerBindingUpdate(el);
      }
    };

    setAndTrigger('.pk-name', name);
    setAndTrigger('.pk-item', item);
    setAndTrigger('.pk-ability', ability);
    setAndTrigger('.pk-nature', nature);
    
    for (let m = 0; m < 4; m++) {
      const el = document.querySelector(`.pokemon-card[data-slot="${slot}"] .pk-move[data-move="${m+1}"]`);
      if (el) {
        el.value = moves[m] || '';
        triggerBindingUpdate(el);
      }
    }
  }
}

window.handleTeamImport = handleTeamImport;

// ----------------------------------------------------
// Authentication & Moderation System (Local)
// ----------------------------------------------------

const API_BASE = (window.location.protocol === 'file:') ? 'http://localhost:3000' : '';
let currentUser = null;
let authToken = safeStorage.getItem('vgc_auth_token');
let timeoutCountdownTimer = null;

async function checkAccess() {
  try {
    const headers = {};
    if (authToken) {
      headers['Authorization'] = 'Bearer ' + authToken;
    }
    const res = await fetch(API_BASE + '/api/check-access', { headers });
    if (!res.ok) return true;
    const data = await res.json();

    const banOverlay = document.getElementById('lock-ban-overlay');
    const timeoutOverlay = document.getElementById('lock-timeout-overlay');

    if (data.allowed === false) {
      if (data.type === 'deleted') {
        if (banOverlay) banOverlay.style.display = 'none';
        if (timeoutOverlay) timeoutOverlay.style.display = 'none';
        if (timeoutCountdownTimer) {
          clearInterval(timeoutCountdownTimer);
          timeoutCountdownTimer = null;
        }

        safeStorage.removeItem('vgc_auth_token');
        safeStorage.removeItem('vgc_auth_user');
        authToken = null;
        currentUser = null;

        const userHeaderProfile = document.getElementById('user-header-profile');
        const masterPanelBtn = document.getElementById('master-panel-btn');
        const masterModal = document.getElementById('master-panel-modal');
        const authModal = document.getElementById('auth-modal');
        const tabRegister = document.getElementById('auth-tab-register');
        const authError = document.getElementById('auth-error-msg');
        const authPassword = document.getElementById('auth-password');

        if (userHeaderProfile) userHeaderProfile.style.display = 'none';
        if (masterPanelBtn) masterPanelBtn.style.display = 'none';
        if (masterModal) masterModal.style.display = 'none';
        if (tabRegister) tabRegister.click();
        if (authPassword) authPassword.value = '';
        if (authError) {
          authError.innerText = data.message || 'Tu cuenta fue eliminada por el administrador. Debés volver a crear tu cuenta.';
          authError.style.display = 'block';
        }
        if (authModal) authModal.style.display = 'flex';
        return false;
      }
      if (data.type === 'ban') {
        if (timeoutOverlay) timeoutOverlay.style.display = 'none';
        if (banOverlay) banOverlay.style.display = 'flex';
        return false;
      }
      if (data.type === 'timeout') {
        if (banOverlay) banOverlay.style.display = 'none';
        if (timeoutOverlay) timeoutOverlay.style.display = 'flex';
        startTimeoutCountdown(data.timeoutUntil);
        return false;
      }
    } else {
      if (banOverlay) banOverlay.style.display = 'none';
      if (timeoutOverlay) timeoutOverlay.style.display = 'none';
      if (timeoutCountdownTimer) {
        clearInterval(timeoutCountdownTimer);
        timeoutCountdownTimer = null;
      }
      return true;
    }
  } catch (err) {
    return true;
  }
}

function startTimeoutCountdown(timeoutUntil) {
  if (timeoutCountdownTimer) clearInterval(timeoutCountdownTimer);
  const clockEl = document.getElementById('timeout-countdown-clock');

  function updateClock() {
    const now = Date.now();
    const diff = Math.max(0, timeoutUntil - now);

    if (diff <= 0) {
      clearInterval(timeoutCountdownTimer);
      timeoutCountdownTimer = null;
      if (clockEl) clockEl.innerText = '00:00';
      setTimeout(() => {
        window.location.reload();
      }, 1000);
      return;
    }

    const totalSecs = Math.floor(diff / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (clockEl) clockEl.innerText = formatted;
  }

  updateClock();
  timeoutCountdownTimer = setInterval(updateClock, 1000);
}

function initAuthSystem() {
  const authModal = document.getElementById('auth-modal');
  const authForm = document.getElementById('auth-form');
  const authUsername = document.getElementById('auth-username');
  const authPassword = document.getElementById('auth-password');
  const authError = document.getElementById('auth-error-msg');
  const authSubmitBtn = document.getElementById('auth-submit-btn');
  const tabLogin = document.getElementById('auth-tab-login');
  const tabRegister = document.getElementById('auth-tab-register');

  const userHeaderProfile = document.getElementById('user-header-profile');
  const userPillName = document.getElementById('user-pill-name');
  const masterPanelBtn = document.getElementById('master-panel-btn');
  const logoutBtn = document.getElementById('logout-btn');
  const banLogoutBtn = document.getElementById('ban-logout-btn');
  const timeoutLogoutBtn = document.getElementById('timeout-logout-btn');

  let currentAuthTab = 'login';

  // Toggle para mostrar u ocultar contraseña
  const togglePasswordBtn = document.getElementById('toggle-password-btn');
  const togglePasswordIcon = document.getElementById('toggle-password-icon');

  if (togglePasswordBtn && authPassword && togglePasswordIcon) {
    togglePasswordBtn.addEventListener('click', () => {
      const isPassword = authPassword.type === 'password';
      authPassword.type = isPassword ? 'text' : 'password';
      togglePasswordIcon.className = isPassword ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
      togglePasswordBtn.setAttribute('title', isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');
    });
  }

  function updateAuthTab(tab) {
    currentAuthTab = tab;
    if (authError) authError.style.display = 'none';
    if (tab === 'login') {
      tabLogin.classList.add('active');
      tabRegister.classList.remove('active');
      authSubmitBtn.innerHTML = '<i class="fa-solid fa-right-to-bracket"></i> Iniciar Sesión';
    } else {
      tabRegister.classList.add('active');
      tabLogin.classList.remove('active');
      authSubmitBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Crear Cuenta';
    }
  }

  if (tabLogin && tabRegister) {
    tabLogin.addEventListener('click', () => updateAuthTab('login'));
    tabRegister.addEventListener('click', () => updateAuthTab('register'));
  }

  function handleLogout() {
    safeStorage.removeItem('vgc_auth_token');
    safeStorage.removeItem('vgc_auth_user');
    authToken = null;
    currentUser = null;
    window.location.reload();
  }

  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
  if (banLogoutBtn) banLogoutBtn.addEventListener('click', handleLogout);
  if (timeoutLogoutBtn) timeoutLogoutBtn.addEventListener('click', handleLogout);

  function applySession(user, token) {
    currentUser = user;
    authToken = token;
    safeStorage.setItem('vgc_auth_token', token);
    safeStorage.setItem('vgc_auth_user', JSON.stringify(user));

    if (authModal) authModal.style.display = 'none';
    if (userHeaderProfile) userHeaderProfile.style.display = 'flex';
    if (userPillName) userPillName.innerText = user.username;

    if (user.role === 'master' && masterPanelBtn) {
      masterPanelBtn.style.display = 'inline-flex';
    } else if (masterPanelBtn) {
      masterPanelBtn.style.display = 'none';
    }

    // Cargar equipo almacenado del usuario
    loadFormState();
    adjustPreviewScale();
    renderTeamSlots();
  }

  // Restaurar sesión previa si existe
  const storedUserRaw = safeStorage.getItem('vgc_auth_user');
  if (authToken && storedUserRaw) {
    try {
      const parsedUser = JSON.parse(storedUserRaw);
      applySession(parsedUser, authToken);
    } catch (e) {
      authToken = null;
    }
  }

  if (!authToken) {
    if (authModal) authModal.style.display = 'flex';
  }

  // Manejo de Login y Registro
  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = authUsername.value.trim();
      const password = authPassword.value;
      if (!username || !password) return;

      if (authError) authError.style.display = 'none';
      authSubmitBtn.disabled = true;
      authSubmitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Procesando...';

      const endpoint = currentAuthTab === 'login' ? '/api/auth/login' : '/api/auth/register';

      try {
        const res = await fetch(API_BASE + endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (!res.ok) {
          if (authError) {
            authError.innerText = data.error || 'Ocurrió un error al procesar la solicitud.';
            authError.style.display = 'block';
          }
          if (data.type === 'ban' || data.type === 'timeout') {
            await checkAccess();
          }
          return;
        }

        applySession(data.user, data.token);
        await checkAccess();
      } catch (err) {
        if (authError) {
          authError.innerText = 'Error al conectar con el servidor. Reintente en unos instantes.';
          authError.style.display = 'block';
        }
      } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.innerHTML = currentAuthTab === 'login'
          ? '<i class="fa-solid fa-right-to-bracket"></i> Iniciar Sesión'
          : '<i class="fa-solid fa-user-plus"></i> Crear Cuenta';
      }
    });
  }

  // Verificación periódica cada 10 segundos
  setInterval(checkAccess, 10000);
  checkAccess();

  // Configurar Panel Maestro
  setupMasterPanel();
}

function setupMasterPanel() {
  const masterPanelBtn = document.getElementById('master-panel-btn');
  const masterModal = document.getElementById('master-panel-modal');
  const closeBtn = document.getElementById('close-master-panel-btn');
  const refreshBtn = document.getElementById('master-refresh-btn');
  const tbody = document.getElementById('master-users-tbody');
  const countEl = document.getElementById('master-users-count');
  const alertEl = document.getElementById('master-panel-alert');

  if (!masterPanelBtn || !masterModal) return;

  function showPanelAlert(msg, type = 'success') {
    if (!alertEl) return;
    alertEl.className = 'master-panel-alert ' + type;
    alertEl.innerText = msg;
    alertEl.style.display = 'block';
    setTimeout(() => {
      alertEl.style.display = 'none';
    }, 4000);
  }

  async function loadUsers() {
    if (!authToken) return;
    try {
      const res = await fetch(API_BASE + '/api/admin/users', {
        headers: { 'Authorization': 'Bearer ' + authToken }
      });
      const data = await res.json();
      if (!res.ok) {
        showPanelAlert(data.error || 'Error al obtener usuarios.', 'error');
        return;
      }

      if (countEl) countEl.innerText = `${data.users.length} usuarios registrados`;
      if (!tbody) return;
      tbody.innerHTML = '';

      data.users.forEach(u => {
        const tr = document.createElement('tr');
        const lastSeenDate = u.lastSeen ? new Date(u.lastSeen).toLocaleString('es-AR') : 'Nunca';

        let statusBadge = '<span class="badge-status badge-status-active"><i class="fa-solid fa-check"></i> Activo</span>';
        if (u.status === 'banned') {
          statusBadge = '<span class="badge-status badge-status-banned"><i class="fa-solid fa-ban"></i> Baneado</span>';
        } else if (u.status === 'timeout') {
          const timeLeftMins = u.timeoutUntil ? Math.max(1, Math.round((u.timeoutUntil - Date.now()) / 60000)) : 0;
          statusBadge = `<span class="badge-status badge-status-timeout"><i class="fa-solid fa-clock"></i> Timeout (${timeLeftMins}m)</span>`;
        }

        const roleBadge = u.isMaster
          ? '<span class="badge-role badge-role-master"><i class="fa-solid fa-crown"></i> Maestro</span>'
          : '<span class="badge-role badge-role-user">Usuario</span>';

        let actionButtons = '';
        if (u.isMaster) {
          actionButtons = '<span style="color: #94a3b8; font-size: 12px; font-style: italic;">Inmune a sanciones</span>';
        } else {
          const safeUsername = escapeHtml(u.username);
          actionButtons = `
            <div class="master-action-btn-group">
              <button class="master-btn-action btn-act-timeout" data-username="${safeUsername}" data-action="timeout" data-mins="15" title="Timeout 15m">15m</button>
              <button class="master-btn-action btn-act-timeout" data-username="${safeUsername}" data-action="timeout" data-mins="60" title="Timeout 1h">1h</button>
              <button class="master-btn-action btn-act-timeout" data-username="${safeUsername}" data-action="timeout" data-mins="1440" title="Timeout 24h">24h</button>
              <button class="master-btn-action btn-act-ban" data-username="${safeUsername}" data-action="ban" title="Banear usuario e IP"><i class="fa-solid fa-ban"></i> Ban</button>
              <button class="master-btn-action btn-act-unban" data-username="${safeUsername}" data-action="unban" title="Levantar sanciones"><i class="fa-solid fa-rotate-left"></i> Desbanear</button>
              <button class="master-btn-action btn-act-delete" data-username="${safeUsername}" data-action="delete" title="Eliminar cuenta (deberá volver a registrarse)"><i class="fa-solid fa-trash-can"></i> Eliminar</button>
            </div>
          `;
        }

        tr.innerHTML = `
          <td><strong>${escapeHtml(u.username)}</strong></td>
          <td>${roleBadge}</td>
          <td><code style="background: #f1f5f9; padding: 2px 6px; border-radius: 4px;">${escapeHtml(u.lastIp || '127.0.0.1')}</code></td>
          <td style="color: #64748b;">${lastSeenDate}</td>
          <td>${statusBadge}</td>
          <td style="text-align: right;">${actionButtons}</td>
        `;

        tbody.appendChild(tr);
      });

      // Bind botones de moderación
      tbody.querySelectorAll('.master-btn-action').forEach(btn => {
        btn.addEventListener('click', async () => {
          const username = btn.dataset.username;
          const action = btn.dataset.action;
          const mins = btn.dataset.mins;

          if (action === 'delete') {
            const confirmed = confirm(
              `¿Estás seguro de que deseas eliminar la cuenta de "${username}"?\n` +
              `Su usuario será borrado y tendrá que volver a crear su cuenta para ingresar.`
            );
            if (!confirmed) return;
          }

          btn.disabled = true;
          try {
            const actRes = await fetch(API_BASE + '/api/admin/action', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + authToken
              },
              body: JSON.stringify({ action, username, durationMinutes: mins })
            });
            const actData = await actRes.json();
            if (!actRes.ok) {
              showPanelAlert(actData.error || 'Error al ejecutar acción.', 'error');
            } else {
              showPanelAlert(actData.message || 'Acción aplicada correctamente.', 'success');
              await loadUsers();
            }
          } catch (err) {
            showPanelAlert('Error de conexión al moderar.', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      });

    } catch (e) {
      showPanelAlert('Error al conectar con la API de administración.', 'error');
    }
  }

  masterPanelBtn.addEventListener('click', () => {
    masterModal.style.display = 'flex';
    loadUsers();
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      masterModal.style.display = 'none';
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      loadUsers();
    });
  }
}

// ----------------------------------------------------
// Main Execution Entrypoint
// ----------------------------------------------------

async function main() {
  bindAllInputs();
  
  // Verificación al escribir el nombre
  const playerNameInput = document.getElementById('trainer-player-name');
  if (playerNameInput) {
    playerNameInput.addEventListener('change', () => {
      isShadowBanned();
    });
  }

  // Set up action triggers
  document.getElementById('fill-example-btn').addEventListener('click', fillExampleTeam);
  document.getElementById('clear-form-btn').addEventListener('click', clearForm);
  document.getElementById('download-pdf-btn').addEventListener('click', (e) => {
    if (isShadowBanned()) { e.preventDefault(); e.stopPropagation(); return; }
    downloadPDF();
  });
  document.getElementById('print-sheet-btn').addEventListener('click', (e) => {
    if (isShadowBanned()) { e.preventDefault(); e.stopPropagation(); return; }
    printSheet();
  });

  function checkLockdown() {
    // Forzar siempre la zona horaria de Argentina, ignorando la configuración del celular
    const argDateString = new Date().toLocaleString("en-US", {timeZone: "America/Argentina/Buenos_Aires"});
    const argTime = new Date(argDateString);
    
    const day = argTime.getDay();
    const time = argTime.getHours() + (argTime.getMinutes() / 60);
    const isTodayNov21 = argTime.getFullYear() === 2026 && argTime.getMonth() === 10 && argTime.getDate() === 21;

    // Jueves (4): 14:30 a 18:00
    if (day === 4 && time >= 14.5 && time < 18.0) return true;
    // Viernes (5): 18:00 a 21:00
    if (day === 5 && time >= 18.0 && time < 21.0) return true;
    // Sábado (6): 11:00 a 15:00 (Solo por hoy 21/11/2026 se da gracia hasta las 11:40)
    const satStart = isTodayNov21 ? (11 + 40/60) : 11.0;
    if (day === 6 && time >= satStart && time < 15.0) return true;

    return false;
  }

  function updateCountdown() {
    const countdownEl = document.getElementById('lockdown-countdown');
    if (!countdownEl) return;
    
    const argDateString = new Date().toLocaleString("en-US", {timeZone: "America/Argentina/Buenos_Aires"});
    const argTime = new Date(argDateString);
    const day = argTime.getDay();
    const time = argTime.getHours() + (argTime.getMinutes() / 60) + (argTime.getSeconds() / 3600);
    const isTodayNov21 = argTime.getFullYear() === 2026 && argTime.getMonth() === 10 && argTime.getDate() === 21;
    const satStart = isTodayNov21 ? (11 + 40/60) : 11.0;

    const rules = [
      { day: 4, start: 14.5, end: 18.0 },
      { day: 5, start: 18.0, end: 21.0 },
      { day: 6, start: satStart, end: 15.0 }
    ];

    let currentRule = null;
    let upcomingRule = null;

    for (let rule of rules) {
      if (day === rule.day && time >= rule.start && time < rule.end) {
        currentRule = rule;
        break;
      }
      if (day === rule.day && time < rule.start) {
        upcomingRule = rule;
        break;
      }
    }

    if (currentRule) {
      const hoursLeft = currentRule.end - time;
      const h = Math.floor(hoursLeft);
      const m = Math.floor((hoursLeft - h) * 60);
      const s = Math.floor(((hoursLeft - h) * 60 - m) * 60);
      
      countdownEl.style.display = 'block';
      countdownEl.style.color = '#dc2626'; // Red
      countdownEl.innerHTML = `<i class="fa-solid fa-clock"></i> El envío está CERRADO. Faltan ${h}h ${m}m ${s}s para que se active.`;
    } else if (upcomingRule) {
      const hoursLeft = upcomingRule.start - time;
      const h = Math.floor(hoursLeft);
      const m = Math.floor((hoursLeft - h) * 60);
      const s = Math.floor(((hoursLeft - h) * 60 - m) * 60);
      
      countdownEl.style.display = 'block';
      countdownEl.style.color = '#ea580c'; // Orange
      countdownEl.innerHTML = `<i class="fa-solid fa-clock"></i> Faltan ${h}h ${m}m ${s}s para el cierre de envíos.`;
    } else {
      countdownEl.style.display = 'none';
    }
  }

  // Start the countdown timer
  setInterval(updateCountdown, 1000);
  updateCountdown();

  // Set up Remote Print Modal logic
  const rpBtn = document.getElementById('remote-print-btn');
  const rpModal = document.getElementById('remote-print-modal');
  const rpCancel = document.getElementById('cancel-remote-print-btn');
  const rpSend = document.getElementById('send-remote-print-btn');
  const rpCode = document.getElementById('remote-print-code');
  const rpStatus = document.getElementById('remote-print-status');

  if (rpBtn && rpModal) {
    rpBtn.addEventListener('click', async () => {
      if (rpBtn.disabled) return;
      
      // Shadowban check
      if (isShadowBanned()) return;
      
      // Verificar acceso/moderación en servidor local
      const accessAllowed = await checkAccess();
      if (!accessAllowed) return;
      
      // Validar horario de Lockdown
      if (checkLockdown()) {
        alert("¡Llegaste tarde! El envío remoto de equipos está cerrado en este horario. Presenta tu ficha en papel.");
        return;
      }

      rpModal.style.display = 'flex';
      rpCode.value = '';
      rpStatus.style.display = 'none';
    });
    rpCancel.addEventListener('click', () => {
      rpModal.style.display = 'none';
    });
    rpSend.addEventListener('click', async () => {
      const code = rpCode.value.trim();
      rpStatus.style.display = 'block';
      rpStatus.style.color = '#0f172a';
      rpStatus.innerText = 'Generando PDF y enviando...';
      rpSend.disabled = true;

      try {
        await sendRemotePrint(code);
        rpStatus.style.color = '#10b981';
        rpStatus.innerText = '¡PDF enviado exitosamente a la impresora remota!';
        setTimeout(() => { rpModal.style.display = 'none'; rpSend.disabled = false; }, 2000);
      } catch (err) {
        rpStatus.style.color = '#ef4444';
        rpStatus.innerText = err.message || 'Error al enviar.';
        rpSend.disabled = false;
      }
    });
  }

  // Set up Pokepaste Modal logic
  const modal = document.getElementById('pokepaste-modal');
  const importBtn = document.getElementById('import-showdown-btn');
  const closeBtn = document.getElementById('close-modal-btn');
  const confirmBtn = document.getElementById('confirm-import-btn');
  const textarea = document.getElementById('pokepaste-textarea');

  if (importBtn && modal) {
    importBtn.addEventListener('click', () => {
      modal.style.display = 'flex';
      textarea.value = '';
    });
    closeBtn.addEventListener('click', () => {
      modal.style.display = 'none';
    });
    confirmBtn.addEventListener('click', async () => {
      const input = textarea.value;
      if (input.trim()) {
        confirmBtn.innerText = 'Cargando...';
        await handleTeamImport(input);
        confirmBtn.innerText = 'Importar Equipo';
        modal.style.display = 'none';
      }
    });
  }

  // Load mobile responsive structures
  setupMobileTabs();

  // Load PokeAPI datasets in the background without blocking the UI
  initPokeData();
  
  // Hook up autocompletes
  setupAllAutocompletes();
  
  // Inicializar sistema de autenticación y moderación local
  initAuthSystem();

  // Inicializar gestor de slots de equipos guardados localmente
  initSavedTeamsSystem();

  // Recover form state from previous session
  loadFormState();
  
  // Adjust scaling after data is loaded
  adjustPreviewScale();
}

// Fire!
document.addEventListener('DOMContentLoaded', main);

