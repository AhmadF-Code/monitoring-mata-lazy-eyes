// Monitoring Mata Hana - 100% Pure Vanilla JS Offline PWA
// 0 library eksternal, 0 CDN, 0 tracker, 100% lokal di perangkat.

const SESSIONS = [
  { key: 'pagi', label: 'Pagi', range: '06.01 - 10.00', icon: '☀', defaultTime: '07:30' },
  { key: 'siang', label: 'Siang', range: '10.01 - 15.00', icon: '☼', defaultTime: '12:00' },
  { key: 'sore', label: 'Sore', range: '15.01 - 18.00', icon: '◐', defaultTime: '16:00' },
  { key: 'malam', label: 'Malam', range: '18.01 - 06.00', icon: '☾', defaultTime: '19:30' }
];

const GAZE_DIRECTIONS = [
  { key: 'up_left', label: 'Atas-Kiri', arrow: '↖' },
  { key: 'up', label: 'Atas', arrow: '↑' },
  { key: 'up_right', label: 'Atas-Kanan', arrow: '↗' },
  { key: 'left', label: 'Kiri', arrow: '←' },
  { key: 'center', label: 'Lurus', arrow: '●' },
  { key: 'right', label: 'Kanan', arrow: '→' },
  { key: 'down_left', label: 'Bawah-Kiri', arrow: '↙' },
  { key: 'down', label: 'Bawah', arrow: '↓' },
  { key: 'down_right', label: 'Bawah-Kanan', arrow: '↘' }
];

const QUICK_TAGS = [
  'Baru bangun',
  'Mengantuk',
  'Lelah',
  'Saat melamun',
  'Habis lihat layar',
  'Fokus dekat'
];

const AFFECTED_EYES = [
  { key: 'left', label: 'Mata Kiri' },
  { key: 'right', label: 'Mata Kanan' },
  { key: 'both', label: 'Keduanya' }
];

// ---- Helpers Tanggal & Deteksi Sesi ----

function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatDisplayDate(date) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function formatTime(date) {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function addDays(date, delta) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + delta);
  return d;
}

// Deteksi otomatis sesi & tanggal monitoring sesuai aturan:
// Pagi 06.01-10.00 | Siang 10.01-15.00 | Sore 15.01-18.00 | Malam 18.01-06.00 (00.00-06.00 -> H-1)
function detectSessionAndDate(now = new Date()) {
  const totalMin = now.getHours() * 60 + now.getMinutes();
  const dateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (totalMin >= 361 && totalMin <= 600) {
    return { session: 'pagi', date: dateOnly, dateKey: formatDateKey(dateOnly) };
  }
  if (totalMin >= 601 && totalMin <= 900) {
    return { session: 'siang', date: dateOnly, dateKey: formatDateKey(dateOnly) };
  }
  if (totalMin >= 901 && totalMin <= 1080) {
    return { session: 'sore', date: dateOnly, dateKey: formatDateKey(dateOnly) };
  }
  if (totalMin >= 1081) {
    return { session: 'malam', date: dateOnly, dateKey: formatDateKey(dateOnly) };
  }
  const prev = addDays(dateOnly, -1);
  return { session: 'malam', date: prev, dateKey: formatDateKey(prev) };
}

function sessionMeta(key) {
  return SESSIONS.find((s) => s.key === key) || SESSIONS[0];
}

function eyeLabel(key) {
  const found = AFFECTED_EYES.find((e) => e.key === key);
  return found ? found.label : '';
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2400);
}

// ---- App State ----

const state = {
  activeTab: 'today',
  childName: 'Hana',
  reminderTimes: { pagi: '07:30', siang: '12:00', sore: '16:00', malam: '19:30' },
  selectedDate: detectSessionAndDate().date,
  analyticsDays: 7,
  analyticsStart: formatDateKey(addDays(detectSessionAndDate().date, -6)),
  analyticsEnd: detectSessionAndDate().dateKey,
  tableFilter: 'all',
  reportStart: formatDateKey(addDays(detectSessionAndDate().date, -13)),
  reportEnd: detectSessionAndDate().dateKey,
  includePhotosInPdf: true,
  sheet: null,
  pendingPhotoDirection: null,
  previewDirection: null
};

// ---- Tab Navigation ----

const TAB_TITLES = {
  today: 'Monitoring Harian',
  analytics: 'Grafik & Tabel Aktivitas',
  report: 'Riwayat & Laporan PDF',
  settings: 'Pengaturan'
};

function switchTab(tab) {
  state.activeTab = tab;
  document.getElementById('topbar-title').textContent = TAB_TITLES[tab];
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  document.getElementById(`tab-${tab}`).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  renderActiveTab();
}

async function renderActiveTab() {
  if (state.activeTab === 'today') await renderToday();
  if (state.activeTab === 'analytics') await renderAnalytics();
  if (state.activeTab === 'report') await renderReport();
  if (state.activeTab === 'settings') await renderSettings();
}

// ---- TAB 1: HARI INI ----

