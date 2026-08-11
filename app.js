/* =====================================================
   AUTO ÉCOLE — APP LOGIC
   ===================================================== */

// ── DATA ──────────────────────────────────────────────
let students = JSON.parse(localStorage.getItem('ae_students') || '[]');
let deleteTargetId = null;
let editingId = null;
let currentPaymentStudentId = null;
let appPassword     = localStorage.getItem('ae_app_password') || 'drif';
let isAuthenticated = sessionStorage.getItem('ae_authenticated') === 'true';

// ── FIREBASE CLOUD CONFIG (For multi-device sync) ──
// Replace values below with your Firebase Project credentials to sync across all phones & PCs!
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "auto-ecole-drif.firebaseapp.com",
  projectId: "auto-ecole-drif",
  storageBucket: "auto-ecole-drif.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123def456"
};

let db = null;
let isCloudActive = false;

// ── INIT ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initCloudDatabase();
  checkAuthentication();
  setDate();
  setDefaultRegDate();
  updateDashboard();
  renderTable();
});

function initCloudDatabase() {
  if (typeof firebase !== 'undefined' && firebaseConfig.projectId && !firebaseConfig.projectId.includes('YOUR_PROJECT')) {
    try {
      if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
      db = firebase.firestore();
      isCloudActive = true;
      console.log('⚡ Firebase Cloud DB Connected!');

      // Listen for real-time changes from all devices (phones, tablets, PCs)
      db.collection('students').onSnapshot(snapshot => {
        const cloudData = [];
        snapshot.forEach(doc => {
          cloudData.push(doc.data());
        });
        if (cloudData.length > 0) {
          students = cloudData;
          localStorage.setItem('ae_students', JSON.stringify(students));
          updateDashboard();
          renderTable();
          if (document.getElementById('section-finance')?.classList.contains('active')) renderFinancePage();
        }
      }, err => {
        console.warn('Firebase sync warning:', err);
      });
    } catch (e) {
      console.error('Firebase init failed:', e);
    }
  }
}

function checkAuthentication() {
  const loginScreen = document.getElementById('login-screen');
  if (!loginScreen) return;

  if (isAuthenticated) {
    loginScreen.classList.add('hidden');
  } else {
    loginScreen.classList.remove('hidden');
    setTimeout(() => document.getElementById('login-pass')?.focus(), 150);
  }
}

function handleLogin(e) {
  e.preventDefault();
  const entered = document.getElementById('login-pass')?.value || '';
  if (entered === appPassword) {
    isAuthenticated = true;
    sessionStorage.setItem('ae_authenticated', 'true');
    checkAuthentication();
    showToast('🔓 Bienvenue dans Auto École', 'success');
  } else {
    showToast('❌ Mot de passe incorrect', 'error');
    const input = document.getElementById('login-pass');
    if (input) {
      input.value = '';
      input.focus();
    }
  }
}

function handleLogout() {
  isAuthenticated = false;
  sessionStorage.removeItem('ae_authenticated');
  checkAuthentication();
  showToast('🔒 Déconnecté avec succès', 'success');
}

function changeAppPassword() {
  const current = prompt('Entrez le mot de passe actuel :');
  if (current === null) return;
  if (current !== appPassword) {
    showToast('❌ Mot de passe actuel incorrect', 'error');
    return;
  }

  const newPass = prompt('Entrez le nouveau mot de passe d\'accès :');
  if (!newPass || !newPass.trim()) {
    showToast('⚠️ Mot de passe non modifié', 'error');
    return;
  }

  appPassword = newPass.trim();
  localStorage.setItem('ae_app_password', appPassword);
  showToast('🔑 Mot de passe mis à jour avec succès', 'success');
}

function togglePassVisibility() {
  const input = document.getElementById('login-pass');
  if (input) {
    input.type = input.type === 'password' ? 'text' : 'password';
  }
}

