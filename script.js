/**
 * CONFIGURATION
 */
const CONFIG = {
  // ID Spreadsheet
  SHEET_ID: '1EuA-dVoTwLeMGBKTfdTxgWvs_d-s0kmabgFlfyI71pw',
  // GID
  GID: '0',
  // Header kolom wajib
  REQUIRED_HEADERS: ['Tanggal', '勤務名'],
  // Label untuk Libur/Off (Pastikan sama persis dengan yang di Sheet)
  OFF_LABEL: '休み',
  // Override URL jika perlu
  OVERRIDE_CSV_URL: ''
};

/**
 * State Global
 */
let state = {
  currentDate: new Date(),
  scheduleData: {}, 
  isLoading: false
};

/**
 * DOM Elements
 */
const elements = {
  monthJp: document.getElementById('monthJp'),
  monthId: document.getElementById('monthId'),
  grid: document.getElementById('calendarGrid'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn')
};

/**
 * Init
 */
async function init() {
  attachEventListeners();
  await fetchAndProcessData();
  renderCalendar();
}

/**
 * Event Listeners
 */
function attachEventListeners() {
  elements.prevBtn.addEventListener('click', () => changeMonth(-1));
  elements.nextBtn.addEventListener('click', () => changeMonth(1));
}

/**
 * Navigasi Bulan
 */
function changeMonth(delta) {
  state.currentDate.setMonth(state.currentDate.getMonth() + delta);
  renderCalendar();
}

/**
 * Fetch Data
 */
async function fetchAndProcessData() {
  state.isLoading = true;
  elements.grid.innerHTML = '<div style="grid-column: span 7; text-align: center; padding: 20px; color: var(--accent-gold);">Loading Tomoe\'s schedule...</div>';

  try {
    const url = CONFIG.OVERRIDE_CSV_URL || `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/export?format=csv&gid=${CONFIG.GID}`;
    const response = await fetch(url);
    
    if (!response.ok) throw new Error('Gagal mengambil data CSV');
    
    const csvText = await response.text();
    parseCSV(csvText);

  } catch (error) {
    console.error(error);
    elements.grid.innerHTML = `<div style="grid-column: span 7; text-align: center; color: red; padding: 20px;">Error: ${error.message}. Pastikan Sheet dipublikasikan.</div>`;
    useDummyData();
  } finally {
    state.isLoading = false;
  }
}

/**
 * Parse CSV
 */
function parseCSV(csvText) {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length === 0) return;

  const headers = lines[0].split(',').map(h => h.trim());
  
  const dateIdx = headers.indexOf(CONFIG.REQUIRED_HEADERS[0]);
  const workIdx = headers.indexOf(CONFIG.REQUIRED_HEADERS[1]);

  if (dateIdx === -1 || workIdx === -1) {
    throw new Error(`Header CSV tidak lengkap.`);
  }

  state.scheduleData = {};

  for (let i = 1; i < lines.length; i++) {
    const cells = lines[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(c => c.trim().replace(/^"|"$/g, ''));
    
    let dateStr = cells[dateIdx];
    let workStr = cells[workIdx];

    if (!dateStr) continue;

    const normalizedDate = normalizeDate(dateStr);
    if (normalizedDate) {
      state.scheduleData[normalizedDate] = {
        work: workStr
      };
    }
  }
}

/**
 * Normalisasi Tanggal
 */
function normalizeDate(dateStr) {
  let dateObj;
  
  if (dateStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return dateStr;
  }

  const parts = dateStr.split('/');
  if (parts.length >= 2) {
    const month = parts[0].padStart(2, '0');
    const day = parts[1].padStart(2, '0');
    let year = parts.length === 3 ? parts[2] : null;

    if (!year) {
      const today = new Date();
      year = (parseInt(month) < today.getMonth() - 2) 
             ? today.getFullYear() + 1 
             : today.getFullYear();
    }
    
    if (year.length === 2) year = '20' + year;

    return `${year}-${month}-${day}`;
  }
  
  return null; 
}

/**
 * Render Calendar (LOGIKA UTAMA DIPERBAIKI DI SINI)
 */
function renderCalendar() {
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth(); 
  
  const monthNamesJp = ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"];
  const monthNamesId = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  
  elements.monthJp.textContent = monthNamesJp[month];
  elements.monthId.textContent = `${monthNamesId[month]} ${year}`;

  elements.grid.innerHTML = '';

  const firstDayOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDayOfWeek = firstDayOfMonth.getDay();

  // Blank cells
  for (let i = 0; i < startDayOfWeek; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.classList.add('cell', 'is-blank');
    elements.grid.appendChild(emptyCell);
  }

  const todayStr = new Date().toISOString().split('T')[0];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayData = state.scheduleData[dateStr];

    const cell = document.createElement('div');
    cell.classList.add('cell');

    if (dateStr === todayStr) {
      cell.classList.add('is-today');
    }

    // Tanggal
    const dateEl = document.createElement('div');
    dateEl.classList.add('cellDate');
    dateEl.textContent = String(day).padStart(2, '0');
    cell.appendChild(dateEl);

    if (dayData && dayData.work) {
      const contentEl = document.createElement('div');
      contentEl.classList.add('cellContent');

      // --- PERBAIKAN LOGIKA TAMPILAN ---
      
      // Cek apakah ini hari LIBUR (match dengan CONFIG.OFF_LABEL)
      if (dayData.work === CONFIG.OFF_LABEL) {
        // KASUS 1: HARI LIBUR (Yasumi)
        // Tampilkan: HANYA Ikon Api (Foxfire)
        // Sembunyikan: Teks
        
        const iconImg = document.createElement('img');
        iconImg.src = './assets/foxfire.gif'; 
        iconImg.alt = 'Libur'; // Alt text untuk aksesibilitas
        iconImg.classList.add('workIcon');
        // Opsional: Bikin api sedikit lebih besar/tengah karena sendirian
        iconImg.style.width = '24px'; 
        iconImg.style.height = '24px';
        
        contentEl.appendChild(iconImg);
        
        // Tambahkan class penanda libur ke kotak (bisa untuk CSS background beda kalau mau)
        cell.classList.add('is-holiday');
      
      } else {
        // KASUS 2: HARI KERJA (Day shift, Night shift, dll)
        // Tampilkan: HANYA Teks
        // Sembunyikan: Ikon Api
        
        const textSpan = document.createElement('span');
        textSpan.classList.add('workLabel');
        textSpan.textContent = dayData.work;
        contentEl.appendChild(textSpan);
      }

      cell.appendChild(contentEl);
    } else {
      // Tidak ada data (kosong)
      cell.classList.add('is-empty');
    }

    elements.grid.appendChild(cell);
  }
}

/**
 * Dummy Data
 */
function useDummyData() {
  console.warn("Menggunakan data dummy.");
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  
  state.scheduleData = {
    [`${y}-${m}-01`]: { work: '日勤' },   // Muncul Teks "日勤"
    [`${y}-${m}-02`]: { work: '休み' },   // Muncul Api saja
    [`${y}-${m}-03`]: { work: '夜勤入' }, // Muncul Teks "夜勤入"
    [`${y}-${m}-04`]: { work: '休み' },   // Muncul Api saja
  };
  renderCalendar();
}

init();