async function renderToday() {
  const container = document.getElementById('tab-today');
  const now = new Date();
  const detected = detectSessionAndDate(now);
  const selectedKey = formatDateKey(state.selectedDate);
  const isToday = selectedKey === detected.dateKey;
  const records = await EyeDB.getRecordsByDate(selectedKey);

  const recList = Object.values(records);
  const completedCount = recList.length;
  const julingCount = recList.filter((r) => r.condition === 'strabismus').length;

  const summaryLine =
    completedCount === 0
      ? ''
      : julingCount === 0
      ? `<p class="hero-summary">Semua sesi tercatat: Tidak Juling (Normal)</p>`
      : `<p class="hero-summary">Tercatat ${julingCount} sesi Ada Juling dari ${completedCount} sesi</p>`;

  let html = `
    <div class="hero-card">
      <div class="hero-top">
        <div>
          <h2 class="hero-title">Monitoring Mata ${escapeHtml(state.childName)}</h2>
          <p class="hero-sub">Sekarang: ${formatTime(now)} • Sesi ${sessionMeta(detected.session).label}</p>
        </div>
        <div class="hero-counter">
          <strong>${completedCount} / 4</strong>
          <span>Sesi</span>
        </div>
      </div>
      <div class="date-nav">
        <button id="prev-day-btn" aria-label="Hari sebelumnya">‹</button>
        <span class="date-label" id="today-date-label">
          ${isToday ? `Hari Ini • ${formatShortDate(state.selectedDate)}` : formatDisplayDate(state.selectedDate)}
        </span>
        <button id="next-day-btn" aria-label="Hari berikutnya" ${isToday ? 'disabled' : ''}>›</button>
      </div>
      ${summaryLine}
    </div>
  `;

  for (const s of SESSIONS) {
    const rec = records[s.key];
    const isActiveNow = isToday && detected.session === s.key;
    const photoCount = rec ? Object.keys(rec.photos || {}).length : 0;

    html += `
      <div class="card ${isActiveNow ? 'active-session' : ''}" data-open-session="${s.key}">
        <div class="session-head">
          <div class="session-left">
            <div class="session-avatar ${rec ? rec.condition : ''}">
              ${rec ? (rec.condition === 'normal' ? '✓' : '!') : s.icon}
            </div>
            <div>
              <div class="session-name">
                <span>${s.label}</span>
                <span class="session-range">${s.range}</span>
                ${isActiveNow ? '<span class="badge badge-active">Aktif</span>' : ''}
              </div>
              <div class="session-meta">
                ${
                  rec
                    ? `Dicatat jam ${formatTime(new Date(rec.recordedAt))}${
                        rec.affectedEye ? ` • ${eyeLabel(rec.affectedEye)}` : ''
                      }${rec.isLateEntry ? ' (Susulan)' : ''}`
                    : 'Belum dicek — pilih cepat di bawah'
                }
              </div>
            </div>
          </div>
          ${
            rec
              ? `<span class="badge ${
                  rec.condition === 'normal' ? 'badge-normal' : 'badge-strabismus'
                }">${rec.condition === 'normal' ? 'Tidak Juling' : 'Ada Juling'}</span>`
              : ''
          }
        </div>
        ${
          rec
            ? `
              <div class="session-footer">
                <strong>Foto 9 Dimensi: ${photoCount}/9</strong>
                <span style="color:var(--primary);font-weight:600">Tap untuk ubah / tambah foto</span>
              </div>
              ${rec.notes ? `<div class="notes-preview">${escapeHtml(rec.notes)}</div>` : ''}
            `
            : `
              <div class="quick-actions">
                <button class="btn-quick normal" data-quick-session="${s.key}" data-quick-cond="normal">✓ Tidak Juling</button>
                <button class="btn-quick strabismus" data-quick-session="${s.key}" data-quick-cond="strabismus">! Ada Juling</button>
              </div>
            `
        }
      </div>
    `;
  }

  container.innerHTML = html;

  document.getElementById('prev-day-btn').onclick = () => {
    state.selectedDate = addDays(state.selectedDate, -1);
    renderToday();
  };
  document.getElementById('next-day-btn').onclick = () => {
    const next = addDays(state.selectedDate, 1);
    if (formatDateKey(next) <= detected.dateKey) {
      state.selectedDate = next;
      renderToday();
    }
  };

  container.querySelectorAll('[data-quick-session]').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      openSessionSheet(selectedKey, btn.dataset.quickSession, records[btn.dataset.quickSession], btn.dataset.quickCond);
    };
  });

  container.querySelectorAll('[data-open-session]').forEach((card) => {
    card.onclick = () => {
      const sKey = card.dataset.openSession;
      openSessionSheet(selectedKey, sKey, records[sKey], null);
    };
  });
}

// ---- MODAL INPUT SESI & FOTO 9 DIMENSI ----

function openSessionSheet(dateKey, sessionKey, existing, initialCondition) {
  const now = new Date();
  const detected = detectSessionAndDate(now);

  state.sheet = {
    dateKey,
    sessionKey,
    existsInDb: Boolean(existing),
    condition: initialCondition || (existing ? existing.condition : 'normal'),
    affectedEye: existing ? existing.affectedEye || null : null,
    notes: existing ? existing.notes || '' : '',
    recordedAt: existing ? existing.recordedAt : now.toISOString(),
    isLateEntry: existing
      ? Boolean(existing.isLateEntry)
      : detected.dateKey !== dateKey || detected.session !== sessionKey,
    photos: existing ? { ...(existing.photos || {}) } : {}
  };

  document.getElementById('sheet-backdrop').classList.remove('hidden');
  renderSheet();
}

function closeSessionSheet() {
  document.getElementById('sheet-backdrop').classList.add('hidden');
  state.sheet = null;
  renderActiveTab();
}

async function persistSheetRecord() {
  const sh = state.sheet;
  const saved = await EyeDB.upsertRecord({
    monitoringDate: sh.dateKey,
    session: sh.sessionKey,
    condition: sh.condition,
    affectedEye: sh.condition === 'strabismus' ? sh.affectedEye : null,
    notes: sh.notes.trim(),
    recordedAt: sh.recordedAt,
    isLateEntry: sh.isLateEntry
  });
  sh.existsInDb = true;
  return saved;
}

function renderSheet() {
  const sh = state.sheet;
  if (!sh) return;
  const s = sessionMeta(sh.sessionKey);
  const photoCount = Object.keys(sh.photos).length;
  const body = document.getElementById('sheet-body');

  body.innerHTML = `
    <div class="session-head" style="margin-bottom:12px">
      <div>
        <div class="card-title">Sesi ${s.label} (${s.range})</div>
        <div class="session-meta">${formatDisplayDate(parseDateKey(sh.dateKey))} • Jam catat: ${formatTime(new Date(sh.recordedAt))}</div>
      </div>
      ${sh.existsInDb ? '<button id="sheet-delete-btn" class="btn-danger-sm">Hapus</button>' : ''}
    </div>

    ${
      sh.isLateEntry
        ? `<div style="background:#FFF8E1;color:#7A5600;padding:8px 10px;border-radius:10px;font-size:12px;margin-bottom:12px">
            Diisi di luar jam sesi (tercatat sebagai pengisian susulan).
           </div>`
        : ''
    }

    <div class="card-title" style="font-size:13px">Kondisi Mata Saat Ini</div>
    <div class="cond-grid">
      <button class="cond-opt ${sh.condition === 'normal' ? 'selected-normal' : ''}" data-cond="normal">
        ✓ Tidak Juling
      </button>
      <button class="cond-opt ${sh.condition === 'strabismus' ? 'selected-strabismus' : ''}" data-cond="strabismus">
        ! Ada Juling
      </button>
    </div>

    ${
      sh.condition === 'strabismus'
        ? `
          <div class="card-title" style="font-size:13px;margin-bottom:6px">Mata yang Terlihat Juling (Opsional)</div>
          <div class="chip-row">
            ${AFFECTED_EYES.map(
              (e) =>
                `<button class="chip ${sh.affectedEye === e.key ? 'selected' : ''}" data-eye="${e.key}">${e.label}</button>`
            ).join('')}
          </div>
        `
        : ''
    }

    <div class="card-title" style="font-size:13px;margin-bottom:6px">Catatan (Opsional)</div>
    <div class="chip-row">
      ${QUICK_TAGS.map((tag) => `<button class="chip" data-tag="${escapeHtml(tag)}">+ ${escapeHtml(tag)}</button>`).join('')}
    </div>
    <textarea id="sheet-notes" rows="2" placeholder="Contoh: terlihat juling sebentar saat mengantuk...">${escapeHtml(sh.notes)}</textarea>

    <div class="session-head" style="margin-top:16px">
      <div class="card-title" style="font-size:13px;margin:0">Foto 9 Dimensi (9 Arah Pandang)</div>
      <span class="badge badge-active">${photoCount} / 9 Foto</span>
    </div>
    <p class="card-sub" style="margin:3px 0 8px">Tap kotak arah untuk ambil foto dari kamera iPhone atau pilih galeri (opsional).</p>
    <div class="gaze-grid">
      ${GAZE_DIRECTIONS.map((g) => {
        const src = sh.photos[g.key];
        return `
          <button class="gaze-cell ${g.key === 'center' ? 'center' : ''} ${src ? 'has-photo' : ''}" data-gaze="${g.key}">
            ${
              src
                ? `<img src="${src}" alt="${g.label}" /><span class="gaze-caption">${g.label}</span>`
                : `<span class="gaze-arrow">${g.arrow}</span><span class="gaze-label">${g.label}</span>`
            }
          </button>
        `;
      }).join('')}
    </div>

    <button id="sheet-save-btn" class="btn-primary">Simpan Monitoring</button>
  `;

  body.querySelectorAll('[data-cond]').forEach((btn) => {
    btn.onclick = () => {
      sh.condition = btn.dataset.cond;
      if (!sh.existsInDb) sh.recordedAt = new Date().toISOString();
      renderSheet();
    };
  });

  body.querySelectorAll('[data-eye]').forEach((btn) => {
    btn.onclick = () => {
      sh.affectedEye = sh.affectedEye === btn.dataset.eye ? null : btn.dataset.eye;
      renderSheet();
    };
  });

  const notesEl = document.getElementById('sheet-notes');
  notesEl.oninput = () => {
    sh.notes = notesEl.value;
  };

  body.querySelectorAll('[data-tag]').forEach((btn) => {
    btn.onclick = () => {
      const tag = btn.dataset.tag;
      const cur = sh.notes.trim();
      if (!cur) sh.notes = tag;
      else if (!cur.toLowerCase().includes(tag.toLowerCase())) sh.notes = `${cur}, ${tag}`;
      notesEl.value = sh.notes;
    };
  });

  body.querySelectorAll('[data-gaze]').forEach((btn) => {
    btn.onclick = () => {
      const dir = btn.dataset.gaze;
      if (sh.photos[dir]) {
        openPhotoPreview(dir);
      } else {
        triggerPhotoPicker(dir);
      }
    };
  });

  const delBtn = document.getElementById('sheet-delete-btn');
  if (delBtn) {
    delBtn.onclick = async () => {
      if (!confirm(`Hapus catatan sesi ${s.label} beserta fotonya?`)) return;
      await EyeDB.deleteRecord(`${sh.dateKey}_${sh.sessionKey}`);
      showToast('Catatan sesi dihapus');
      closeSessionSheet();
    };
  }

  document.getElementById('sheet-save-btn').onclick = async () => {
    await persistSheetRecord();
    showToast('Monitoring tersimpan lokal');
    closeSessionSheet();
  };
}

function triggerPhotoPicker(direction) {
  state.pendingPhotoDirection = direction;
  const input = document.getElementById('photo-file-input');
  input.value = '';
  input.click();
}

function openPhotoPreview(direction) {
  const g = GAZE_DIRECTIONS.find((x) => x.key === direction);
  state.previewDirection = direction;
  document.getElementById('photo-modal-title').textContent = `${g.arrow} ${g.label}`;
  document.getElementById('photo-modal-img').src = state.sheet.photos[direction];
  document.getElementById('photo-modal').classList.remove('hidden');
}

// ---- TAB 2: GRAFIK & TABEL AKTIVITAS ----

async function renderAnalytics() {
  const container = document.getElementById('tab-analytics');
  const records = await EyeDB.getRecordsInRange(state.analyticsStart, state.analyticsEnd);

  const dates = [];
  let cur = parseDateKey(state.analyticsStart);
  const end = parseDateKey(state.analyticsEnd);
  while (cur <= end) {
    dates.push(new Date(cur));
    cur = addDays(cur, 1);
  }

  const target = dates.length * 4;
  const total = records.length;
  const normal = records.filter((r) => r.condition === 'normal').length;
  const juling = records.filter((r) => r.condition === 'strabismus').length;
  const compliancePct = target ? Math.round((total / target) * 100) : 0;
  const julingPct = total ? Math.round((juling / total) * 100) : 0;
  const normalPct = total ? Math.round((normal / total) * 100) : 0;

  const byDate = {};
  for (const r of records) {
    if (!byDate[r.monitoringDate]) byDate[r.monitoringDate] = {};
    byDate[r.monitoringDate][r.session] = r;
  }

  const tableDates = [...dates].reverse().filter((d) => {
    const map = byDate[formatDateKey(d)];
    if (state.tableFilter === 'all') return true;
    if (!map) return false;
    const vals = Object.values(map);
    if (state.tableFilter === 'strabismus') return vals.some((r) => r.condition === 'strabismus');
    return vals.some((r) => r.condition === 'normal');
  });

  container.innerHTML = `
    <div class="chip-row">
      <button class="chip ${state.analyticsDays === 7 ? 'selected' : ''}" data-days="7">7 Hari</button>
      <button class="chip ${state.analyticsDays === 14 ? 'selected' : ''}" data-days="14">14 Hari</button>
      <button class="chip ${state.analyticsDays === 30 ? 'selected' : ''}" data-days="30">30 Hari</button>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Terpantau</div>
        <div class="kpi-val" style="color:var(--primary)">${total}/${target}</div>
        <div class="kpi-sub" style="color:var(--primary)">${compliancePct}% sesi</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Tidak Juling</div>
        <div class="kpi-val" style="color:var(--normal)">${normal}</div>
        <div class="kpi-sub" style="color:var(--normal)">${normalPct}%</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Ada Juling</div>
        <div class="kpi-val" style="color:var(--juling)">${juling}</div>
        <div class="kpi-sub" style="color:var(--juling)">${julingPct}%</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Grafik Pola per Waktu</div>
      <p class="card-sub">Perbandingan Tidak Juling vs Ada Juling di tiap sesi harian</p>
      ${SESSIONS.map((s) => {
        const sRecs = records.filter((r) => r.session === s.key);
        const n = sRecs.filter((r) => r.condition === 'normal').length;
        const j = sRecs.filter((r) => r.condition === 'strabismus').length;
        const nW = dates.length ? (n / dates.length) * 100 : 0;
        const jW = dates.length ? (j / dates.length) * 100 : 0;
        return `
          <div class="bar-row">
            <div class="bar-row-head">
              <strong>${s.icon} ${s.label} (${s.range})</strong>
              <span style="color:var(--muted)">${sRecs.length ? `${n} Normal • ${j} Juling` : 'Belum ada data'}</span>
            </div>
            <div class="bar-track">
              <div class="bar-seg-normal" style="width:${nW}%"></div>
              <div class="bar-seg-juling" style="width:${jW}%"></div>
            </div>
          </div>
        `;
      }).join('')}
      <div class="legend">
        <span><i style="background:var(--normal)"></i>Tidak Juling</span>
        <span><i style="background:var(--juling)"></i>Ada Juling</span>
        <span><i style="background:#E8EFEE"></i>Belum Diisi</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Grafik Tren Harian (4 Sesi/Hari)</div>
      <p class="card-sub">Urutan kotak bawah ke atas: Pagi, Siang, Sore, Malam</p>
      <div class="daily-chart-scroll">
        <div class="daily-chart">
          ${dates
            .map((d) => {
              const dk = formatDateKey(d);
              const dayMap = byDate[dk] || {};
              const lbl = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
              return `
                <div class="day-col">
                  ${[...SESSIONS]
                    .reverse()
                    .map((s) => `<div class="day-block ${dayMap[s.key] ? dayMap[s.key].condition : ''}"></div>`)
                    .join('')}
                  <span class="day-lbl">${lbl}</span>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="session-head" style="margin-bottom:6px">
        <div class="card-title" style="margin:0">Tabel Aktivitas</div>
        <select id="table-filter-select" style="width:auto;padding:5px 8px;font-size:12px">
          <option value="all" ${state.tableFilter === 'all' ? 'selected' : ''}>Semua</option>
          <option value="strabismus" ${state.tableFilter === 'strabismus' ? 'selected' : ''}>Ada Juling</option>
          <option value="normal" ${state.tableFilter === 'normal' ? 'selected' : ''}>Tidak Juling</option>
        </select>
      </div>
      <p class="card-sub">Tap status pada tabel untuk melihat detail atau melengkapi sesi.</p>
      <div class="table-wrap">
        <table class="activity-table">
          <thead>
            <tr>
              <th>Tgl</th><th>Pagi</th><th>Siang</th><th>Sore</th><th>Malam</th>
            </tr>
          </thead>
          <tbody>
            ${
              tableDates.length === 0
                ? '<tr><td colspan="5" style="padding:18px;color:var(--muted)">Belum ada data pada filter ini.</td></tr>'
                : tableDates
                    .map((d) => {
                      const dk = formatDateKey(d);
                      const dayMap = byDate[dk] || {};
                      const lbl = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
                      return `
                        <tr>
                          <td>${lbl}</td>
                          ${SESSIONS.map((s) => {
                            const r = dayMap[s.key];
                            const pCount = r ? Object.keys(r.photos || {}).length : 0;
                            if (!r) {
                              return `<td><button class="cell-btn empty" data-cell-date="${dk}" data-cell-session="${s.key}">—</button></td>`;
                            }
                            return `<td><button class="cell-btn ${r.condition}" data-cell-date="${dk}" data-cell-session="${s.key}">
                              ${r.condition === 'normal' ? 'Normal' : 'Juling'}${pCount ? ' 📷' : ''}
                            </button></td>`;
                          }).join('')}
                        </tr>
                      `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-days]').forEach((btn) => {
    btn.onclick = () => {
      const days = Number(btn.dataset.days);
      const today = detectSessionAndDate().date;
      state.analyticsDays = days;
      state.analyticsEnd = formatDateKey(today);
      state.analyticsStart = formatDateKey(addDays(today, -(days - 1)));
      renderAnalytics();
    };
  });

  document.getElementById('table-filter-select').onchange = (e) => {
    state.tableFilter = e.target.value;
    renderAnalytics();
  };

  container.querySelectorAll('[data-cell-date]').forEach((btn) => {
    btn.onclick = () => {
      const dk = btn.dataset.cellDate;
      const sk = btn.dataset.cellSession;
      const existing = byDate[dk] ? byDate[dk][sk] : null;
      openSessionSheet(dk, sk, existing, null);
    };
  });
}

// ---- TAB 3: RIWAYAT & LAPORAN PDF ----

async function renderReport() {
  const container = document.getElementById('tab-report');
  const records = await EyeDB.getRecordsInRange(state.reportStart, state.reportEnd);

  const grouped = {};
  for (const r of records) {
    if (!grouped[r.monitoringDate]) grouped[r.monitoringDate] = [];
    grouped[r.monitoringDate].push(r);
  }
  const dateKeys = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  container.innerHTML = `
    <div class="card">
      <div class="card-title">Laporan PDF Dokter Mata</div>
      <p class="card-sub">Di Safari iPhone: klik tombol di bawah → pilih <strong>Share / Simpan ke File (PDF)</strong> atau langsung kirim ke WhatsApp.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px">
        <div>
          <label style="font-size:11px;color:var(--muted);font-weight:600">Dari Tanggal</label>
          <input id="rep-start" type="date" class="input" value="${state.reportStart}" />
        </div>
        <div>
          <label style="font-size:11px;color:var(--muted);font-weight:600">Sampai Tanggal</label>
          <input id="rep-end" type="date" class="input" value="${state.reportEnd}" />
        </div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;cursor:pointer">
        <input id="rep-photos-chk" type="checkbox" ${state.includePhotosInPdf ? 'checked' : ''} />
        Sertakan lampiran kolase Foto 9 Dimensi (Grid 3x3)
      </label>
      <button id="generate-pdf-btn" class="btn-primary">Cetak / Simpan Laporan PDF</button>
    </div>

    <div class="card-title" style="margin:14px 0 8px">Riwayat Catatan (${records.length} Sesi)</div>
    ${
      dateKeys.length === 0
        ? `<div class="card" style="text-align:center;color:var(--muted)">Belum ada riwayat pada rentang tanggal ini.</div>`
        : dateKeys
            .map((dk) => {
              const list = grouped[dk].sort(
                (a, b) => SESSIONS.findIndex((s) => s.key === a.session) - SESSIONS.findIndex((s) => s.key === b.session)
              );
              return `
                <div style="font-size:12px;font-weight:700;color:var(--primary);margin:10px 0 6px">
                  ${formatDisplayDate(parseDateKey(dk))}
                </div>
                ${list
                  .map((r) => {
                    const sm = sessionMeta(r.session);
                    const pCount = Object.keys(r.photos || {}).length;
                    return `
                      <div class="card" style="cursor:pointer" data-hist-key="${r.key}">
                        <div class="session-head">
                          <div>
                            <strong>Sesi ${sm.label}</strong>
                            <div class="session-meta">
                              Jam ${formatTime(new Date(r.recordedAt))}${
                                r.affectedEye ? ` • ${eyeLabel(r.affectedEye)}` : ''
                              } • Foto ${pCount}/9
                            </div>
                          </div>
                          <span class="badge ${r.condition === 'normal' ? 'badge-normal' : 'badge-strabismus'}">
                            ${r.condition === 'normal' ? 'Tidak Juling' : 'Ada Juling'}
                          </span>
                        </div>
                        ${r.notes ? `<div class="notes-preview">${escapeHtml(r.notes)}</div>` : ''}
                      </div>
                    `;
                  })
                  .join('')}
              `;
            })
            .join('')
    }
  `;

  document.getElementById('rep-start').onchange = (e) => {
    state.reportStart = e.target.value;
    renderReport();
  };
  document.getElementById('rep-end').onchange = (e) => {
    state.reportEnd = e.target.value;
    renderReport();
  };
  document.getElementById('rep-photos-chk').onchange = (e) => {
    state.includePhotosInPdf = e.target.checked;
  };
  document.getElementById('generate-pdf-btn').onclick = () => {
    buildPrintReport(records);
    window.print();
  };

  container.querySelectorAll('[data-hist-key]').forEach((card) => {
    card.onclick = () => {
      const rec = records.find((r) => r.key === card.dataset.histKey);
      if (rec) openSessionSheet(rec.monitoringDate, rec.session, rec, null);
    };
  });
}

function buildPrintReport(records) {
  const start = parseDateKey(state.reportStart);
  const end = parseDateKey(state.reportEnd);
  const totalDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
  const target = totalDays * 4;
  const total = records.length;
  const normal = records.filter((r) => r.condition === 'normal').length;
  const juling = records.filter((r) => r.condition === 'strabismus').length;
  const compliancePct = Math.round((total / target) * 100);
  const julingPct = total ? Math.round((juling / total) * 100) : 0;

  const sorted = [...records].sort((a, b) => {
    const c = a.monitoringDate.localeCompare(b.monitoringDate);
    if (c !== 0) return c;
    return SESSIONS.findIndex((s) => s.key === a.session) - SESSIONS.findIndex((s) => s.key === b.session);
  });

  const photoPages = state.includePhotosInPdf
    ? sorted
        .filter((r) => Object.keys(r.photos || {}).length > 0)
        .map((r) => {
          const sm = sessionMeta(r.session);
          return `
            <div class="pr-photo-page">
              <h2 style="margin:0 0 4px;color:#0F766E;font-size:13pt">Lampiran Foto 9 Dimensi (9 Arah Pandang)</h2>
              <p style="margin:0 0 8px;font-size:10pt">
                ${formatDisplayDate(parseDateKey(r.monitoringDate))} • Sesi ${sm.label} (${formatTime(new Date(r.recordedAt))}) •
                <strong>${r.condition === 'normal' ? 'Tidak Juling' : 'Ada Juling'}</strong>
                ${r.affectedEye ? ` (${eyeLabel(r.affectedEye)})` : ''}
                ${r.notes ? `<br/>Catatan: ${escapeHtml(r.notes)}` : ''}
              </p>
              <div class="pr-gaze-grid">
                ${GAZE_DIRECTIONS.map((g) => {
                  const img = r.photos[g.key];
                  return `
                    <div class="pr-gaze-box">
                      <div class="pr-gaze-title">${g.label}</div>
                      ${img ? `<img src="${img}" alt="${g.label}" />` : `<div class="pr-gaze-empty">Tidak ada foto</div>`}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `;
        })
        .join('')
    : '';

  document.getElementById('print-report').innerHTML = `
    <div class="pr-header">
      <div>
        <h1>LAPORAN MONITORING MATA</h1>
        <div><strong>Nama Anak:</strong> ${escapeHtml(state.childName)}</div>
      </div>
      <div style="text-align:right;font-size:9.5pt">
        <div><strong>Periode:</strong> ${formatShortDate(start)} - ${formatShortDate(end)}</div>
        <div>Dicetak: ${formatShortDate(new Date())} ${formatTime(new Date())}</div>
      </div>
    </div>

    <div class="pr-kpis">
      <div class="pr-kpi">
        <div style="font-size:8.5pt;color:#555">Sesi Terpantau</div>
        <div style="font-size:14pt;font-weight:700">${total} / ${target}</div>
        <div style="font-size:8.5pt">Kepatuhan ${compliancePct}%</div>
      </div>
      <div class="pr-kpi">
        <div style="font-size:8.5pt;color:#555">Tidak Juling</div>
        <div style="font-size:14pt;font-weight:700;color:#1B8A5A">${normal} sesi</div>
        <div style="font-size:8.5pt">${total ? Math.round((normal / total) * 100) : 0}% dari total</div>
      </div>
      <div class="pr-kpi">
        <div style="font-size:8.5pt;color:#555">Ada Juling</div>
        <div style="font-size:14pt;font-weight:700;color:#D9534F">${juling} sesi</div>
        <div style="font-size:8.5pt">${julingPct}% dari total</div>
      </div>
    </div>

    <h3 style="margin:8px 0 6px;font-size:11pt">Rekap Pola per Waktu (Pagi / Siang / Sore / Malam)</h3>
    <table class="pr-table">
      <thead>
        <tr><th>Sesi</th><th>Rentang Jam</th><th>Total Cek</th><th>Tidak Juling</th><th>Ada Juling</th><th>% Juling</th></tr>
      </thead>
      <tbody>
        ${SESSIONS.map((s) => {
          const sr = sorted.filter((r) => r.session === s.key);
          const n = sr.filter((r) => r.condition === 'normal').length;
          const j = sr.filter((r) => r.condition === 'strabismus').length;
          const pct = sr.length ? Math.round((j / sr.length) * 100) : 0;
          return `<tr><td>${s.label}</td><td>${s.range}</td><td>${sr.length}</td><td>${n}</td><td>${j}</td><td>${pct}%</td></tr>`;
        }).join('')}
      </tbody>
    </table>

    <h3 style="margin:12px 0 6px;font-size:11pt">Tabel Log Aktivitas Harian</h3>
    <table class="pr-table">
      <thead>
        <tr><th>Tanggal</th><th>Sesi</th><th>Jam</th><th>Status</th><th>Mata</th><th>Catatan</th><th>Foto</th></tr>
      </thead>
      <tbody>
        ${
          sorted.length === 0
            ? '<tr><td colspan="7">Belum ada catatan pada rentang tanggal ini.</td></tr>'
            : sorted
                .map(
                  (r) => `
                  <tr>
                    <td>${formatShortDate(parseDateKey(r.monitoringDate))}</td>
                    <td>${sessionMeta(r.session).label}</td>
                    <td>${formatTime(new Date(r.recordedAt))}${r.isLateEntry ? '*' : ''}</td>
                    <td>${r.condition === 'normal' ? 'Tidak Juling' : 'Ada Juling'}</td>
                    <td>${r.affectedEye ? eyeLabel(r.affectedEye) : '-'}</td>
                    <td>${escapeHtml(r.notes || '-')}</td>
                    <td>${Object.keys(r.photos || {}).length}/9</td>
                  </tr>
                `
                )
                .join('')
        }
      </tbody>
    </table>
    ${photoPages}
  `;
}

// ---- TAB 4: PENGATURAN & PENGINGAT KALENDER IPHONE (.ICS) ----

async function renderSettings() {
  const container = document.getElementById('tab-settings');
  container.innerHTML = `
    <div class="card">
      <div class="card-title">Profil Anak</div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <input id="set-child-name" class="input" value="${escapeHtml(state.childName)}" placeholder="Nama anak" />
        <button id="save-name-btn" class="btn-primary" style="width:auto;padding:0 18px">Simpan</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Pengingat Harian iPhone (4 Sesi)</div>
      <p class="card-sub">Atur jam pengingat di bawah, lalu klik tombol untuk memasukkan 4 jadwal berulang harian + notifikasi ke Kalender iPhone kamu.</p>
      ${SESSIONS.map(
        (s) => `
        <div class="setting-row">
          <div>
            <strong>${s.icon} ${s.label}</strong>
            <div class="session-meta">${s.range}</div>
          </div>
          <input type="time" class="input time-input" data-rem-session="${s.key}" value="${state.reminderTimes[s.key]}" />
        </div>
      `
      ).join('')}
      <div style="margin-top:14px">
        <button id="download-ics-btn" class="btn-outline">Pasang 4 Pengingat ke Kalender iPhone (.ics)</button>
      </div>
    </div>

    <div class="card" style="background:var(--primary-soft);border-color:rgba(15,118,110,0.25)">
      <div class="card-title" style="color:var(--primary)">100% Offline, Privat & Tanpa Library Luar</div>
      <p style="margin:4px 0 0;font-size:12px">
        Semua catatan dan foto 9 dimensi tersimpan lokal di IndexedDB HP kamu. Tidak ada login, tidak ada server database luar, dan 0 library pihak ketiga.
      </p>
    </div>
  `;

  document.getElementById('save-name-btn').onclick = async () => {
    const val = document.getElementById('set-child-name').value.trim() || 'Hana';
    state.childName = val;
    await EyeDB.setSetting('childName', val);
    showToast('Nama anak disimpan');
  };

  container.querySelectorAll('[data-rem-session]').forEach((inp) => {
    inp.onchange = async () => {
      state.reminderTimes[inp.dataset.remSession] = inp.value;
      await EyeDB.setSetting('reminderTimes', state.reminderTimes);
      showToast('Jam pengingat diperbarui');
    };
  });

  document.getElementById('download-ics-btn').onclick = downloadIphoneCalendarReminders;
}

function downloadIphoneCalendarReminders() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  const datePart = `${y}${m}${d}`;

  const events = SESSIONS.map((s) => {
    const [hh, mm] = (state.reminderTimes[s.key] || s.defaultTime).split(':');
    const start = `${datePart}T${hh}${mm}00`;
    const endDate = new Date(y, today.getMonth(), today.getDate(), Number(hh), Number(mm) + 15);
    const end = `${datePart}T${String(endDate.getHours()).padStart(2, '0')}${String(endDate.getMinutes()).padStart(2, '0')}00`;
    return [
      'BEGIN:VEVENT',
      `UID:monitoring-mata-${s.key}@lokal`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:Monitoring Mata ${state.childName} (${s.label})`,
      `DESCRIPTION:Cek kondisi mata sesi ${s.label} (${s.range}) dan catat di aplikasi Monitoring Mata.`,
      'BEGIN:VALARM',
      'TRIGGER:PT0M',
      'ACTION:DISPLAY',
      `DESCRIPTION:Waktunya Monitoring Mata ${state.childName} (${s.label})`,
      'END:VALARM',
      'END:VEVENT'
    ].join('\r\n');
  }).join('\r\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Monitoring Mata Hana//ID',
    'CALSCALE:GREGORIAN',
    events,
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Pengingat_Monitoring_Mata_${state.childName.replace(/\s+/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('File pengingat .ics siap ditambahkan ke Kalender iPhone');
}

// ---- Bootstrap ----

async function init() {
  state.childName = await EyeDB.getSetting('childName', 'Hana');
  state.reminderTimes = await EyeDB.getSetting('reminderTimes', state.reminderTimes);

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.onclick = () => switchTab(btn.dataset.tab);
  });

  document.getElementById('sheet-backdrop').onclick = (e) => {
    if (e.target.id === 'sheet-backdrop') closeSessionSheet();
  };

  document.getElementById('photo-close-btn').onclick = () => {
    document.getElementById('photo-modal').classList.add('hidden');
  };

  document.getElementById('photo-replace-btn').onclick = () => {
    document.getElementById('photo-modal').classList.add('hidden');
    triggerPhotoPicker(state.previewDirection);
  };

  document.getElementById('photo-delete-btn').onclick = async () => {
    const dir = state.previewDirection;
    document.getElementById('photo-modal').classList.add('hidden');
    if (state.sheet.existsInDb) {
      await EyeDB.deletePhoto(`${state.sheet.dateKey}_${state.sheet.sessionKey}`, dir);
    }
    delete state.sheet.photos[dir];
    renderSheet();
    showToast('Foto dihapus');
  };

  document.getElementById('photo-file-input').onchange = async (e) => {
    const file = e.target.files[0];
    const dir = state.pendingPhotoDirection;
    if (!file || !dir || !state.sheet) return;
    try {
      const compressed = await EyeDB.compressImageFile(file);
      const saved = await persistSheetRecord();
      await EyeDB.savePhoto(saved.key, dir, compressed);
      state.sheet.photos[dir] = compressed;
      renderSheet();
      showToast('Foto 9 dimensi tersimpan');
    } catch (err) {
      showToast('Gagal memproses foto');
    }
  };

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  await renderToday();
  setInterval(() => {
    if (state.activeTab === 'today') renderToday();
  }, 30000);
}

init();