function setDate() {
  const el = document.getElementById('current-date');
  const now = new Date();
  el.textContent = now.toLocaleDateString('fr-FR', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

function setDefaultRegDate() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('reg-date').value = today;
}

// ── NAVIGATION ────────────────────────────────────────
const SECTION_TITLES = {
  dashboard: 'Tableau de bord',
  students:  'Liste des élèves',
  finance:   'Recettes & Caisse',
  add:       'Inscrire un nouvel élève'
};

function showSection(name) {

  // Hide all
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  // Show target
  document.getElementById('section-' + name).classList.add('active');
  document.getElementById('nav-' + name).classList.add('active');
  document.getElementById('page-title').textContent = SECTION_TITLES[name];

  if (name === 'dashboard') updateDashboard();
  if (name === 'students')  renderTable();
  if (name === 'finance')   renderFinancePage();

  // Reset form if navigating to add and not editing
  if (name === 'add' && !editingId) resetForm();
}

// ── SECURITY & PIN MODAL ──────────────────────────────
function openPinModal() {
  const overlay = document.getElementById('pin-modal-overlay');
  const input   = document.getElementById('pin-input');
  if (input) input.value = '';
  if (overlay) overlay.classList.add('open');
  setTimeout(() => input?.focus(), 150);
}

function closePinModal() {
  document.getElementById('pin-modal-overlay')?.classList.remove('open');
}

function verifyPin(e) {
  e.preventDefault();
  const entered = document.getElementById('pin-input')?.value || '';
  if (entered === financePassword) {
    isFinanceUnlocked = true;
    closePinModal();
    showToast('🔓 Accès déverrouillé', 'success');
    showSection('finance');
  } else {
    showToast('❌ Mot de passe incorrect', 'error');
    const input = document.getElementById('pin-input');
    if (input) {
      input.value = '';
      input.focus();
    }
  }
}

function lockFinanceSection() {
  isFinanceUnlocked = false;
  showToast('🔒 Section Recettes verrouillée', 'success');
  showSection('dashboard');
}

function changeFinancePassword() {
  const current = prompt('Entrez le mot de passe actuel :');
  if (current === null) return;
  if (current !== financePassword) {
    showToast('❌ Mot de passe actuel incorrect', 'error');
    return;
  }

  const newPass = prompt('Entrez le nouveau mot de passe :');
  if (!newPass || !newPass.trim()) {
    showToast('⚠️ Mot de passe non modifié', 'error');
    return;
  }

  financePassword = newPass.trim();
  localStorage.setItem('ae_finance_password', financePassword);
  showToast('🔑 Mot de passe mis à jour avec succès', 'success');
}

// ── ADD / EDIT STUDENT ────────────────────────────────
function addStudent(e) {
  e.preventDefault();

  const payment = document.querySelector('input[name="payment"]:checked');
  if (!payment) { showToast('Veuillez choisir un statut de paiement', 'error'); return; }

  const student = {
    id:           editingId || Date.now().toString(),
    firstName:    document.getElementById('first-name').value.trim(),
    lastName:     document.getElementById('last-name').value.trim(),
    phone:        document.getElementById('phone').value.trim(),
    birthDate:    document.getElementById('birth-date').value,
    license:      document.getElementById('license-type').value,
    regDate:      document.getElementById('reg-date').value,
    payment:      payment.value,
    montantTotal: parseFloat(document.getElementById('montant-total').value) || 0,
    paiements:    editingId ? (students.find(s => s.id === editingId)?.paiements || []) : []
  };

  if (editingId) {
    const idx = students.findIndex(s => s.id === editingId);
    if (idx !== -1) students[idx] = student;
    showToast('✅ Données de l\'élève mises à jour', 'success');
  } else {
    students.unshift(student);
    showToast('✅ Élève inscrit avec succès', 'success');
  }

  saveData(student);
  editingId = null;
  resetForm();
  showSection('students');
}

// ── DELETE ────────────────────────────────────────────
function openDelete(id) {
  deleteTargetId = id;
  document.getElementById('modal-overlay').classList.add('open');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  deleteTargetId = null;
}

function confirmDelete() {
  if (!deleteTargetId) return;
  const targetId = deleteTargetId;
  students = students.filter(s => s.id !== targetId);
  saveData(null, targetId);
  closeModal();
  renderTable();
  updateDashboard();
  showToast('🗑️ Élève supprimé', 'error');
}

// ── EDIT ──────────────────────────────────────────────
function openEdit(id) {
  const student = students.find(s => s.id === id);
  if (!student) return;

  editingId = id;

  document.getElementById('first-name').value    = student.firstName;
  document.getElementById('last-name').value     = student.lastName;
  document.getElementById('phone').value         = student.phone;
  document.getElementById('birth-date').value    = student.birthDate;
  document.getElementById('license-type').value  = student.license;
  document.getElementById('reg-date').value      = student.regDate;
  document.getElementById('montant-total').value = student.montantTotal || '';

  const payRadio = document.querySelector(`input[name="payment"][value="${student.payment}"]`);
  if (payRadio) payRadio.checked = true;

  document.getElementById('page-title').textContent = 'Modifier les données de l\'élève';
  showSection('add');
}

// ── TOGGLE PAYMENT ────────────────────────────────────
function togglePayment(id) {
  const student = students.find(s => s.id === id);
  if (!student) return;
  student.payment = student.payment === 'paid' ? 'unpaid' : 'paid';
  saveData();
  renderTable();
  updateDashboard();
  showToast(student.payment === 'paid' ? '✅ Paiement confirmé' : '⏳ Marqué comme non payé', 'success');
}

// ── RENDER TABLE ──────────────────────────────────────
function renderTable(list) {
  const data = list !== undefined ? list : students;
  const tbody = document.getElementById('students-tbody');

  if (data.length === 0) {
    tbody.innerHTML = `
      <tr class="empty-row">
        <td colspan="9">
          <div class="empty-state">
            <div class="empty-icon">👤</div>
            <div>Aucun élève inscrit pour le moment</div>
            <button class="btn btn-primary" onclick="showSection('add')">Inscrire le premier élève</button>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = data.map((s, i) => {
    const total   = s.montantTotal || 0;
    // Support old montantVerse field + new paiements array
    const paiements = s.paiements || [];
    const verse   = paiements.length > 0
      ? paiements.reduce((acc, p) => acc + p.montant, 0)
      : (s.montantVerse || 0);
    const restant = total - verse;
    const pct     = total > 0 ? Math.min(Math.round((verse / total) * 100), 100) : 0;

    const montantCell = total === 0
      ? `<span class="montant-na">—</span>`
      : `<div class="montant-cell">
           <span class="montant-verse">💰 ${verse.toLocaleString('fr-FR')} MAD</span>
           <span class="montant-restant ${restant <= 0 ? 'zero' : ''}">
             ${restant <= 0 ? '✅ Soldé' : '⏳ Reste : ' + restant.toLocaleString('fr-FR') + ' MAD'}
           </span>
           <div class="mini-progress"><div class="mini-progress-fill" style="width:${pct}%"></div></div>
         </div>`;

    return `
    <tr>
      <td>${i + 1}</td>
      <td>
        <div class="student-name-cell">
          <div class="student-avatar">${s.firstName.charAt(0)}${s.lastName.charAt(0)}</div>
          <span>${s.firstName} ${s.lastName}</span>
        </div>
      </td>
      <td dir="ltr">${s.phone}</td>
      <td>${formatDate(s.birthDate)}</td>
      <td><span class="license-badge ${s.license}">${s.license}</span></td>
      <td>${formatDate(s.regDate)}</td>
      <td>
        <button class="badge ${s.payment === 'paid' ? 'badge-paid' : 'badge-unpaid'}"
                onclick="togglePayment('${s.id}')"
                title="Cliquer pour changer le statut">
          ${s.payment === 'paid' ? '✅ Payé' : '⏳ Non payé'}
        </button>
      </td>
      <td>${montantCell}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon pay" onclick="openPaymentHistory('${s.id}')" title="Historique paiements">💳</button>
          <button class="btn-icon" onclick="openEdit('${s.id}')" title="Modifier">✏️</button>
          <button class="btn-icon danger" onclick="openDelete('${s.id}')" title="Supprimer">🗑️</button>
        </div>
      </td>
    </tr>
  `;
  }).join('');
}

// ── FILTER ────────────────────────────────────────────
function filterStudents() {
  const q       = document.getElementById('search-input').value.trim().toLowerCase();
  const license = document.getElementById('filter-license').value;
  const payment = document.getElementById('filter-payment').value;

  const filtered = students.filter(s => {
    const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
    const matchQ   = !q || fullName.includes(q) || s.phone.includes(q);
    const matchL   = !license || s.license === license;
    const matchP   = !payment || s.payment === payment;
    return matchQ && matchL && matchP;
  });

  renderTable(filtered);
}

// ── DASHBOARD ─────────────────────────────────────────
function updateDashboard() {
  const total    = students.length;
  const paid     = students.filter(s => s.payment === 'paid').length;
  const unpaid   = total - paid;

  const thisMonth = new Date().getMonth();
  const thisYear  = new Date().getFullYear();
  const monthCount = students.filter(s => {
    const d = new Date(s.regDate);
    return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
  }).length;

  animateNumber('stat-total',      total);
  animateNumber('stat-paid',       paid);
  animateNumber('stat-unpaid',     unpaid);
  animateNumber('stat-this-month', monthCount);

  // Calculate period revenues (Today, Week, Month, Year)
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;

  const currentDay = now.getDay();
  const distanceToMonday = (currentDay + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - distanceToMonday);
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);

  let sumToday = 0;
  let sumWeek  = 0;
  let sumMonth = 0;
  let sumYear  = 0;

  function processPayment(dateStr, amount) {
    if (!dateStr || !amount) return;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return;
    const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));

    if (dateStr === todayStr) {
      sumToday += amount;
    }
    if (d >= monday && d <= sunday) {
      sumWeek += amount;
    }
    if (d.getFullYear() === thisYear && d.getMonth() === thisMonth) {
      sumMonth += amount;
    }
    if (d.getFullYear() === thisYear) {
      sumYear += amount;
    }
  }

  students.forEach(s => {
    if (s.paiements && Array.isArray(s.paiements) && s.paiements.length > 0) {
      s.paiements.forEach(p => {
        processPayment(p.date, parseFloat(p.montant) || 0);
      });
    } else if (s.montantVerse > 0) {
      processPayment(s.regDate, parseFloat(s.montantVerse) || 0);
    }
  });



  animateNumber('recette-page-today', sumToday, ' MAD');
  animateNumber('recette-page-week',  sumWeek,  ' MAD');
  animateNumber('recette-page-month', sumMonth, ' MAD');
  animateNumber('recette-page-year',  sumYear,  ' MAD');

  // License bars
  const licenseEl = document.getElementById('license-bars');
  const types = ['A', 'B', 'C', 'D', 'EB'];
  const counts = {};
  types.forEach(t => counts[t] = students.filter(s => s.license === t).length);
  const max = Math.max(...Object.values(counts), 1);

  if (total === 0) {
    licenseEl.innerHTML = '<div class="empty-state-small">Aucune donnée pour le moment</div>';
  } else {
    licenseEl.innerHTML = types
      .filter(t => counts[t] > 0)
      .map(t => `
        <div class="license-bar-item">
          <div class="license-bar-header">
            <span class="license-bar-label">Permis ${t}</span>
            <span class="license-bar-count">${counts[t]} élève(s)</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${(counts[t]/max)*100}%"></div>
          </div>
        </div>
      `).join('');
  }

  // Recent students
  const recentEl = document.getElementById('recent-list');
  const recent = [...students].slice(0, 5);
  if (recent.length === 0) {
    recentEl.innerHTML = '<div class="empty-state-small">Aucun élève pour le moment</div>';
  } else {
    recentEl.innerHTML = recent.map(s => `
      <div class="recent-item">
        <div class="recent-avatar">${s.firstName.charAt(0)}${s.lastName.charAt(0)}</div>
        <div class="recent-info">
          <div class="recent-name">${s.firstName} ${s.lastName}</div>
          <div class="recent-meta">Permis ${s.license} · ${formatDate(s.regDate)}</div>
        </div>
        <span class="badge ${s.payment === 'paid' ? 'badge-paid' : 'badge-unpaid'}">
          ${s.payment === 'paid' ? '✅' : '⏳'}
        </span>
      </div>
    `).join('');
  }
}

// ── HELPERS ───────────────────────────────────────────
function saveData(studentToSync = null, deleteId = null) {
  localStorage.setItem('ae_students', JSON.stringify(students));

  if (isCloudActive && db) {
    if (deleteId) {
      db.collection('students').doc(String(deleteId)).delete().catch(console.error);
    } else if (studentToSync) {
      db.collection('students').doc(String(studentToSync.id)).set(studentToSync).catch(console.error);
    } else {
      students.forEach(s => {
        db.collection('students').doc(String(s.id)).set(s).catch(console.error);
      });
    }
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('fr-FR', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function resetForm() {
  document.getElementById('student-form').reset();
  setDefaultRegDate();
  editingId = null;
  document.getElementById('page-title').textContent = SECTION_TITLES['add'];
}

function animateNumber(id, target, suffix = '') {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent.replace(/[^0-9]/g, '')) || 0;
  const dur = 600;
  const step = (ts, startTs) => {
    const prog = Math.min((ts - startTs) / dur, 1);
    const currentVal = Math.round(start + (target - start) * prog);
    el.textContent = currentVal.toLocaleString('fr-FR') + suffix;
    if (prog < 1) requestAnimationFrame(ts => step(ts, startTs));
  };
  requestAnimationFrame(ts => step(ts, ts));
}

let toastTimer = null;
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ── PAYMENT HISTORY ───────────────────────────────────
function openPaymentHistory(id) {
  currentPaymentStudentId = id;
  const student = students.find(s => s.id === id);
  if (!student) return;

  // Init date to today
  document.getElementById('new-pay-date').value   = new Date().toISOString().split('T')[0];
  document.getElementById('new-pay-amount').value = '';
  document.getElementById('new-pay-note').value   = '';

  renderPaymentModal(student);
  document.getElementById('payment-modal-overlay').classList.add('open');
}

function closePaymentModal() {
  document.getElementById('payment-modal-overlay').classList.remove('open');
  currentPaymentStudentId = null;
}

function renderPaymentModal(student) {
  const paiements = student.paiements || [];
  const total     = student.montantTotal || 0;
  const verse     = paiements.length > 0
    ? paiements.reduce((acc, p) => acc + p.montant, 0)
    : (student.montantVerse || 0);
  const restant   = total - verse;
  const pct       = total > 0 ? Math.min((verse / total) * 100, 100) : 0;

  // Header
  document.getElementById('payment-modal-title').textContent =
    `💳 ${student.firstName} ${student.lastName}`;

  // Summary
  document.getElementById('pay-sum-total').textContent   = total > 0 ? total.toLocaleString('fr-FR') + ' MAD' : 'Non défini';
  document.getElementById('pay-sum-verse').textContent   = verse.toLocaleString('fr-FR') + ' MAD';
  const restantEl = document.getElementById('pay-sum-restant');
  restantEl.textContent = restant <= 0 ? 'Soldé ✅' : restant.toLocaleString('fr-FR') + ' MAD';
  restantEl.className   = 'pay-sum-value ' + (restant <= 0 ? 'green' : 'orange');

  // Progress
  document.getElementById('pay-progress-fill').style.width = pct + '%';
  document.getElementById('pay-progress-pct').textContent  = Math.round(pct) + '%';

  // History list
  const listEl = document.getElementById('payment-history-list');
  if (paiements.length === 0) {
    listEl.innerHTML = '<div class="empty-state-small" style="padding:24px 0">Aucun versement enregistré</div>';
  } else {
    // Sort by date desc
    const sorted = [...paiements].map((p, i) => ({ ...p, _idx: i })).sort((a, b) => new Date(b.date) - new Date(a.date));
    listEl.innerHTML = sorted.map(p => `
      <div class="pay-entry">
        <div class="pay-entry-date">📅 ${formatDate(p.date)}</div>
        <div class="pay-entry-amount">💰 ${p.montant.toLocaleString('fr-FR')} MAD</div>
        <div class="pay-entry-note">${p.note || '<span style="color:var(--text-muted)">—</span>'}</div>
        <button class="btn-icon danger" onclick="deletePaymentEntry('${student.id}', ${p._idx})" title="Supprimer ce versement">🗑️</button>
      </div>
    `).join('');
  }
}

function addPaymentEntry() {
  const student = students.find(s => s.id === currentPaymentStudentId);
  if (!student) return;

  const date    = document.getElementById('new-pay-date').value;
  const montant = parseFloat(document.getElementById('new-pay-amount').value);
  const note    = document.getElementById('new-pay-note').value.trim();

  if (!date)              { showToast('Veuillez saisir une date', 'error');            return; }
  if (!montant || montant <= 0) { showToast('Veuillez saisir un montant valide', 'error'); return; }

  if (!student.paiements) student.paiements = [];
  student.paiements.push({ date, montant, note });

  // Auto-update payment status
  const totalVerse = student.paiements.reduce((acc, p) => acc + p.montant, 0);
  if (student.montantTotal > 0 && totalVerse >= student.montantTotal) {
    student.payment = 'paid';
  } else {
    student.payment = 'unpaid';
  }

  saveData(student);
  renderPaymentModal(student);
  renderTable();
  updateDashboard();
  if (document.getElementById('section-finance')?.classList.contains('active')) renderFinancePage();

  document.getElementById('new-pay-amount').value = '';
  document.getElementById('new-pay-note').value   = '';
  showToast('✅ Versement ajouté', 'success');
}

function deletePaymentEntry(studentId, idx) {
  const student = students.find(s => s.id === studentId);
  if (!student || !student.paiements) return;

  student.paiements.splice(idx, 1);

  // Auto-update payment status
  const totalVerse = student.paiements.reduce((acc, p) => acc + p.montant, 0);
  if (student.montantTotal > 0 && totalVerse >= student.montantTotal) {
    student.payment = 'paid';
  } else {
    student.payment = 'unpaid';
  }

  saveData(student);
  renderPaymentModal(student);
  renderTable();
  updateDashboard();
  if (document.getElementById('section-finance')?.classList.contains('active')) renderFinancePage();
  showToast('🗑️ Versement supprimé', 'error');
}

// ── FINANCE PAGE & TRANSACTIONS ───────────────────────
function renderFinancePage() {
  updateDashboard();
  filterTransactions();
}

function getAllTransactions() {
  const list = [];
  students.forEach(s => {
    if (s.paiements && Array.isArray(s.paiements)) {
      s.paiements.forEach((p, idx) => {
        list.push({
          date: p.date,
          montant: p.montant,
          note: p.note || '',
          studentId: s.id,
          studentName: `${s.firstName} ${s.lastName}`,
          studentInitials: `${s.firstName.charAt(0)}${s.lastName.charAt(0)}`,
          license: s.license,
          pIdx: idx
        });
      });
    } else if (s.montantVerse > 0) {
      list.push({
        date: s.regDate,
        montant: s.montantVerse,
        note: 'Versement initial',
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        studentInitials: `${s.firstName.charAt(0)}${s.lastName.charAt(0)}`,
        license: s.license,
        pIdx: -1
      });
    }
  });

  return list.sort((a, b) => new Date(b.date) - new Date(a.date));
}

function renderTransactionsTable(list) {
  const data = list !== undefined ? list : getAllTransactions();
  const tbody = document.getElementById('transactions-tbody');
  if (!tbody) return;

  if (data.length === 0) {
    tbody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">
          <div class="empty-state">
            <div class="empty-icon">💳</div>
            <div>Aucun versement enregistré</div>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = data.map((t, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>📅 ${formatDate(t.date)}</td>
      <td>
        <div class="student-name-cell">
          <div class="student-avatar">${t.studentInitials}</div>
          <span>${t.studentName}</span>
        </div>
      </td>
      <td><span class="license-badge ${t.license}">${t.license}</span></td>
      <td><strong style="color:var(--green)">💰 ${t.montant.toLocaleString('fr-FR')} MAD</strong></td>
      <td>${t.note ? t.note : '<span style="color:var(--text-muted)">—</span>'}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon pay" onclick="openPaymentHistory('${t.studentId}')" title="Voir l'historique complet">💳</button>
        </div>
      </td>
    </tr>
  `).join('');
}

function filterTransactions() {
  const q      = document.getElementById('search-finance-input')?.value.trim().toLowerCase() || '';
  const period = document.getElementById('filter-finance-period')?.value || 'all';

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  const currentDay = now.getDay();
  const distanceToMonday = (currentDay + 6) % 7;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - distanceToMonday);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  const thisMonth = now.getMonth();
  const thisYear  = now.getFullYear();

  const all = getAllTransactions();
  const filtered = all.filter(t => {
    const matchQ = !q || t.studentName.toLowerCase().includes(q) || t.note.toLowerCase().includes(q);

    let matchPeriod = true;
    if (period !== 'all' && t.date) {
      const parts = t.date.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        if (period === 'today') matchPeriod = (t.date === todayStr);
        else if (period === 'week') matchPeriod = (d >= monday && d <= sunday);
        else if (period === 'month') matchPeriod = (d.getFullYear() === thisYear && d.getMonth() === thisMonth);
        else if (period === 'year') matchPeriod = (d.getFullYear() === thisYear);
      }
    }

    return matchQ && matchPeriod;
  });

  renderTransactionsTable(filtered);
}
