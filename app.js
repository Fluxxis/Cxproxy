const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const els = {
  themeBtn: document.getElementById('themeBtn'),
  saveBtn: document.getElementById('saveBtn'),
  clearBtn: document.getElementById('clearBtn'),
  proxyInput: document.getElementById('proxyInput'),
  noteInput: document.getElementById('noteInput'),
  debugBox: document.getElementById('debugBox'),
  themeLabel: document.getElementById('themeLabel'),
  platformLabel: document.getElementById('platformLabel'),
  cloudLabel: document.getElementById('cloudLabel'),
  sessionStatus: document.getElementById('sessionStatus'),
  userInfo: document.getElementById('userInfo'),
};

const STORAGE_KEY = 'tg-miniapp-state-v1';

function getInitialState() {
  return {
    url: '',
    note: '',
    theme: 'auto',
    savedAt: null,
  };
}

function loadState() {
  try {
    return { ...getInitialState(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}) };
  } catch {
    return getInitialState();
  }
}

function saveState(next) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

let state = loadState();

function applyTelegramTheme() {
  const params = tg?.themeParams || {};
  const bg = params.bg_color;
  const text = params.text_color;
  const button = params.button_color;
  const secondary = params.secondary_bg_color;

  if (bg) document.documentElement.style.setProperty('--bg', bg);
  if (secondary) document.documentElement.style.setProperty('--bg2', secondary);
  if (text) document.documentElement.style.setProperty('--text', text);
  if (button) {
    document.documentElement.style.setProperty('--accent', button);
    document.documentElement.style.setProperty('--accent-2', button);
  }
}

function render() {
  els.proxyInput.value = state.url || '';
  els.noteInput.value = state.note || '';
  els.themeLabel.textContent = state.theme;
  els.platformLabel.textContent = tg?.platform || 'browser';
  els.sessionStatus.textContent = state.savedAt ? 'Сессия восстановлена' : 'Новая сессия';

  const user = tg?.initDataUnsafe?.user;
  els.userInfo.textContent = user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || `@${user.username}` : 'Гость';

  els.debugBox.textContent = JSON.stringify({
    savedAt: state.savedAt,
    hasTelegram: Boolean(tg),
    colorScheme: tg?.colorScheme || 'unknown',
    initDataAvailable: Boolean(tg?.initData),
    user: user ? { id: user.id, username: user.username } : null,
  }, null, 2);
}

async function syncCloud() {
  const cloud = tg?.CloudStorage;
  if (!cloud?.isSupported?.()) {
    els.cloudLabel.textContent = 'не поддерживается';
    return;
  }
  els.cloudLabel.textContent = 'доступен';
  try {
    await new Promise((resolve, reject) => {
      cloud.setItem(STORAGE_KEY, JSON.stringify(state), (err) => err ? reject(err) : resolve());
    });
  } catch {
    // ignore silently
  }
}

async function restoreCloudIfNeeded() {
  const cloud = tg?.CloudStorage;
  if (!cloud?.isSupported?.()) return;
  try {
    const value = await new Promise((resolve, reject) => {
      cloud.getItem(STORAGE_KEY, (err, val) => err ? reject(err) : resolve(val));
    });
    if (value) {
      const cloudState = JSON.parse(value);
      state = { ...state, ...cloudState };
      saveState(state);
    }
  } catch {
    // ignore silently
  }
}

function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : state.theme === 'light' ? 'auto' : 'dark';
  document.documentElement.dataset.theme = state.theme;
  state.savedAt = new Date().toISOString();
  saveState(state);
  syncCloud();
  render();
}

els.saveBtn.addEventListener('click', async () => {
  state.url = els.proxyInput.value.trim();
  state.note = els.noteInput.value;
  state.savedAt = new Date().toISOString();
  saveState(state);
  await syncCloud();
  render();
  if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
});

els.clearBtn.addEventListener('click', async () => {
  state = getInitialState();
  saveState(state);
  await syncCloud();
  render();
  if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred('warning');
});

els.themeBtn.addEventListener('click', toggleTheme);

(async function init() {
  await restoreCloudIfNeeded();
  applyTelegramTheme();
  render();
})();
