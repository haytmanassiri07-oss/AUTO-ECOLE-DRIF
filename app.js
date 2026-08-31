/* =====================================================
   AUTO ÉCOLE — APP LOGIC
   ===================================================== */

// ── DATA ──────────────────────────────────────────────
let students = JSON.parse(localStorage.getItem('ae_students') || '[]');
let deleteTargetId = null;
let editingId = null;
let currentPaymentStudentId = null;

// ── LOCAL SETTINGS ───────────────────────────────────
let appPassword =
  localStorage.getItem('ae_app_password') || 'drif';

let financePassword =
  localStorage.getItem('ae_finance_password') || '1234';

let isAuthenticated =
  sessionStorage.getItem('ae_authenticated') === 'true';

let isFinanceUnlocked = false;

// ── FIREBASE CLOUD DATABASE ──────────────────────────
const FIREBASE_BASE_URL =
  'https://auto-ecole-71152-default-rtdb.firebaseio.com';

const FIREBASE_DB_URL =
  `${FIREBASE_BASE_URL}/students.json`;

const FIREBASE_SETTINGS_URL =
  `${FIREBASE_BASE_URL}/settings.json`;

let isSyncing = false;
let isSettingsSyncing = false;


// ── INIT ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  checkAuthentication();

  setDate();

  setDefaultRegDate();

  updateDashboard();

  renderTable();

  // Load students
  loadCloudData();

  // Load shared passwords
  loadCloudSettings();

  // Sync students + settings every 3 seconds
  setInterval(() => {
    loadCloudData();
    loadCloudSettings();
  }, 3000);
});


// =====================================================
// FIREBASE — STUDENTS
// =====================================================

async function loadCloudData() {

  if (isSyncing) return;

  try {

    const res = await fetch(FIREBASE_DB_URL);

    if (!res.ok) return;

    const data = await res.json();

    if (data !== null) {

      const cloudStudents =
        Array.isArray(data)
          ? data
          : Object.values(data);

      if (
        JSON.stringify(cloudStudents) !==
        JSON.stringify(students)
      ) {

        students = cloudStudents;

        localStorage.setItem(
          'ae_students',
          JSON.stringify(students)
        );

        updateDashboard();
        renderTable();

        if (
          document
            .getElementById('section-finance')
            ?.classList.contains('active')
        ) {
          renderFinancePage();
        }
      }
    }

  } catch (err) {

    console.warn('Cloud sync offline:', err);

  }
}


// =====================================================
// FIREBASE — SETTINGS / PASSWORDS
// =====================================================

async function loadCloudSettings() {

  if (isSettingsSyncing) return;

  try {

    const res = await fetch(FIREBASE_SETTINGS_URL);

    if (!res.ok) return;

    const data = await res.json();

    // First time: create settings
    if (data === null) {

      await saveCloudSettings();

      return;
    }

    // Main application password
    if (
      typeof data.appPassword === 'string' &&
      data.appPassword.trim() !== ''
    ) {

      appPassword = data.appPassword.trim();

      localStorage.setItem(
        'ae_app_password',
        appPassword
      );
    }

    // Finance password
    if (
      typeof data.financePassword === 'string' &&
      data.financePassword.trim() !== ''
    ) {

      financePassword = data.financePassword.trim();

      localStorage.setItem(
        'ae_finance_password',
        financePassword
      );
    }

  } catch (err) {

    console.warn(
      'Cloud settings sync error:',
      err
    );

  }
}


async function saveCloudSettings() {

  if (isSettingsSyncing) return false;

  isSettingsSyncing = true;

  try {

    const res = await fetch(
      FIREBASE_SETTINGS_URL,
      {
        method: 'PUT',

        headers: {
          'Content-Type': 'application/json'
        },

        body: JSON.stringify({
          appPassword: appPassword,
          financePassword: financePassword
        })
      }
    );

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    return true;

  } catch (err) {

    console.warn(
      'Cloud settings save error:',
      err
    );

    return false;

  } finally {

    isSettingsSyncing = false;

  }
}


// =====================================================
// LOGIN
// =====================================================

function checkAuthentication() {

  const loginScreen =
    document.getElementById('login-screen');

  if (!loginScreen) return;

  if (isAuthenticated) {

    loginScreen.classList.add('hidden');

  } else {

    loginScreen.classList.remove('hidden');

    setTimeout(
      () =>
        document
          .getElementById('login-pass')
          ?.focus(),
      150
    );
  }
}


function handleLogin(e) {

  e.preventDefault();

  const entered =
    document.getElementById('login-pass')?.value || '';

  if (entered === appPassword) {

    isAuthenticated = true;

    sessionStorage.setItem(
      'ae_authenticated',
      'true'
    );

    checkAuthentication();

    showToast(
      '🔓 Bienvenue dans Auto École',
      'success'
    );

  } else {

    showToast(
      '❌ Mot de passe incorrect',
      'error'
    );

    const input =
      document.getElementById('login-pass');

    if (input) {

      input.value = '';

      input.focus();
    }
  }
}


function handleLogout() {

  isAuthenticated = false;

  sessionStorage.removeItem(
    'ae_authenticated'
  );

  checkAuthentication();

  showToast(
    '🔒 Déconnecté avec succès',
    'success'
  );
}


// =====================================================
// CHANGE MAIN PASSWORD
// =====================================================

async function changeAppPassword() {

  const current =
    prompt('Entrez le mot de passe actuel :');

  if (current === null) return;

  if (current !== appPassword) {

    showToast(
      '❌ Mot de passe actuel incorrect',
      'error'
    );

    return;
  }

  const newPass =
    prompt(
      "Entrez le nouveau mot de passe d'accès :"
    );

  if (!newPass || !newPass.trim()) {

    showToast(
      '⚠️ Mot de passe non modifié',
      'error'
    );

    return;
  }

  appPassword = newPass.trim();

  // Local
  localStorage.setItem(
    'ae_app_password',
    appPassword
  );

  // Firebase
  const saved =
    await saveCloudSettings();

  if (saved) {

    showToast(
      '🔑 Mot de passe mis à jour sur tous les appareils',
      'success'
    );

  } else {

    showToast(
      '⚠️ Mot de passe local uniquement',
      'error'
    );
  }
}


// =====================================================
// PASSWORD VISIBILITY
// =====================================================

function togglePassVisibility() {

  const input =
    document.getElementById('login-pass');

  if (input) {

    input.type =
      input.type === 'password'
        ? 'text'
        : 'password';
  }
}


// =====================================================
// DATE
// =====================================================

function setDate() {

  const el =
    document.getElementById('current-date');

  const now = new Date();

  el.textContent =
    now.toLocaleDateString(
      'fr-FR',
      {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }
    );
}


function setDefaultRegDate() {

  const today =
    new Date()
      .toISOString()
      .split('T')[0];

  const input =
    document.getElementById('reg-date');

  if (input) {
    input.value = today;
  }
}


// =====================================================
// NAVIGATION
// =====================================================

const SECTION_TITLES = {

  dashboard: 'Tableau de bord',

  students: 'Liste des élèves',

  finance: 'Recettes & Caisse',

  add: 'Inscrire un nouvel élève'

};


function showSection(name) {

  document
    .querySelectorAll('.section')
    .forEach(s =>
      s.classList.remove('active')
    );

  document
    .querySelectorAll('.nav-item')
    .forEach(n =>
      n.classList.remove('active')
    );

  const section =
    document.getElementById(
      'section-' + name
    );

  const nav =
    document.getElementById(
      'nav-' + name
    );

  if (section) {
    section.classList.add('active');
  }

  if (nav) {
    nav.classList.add('active');
  }

  const title =
    document.getElementById('page-title');

  if (title) {
    title.textContent =
      SECTION_TITLES[name] || '';
  }

  if (name === 'dashboard') {
    updateDashboard();
  }

  if (name === 'students') {
    renderTable();
  }

  if (name === 'finance') {
    renderFinancePage();
  }

  if (
    name === 'add' &&
    !editingId
  ) {
    resetForm();
  }
}


// =====================================================
// FINANCE PIN
// =====================================================

function openPinModal() {

  const overlay =
    document.getElementById(
      'pin-modal-overlay'
    );

  const input =
    document.getElementById('pin-input');

  if (input) {
    input.value = '';
  }

  if (overlay) {
    overlay.classList.add('open');
  }

  setTimeout(
    () => input?.focus(),
    150
  );
}


function closePinModal() {

  document
    .getElementById(
      'pin-modal-overlay'
    )
    ?.classList.remove('open');
}


function verifyPin(e) {

  e.preventDefault();

  const entered =
    document.getElementById(
      'pin-input'
    )?.value || '';

  if (entered === financePassword) {

    isFinanceUnlocked = true;

    closePinModal();

    showToast(
      '🔓 Accès déverrouillé',
      'success'
    );

    showSection('finance');

  } else {

    showToast(
      '❌ Mot de passe incorrect',
      'error'
    );

    const input =
      document.getElementById(
        'pin-input'
      );

    if (input) {

      input.value = '';

      input.focus();
    }
  }
}


function lockFinanceSection() {

  isFinanceUnlocked = false;

  showToast(
    '🔒 Section Recettes verrouillée',
    'success'
  );

  showSection('dashboard');
}


// =====================================================
// CHANGE FINANCE PASSWORD
// =====================================================

async function changeFinancePassword() {

  const current =
    prompt(
      'Entrez le mot de passe actuel :'
    );

  if (current === null) return;

  if (current !== financePassword) {

    showToast(
      '❌ Mot de passe actuel incorrect',
      'error'
    );

    return;
  }

  const newPass =
    prompt(
      'Entrez le nouveau mot de passe :'
    );

  if (!newPass || !newPass.trim()) {

    showToast(
      '⚠️ Mot de passe non modifié',
      'error'
    );

    return;
  }

  financePassword =
    newPass.trim();

  // Local
  localStorage.setItem(
    'ae_finance_password',
    financePassword
  );

  // Firebase
  const saved =
    await saveCloudSettings();

  if (saved) {

    showToast(
      '🔑 Mot de passe mis à jour sur tous les appareils',
      'success'
    );

  } else {

    showToast(
      '⚠️ Mot de passe local uniquement',
      'error'
    );
  }
}


// =====================================================
// ADD / EDIT STUDENT
// =====================================================

function addStudent(e) {

  e.preventDefault();

  const payment =
    document.querySelector(
      'input[name="payment"]:checked'
    );

  if (!payment) {

    showToast(
      'Veuillez choisir un statut de paiement',
      'error'
    );

    return;
  }

  const student = {

    id:
      editingId ||
      Date.now().toString(),

    firstName:
      document
        .getElementById('first-name')
        .value
        .trim(),

    lastName:
      document
        .getElementById('last-name')
        .value
        .trim(),

    phone:
      document
        .getElementById('phone')
        .value
        .trim(),

    birthDate:
      document
        .getElementById('birth-date')
        .value,

    license:
      document
        .getElementById('license-type')
        .value,

    regDate:
      document
        .getElementById('reg-date')
        .value,

    payment:
      payment.value,

    montantTotal:
      parseFloat(
        document
          .getElementById('montant-total')
          .value
      ) || 0,

    paiements:
      editingId
        ? (
            students.find(
              s => s.id === editingId
            )?.paiements || []
          )
        : []
  };


  if (editingId) {

    const idx =
      students.findIndex(
        s => s.id === editingId
      );

    if (idx !== -1) {
      students[idx] = student;
    }

    showToast(
      "✅ Données de l'élève mises à jour",
      'success'
    );

  } else {

    students.unshift(student);

    showToast(
      '✅ Élève inscrit avec succès',
      'success'
    );
  }


  saveData();

  editingId = null;

  resetForm();

  showSection('students');
}


// =====================================================
// DELETE
// =====================================================

function openDelete(id) {

  deleteTargetId = id;

  document
    .getElementById('modal-overlay')
    ?.classList.add('open');
}


function closeModal() {

  document
    .getElementById('modal-overlay')
    ?.classList.remove('open');

  deleteTargetId = null;
}


function confirmDelete() {

  if (!deleteTargetId) return;

  students =
    students.filter(
      s => s.id !== deleteTargetId
    );

  saveData();

  closeModal();

  renderTable();

  updateDashboard();

  showToast(
    '🗑️ Élève supprimé',
    'error'
  );
}


// =====================================================
// EDIT
// =====================================================

function openEdit(id) {

  const student =
    students.find(
      s => s.id === id
    );

  if (!student) return;

  editingId = id;

  document.getElementById(
    'first-name'
  ).value =
    student.firstName || '';

  document.getElementById(
    'last-name'
  ).value =
    student.lastName || '';

  document.getElementById(
    'phone'
  ).value =
    student.phone || '';

  document.getElementById(
    'birth-date'
  ).value =
    student.birthDate || '';

  document.getElementById(
    'license-type'
  ).value =
    student.license || '';

  document.getElementById(
    'reg-date'
  ).value =
    student.regDate || '';

  document.getElementById(
    'montant-total'
  ).value =
    student.montantTotal || '';


  const payRadio =
    document.querySelector(
      `input[name="payment"][value="${student.payment}"]`
    );

  if (payRadio) {
    payRadio.checked = true;
  }


  document.getElementById(
    'page-title'
  ).textContent =
    "Modifier les données de l'élève";

  showSection('add');
}


// =====================================================
// TOGGLE PAYMENT
// =====================================================

function togglePayment(id) {

  const student =
    students.find(
      s => s.id === id
    );

  if (!student) return;

  student.payment =
    student.payment === 'paid'
      ? 'unpaid'
      : 'paid';

  saveData();

  renderTable();

  updateDashboard();

  showToast(
    student.payment === 'paid'
      ? '✅ Paiement confirmé'
      : '⏳ Marqué comme non payé',
    'success'
  );
}


// =====================================================
// RENDER TABLE
// =====================================================

function renderTable(list) {

  const data =
    list !== undefined
      ? list
      : students;

  const tbody =
    document.getElementById(
      'students-tbody'
    );

  if (!tbody) return;


  if (data.length === 0) {

    tbody.innerHTML = `
      <tr class="empty-row">
        <td colspan="9">
          <div class="empty-state">
            <div class="empty-icon">👤</div>
            <div>Aucun élève inscrit pour le moment</div>
            <button
              class="btn btn-primary"
              onclick="showSection('add')"
            >
              Inscrire le premier élève
            </button>
          </div>
        </td>
      </tr>
    `;

    return;
  }


  tbody.innerHTML =
    data.map((s, i) => {

      const total =
        s.montantTotal || 0;

      const paiements =
        s.paiements || [];

      const verse =
        paiements.length > 0
          ? paiements.reduce(
              (acc, p) =>
                acc +
                (parseFloat(p.montant) || 0),
              0
            )
          : (s.montantVerse || 0);

      const restant =
        total - verse;

      const pct =
        total > 0
          ? Math.min(
              Math.round(
                (verse / total) * 100
              ),
              100
            )
          : 0;


      const montantCell =
        total === 0

          ? `
            <span class="montant-na">
              —
            </span>
          `

          : `
            <div class="montant-cell">

              <span class="montant-verse">
                💰 ${verse.toLocaleString('fr-FR')} MAD
              </span>

              <span
                class="montant-restant ${restant <= 0 ? 'zero' : ''}"
              >
                ${
                  restant <= 0
                    ? '✅ Soldé'
                    : '⏳ Reste : ' +
                      restant.toLocaleString('fr-FR') +
                      ' MAD'
                }
              </span>

              <div class="mini-progress">
                <div
                  class="mini-progress-fill"
                  style="width:${pct}%"
                ></div>
              </div>

            </div>
          `;


      return `
        <tr>

          <td>${i + 1}</td>

          <td>
            <div class="student-name-cell">

              <div class="student-avatar">
                ${s.firstName?.charAt(0) || ''}
                ${s.lastName?.charAt(0) || ''}
              </div>

              <span>
                ${s.firstName || ''} ${s.lastName || ''}
              </span>

            </div>
          </td>

          <td dir="ltr">
            ${s.phone || ''}
          </td>

          <td>
            ${formatDate(s.birthDate)}
          </td>

          <td>
            <span class="license-badge ${s.license}">
              ${s.license || ''}
            </span>
          </td>

          <td>
            ${formatDate(s.regDate)}
          </td>

          <td>

            <button
              class="badge ${
                s.payment === 'paid'
                  ? 'badge-paid'
                  : 'badge-unpaid'
              }"
              onclick="togglePayment('${s.id}')"
              title="Cliquer pour changer le statut"
            >
              ${
                s.payment === 'paid'
                  ? '✅ Payé'
                  : '⏳ Non payé'
              }
            </button>

          </td>

          <td>
            ${montantCell}
          </td>

          <td>

            <div class="action-btns">

              <button
                class="btn-icon pay"
                onclick="openPaymentHistory('${s.id}')"
                title="Historique paiements"
              >
                💳
              </button>

              <button
                class="btn-icon"
                onclick="openEdit('${s.id}')"
                title="Modifier"
              >
                ✏️
              </button>

              <button
                class="btn-icon danger"
                onclick="openDelete('${s.id}')"
                title="Supprimer"
              >
                🗑️
              </button>

            </div>

          </td>

        </tr>
      `;

    }).join('');
}


// =====================================================
// FILTER STUDENTS
// =====================================================

function filterStudents() {

  const q =
    document
      .getElementById('search-input')
      ?.value
      .trim()
      .toLowerCase() || '';

  const license =
    document
      .getElementById('filter-license')
      ?.value || '';

  const payment =
    document
      .getElementById('filter-payment')
      ?.value || '';


  const filtered =
    students.filter(s => {

      const fullName =
        `${s.firstName || ''} ${s.lastName || ''}`
          .toLowerCase();

      const phone =
        String(s.phone || '').toLowerCase();

      const matchQ =
        !q ||
        fullName.includes(q) ||
        phone.includes(q);

      const matchL =
        !license ||
        s.license === license;

      const matchP =
        !payment ||
        s.payment === payment;

      return (
        matchQ &&
        matchL &&
        matchP
      );
    });


  renderTable(filtered);
}


// =====================================================
// DASHBOARD
// =====================================================

function updateDashboard() {

  const total =
    students.length;

  const paid =
    students.filter(
      s => s.payment === 'paid'
    ).length;

  const unpaid =
    total - paid;


  const thisMonth =
    new Date().getMonth();

  const thisYear =
    new Date().getFullYear();


  const monthCount =
    students.filter(s => {

      const d =
        new Date(s.regDate);

      return (
        d.getMonth() === thisMonth &&
        d.getFullYear() === thisYear
      );

    }).length;


  animateNumber(
    'stat-total',
    total
  );

  animateNumber(
    'stat-paid',
    paid
  );

  animateNumber(
    'stat-unpaid',
    unpaid
  );

  animateNumber(
    'stat-this-month',
    monthCount
  );


  // ── REVENUES ──

  const now =
    new Date();

  const todayStr =
    `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;


  const currentDay =
    now.getDay();

  const distanceToMonday =
    (currentDay + 6) % 7;


  const monday =
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() -
        distanceToMonday
    );

  monday.setHours(
    0,
    0,
    0,
    0
  );


  const sunday =
    new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + 6
    );

  sunday.setHours(
    23,
    59,
    59,
    999
  );


  let sumToday = 0;
  let sumWeek = 0;
  let sumMonth = 0;
  let sumYear = 0;


  function processPayment(
    dateStr,
    amount
  ) {

    if (!dateStr || !amount) {
      return;
    }

    const parts =
      dateStr.split('-');

    if (parts.length !== 3) {
      return;
    }


    const d =
      new Date(
        parseInt(parts[0]),
        parseInt(parts[1]) - 1,
        parseInt(parts[2])
      );


    if (dateStr === todayStr) {
      sumToday += amount;
    }

    if (
      d >= monday &&
      d <= sunday
    ) {
      sumWeek += amount;
    }

    if (
      d.getFullYear() === thisYear &&
      d.getMonth() === thisMonth
    ) {
      sumMonth += amount;
    }

    if (
      d.getFullYear() === thisYear
    ) {
      sumYear += amount;
    }
  }


  students.forEach(s => {

    if (
      s.paiements &&
      Array.isArray(s.paiements) &&
      s.paiements.length > 0
    ) {

      s.paiements.forEach(p => {

        processPayment(
          p.date,
          parseFloat(p.montant) || 0
        );

      });

    } else if (
      s.montantVerse > 0
    ) {

      processPayment(
        s.regDate,
        parseFloat(
          s.montantVerse
        ) || 0
      );

    }

  });


  animateNumber(
    'recette-page-today',
    sumToday,
    ' MAD'
  );

  animateNumber(
    'recette-page-week',
    sumWeek,
    ' MAD'
  );

  animateNumber(
    'recette-page-month',
    sumMonth,
    ' MAD'
  );

  animateNumber(
    'recette-page-year',
    sumYear,
    ' MAD'
  );


  // ── LICENSE BARS ──

  const licenseEl =
    document.getElementById(
      'license-bars'
    );

  const types =
    ['A', 'B', 'C', 'D', 'EB'];

  const counts = {};

  types.forEach(t => {

    counts[t] =
      students.filter(
        s => s.license === t
      ).length;

  });


  const max =
    Math.max(
      ...Object.values(counts),
      1
    );


  if (licenseEl) {

    if (total === 0) {

      licenseEl.innerHTML = `
        <div class="empty-state-small">
          Aucune donnée pour le moment
        </div>
      `;

    } else {

      licenseEl.innerHTML =
        types
          .filter(
            t => counts[t] > 0
          )
          .map(t => `

            <div class="license-bar-item">

              <div class="license-bar-header">

                <span class="license-bar-label">
                  Permis ${t}
                </span>

                <span class="license-bar-count">
                  ${counts[t]} élève(s)
                </span>

              </div>

              <div class="bar-track">

                <div
                  class="bar-fill"
                  style="width:${(
                    counts[t] / max
                  ) * 100}%"
                ></div>

              </div>

            </div>

          `)
          .join('');
    }
  }


  // ── RECENT STUDENTS ──

  const recentEl =
    document.getElementById(
      'recent-list'
    );

  const recent =
    [...students].slice(0, 5);


  if (recentEl) {

    if (recent.length === 0) {

      recentEl.innerHTML = `
        <div class="empty-state-small">
          Aucun élève pour le moment
        </div>
      `;

    } else {

      recentEl.innerHTML =
        recent.map(s => `

          <div class="recent-item">

            <div class="recent-avatar">
              ${s.firstName?.charAt(0) || ''}
              ${s.lastName?.charAt(0) || ''}
            </div>

            <div class="recent-info">

              <div class="recent-name">
                ${s.firstName || ''}
                ${s.lastName || ''}
              </div>

              <div class="recent-meta">
                Permis ${s.license || ''}
                ·
                ${formatDate(s.regDate)}
              </div>

            </div>

            <span
              class="badge ${
                s.payment === 'paid'
                  ? 'badge-paid'
                  : 'badge-unpaid'
              }"
            >
              ${
                s.payment === 'paid'
                  ? '✅'
                  : '⏳'
              }
            </span>

          </div>

        `).join('');
    }
  }
}


// =====================================================
// SAVE DATA
// =====================================================

async function saveData() {

  // Local backup
  localStorage.setItem(
    'ae_students',
    JSON.stringify(students)
  );


  isSyncing = true;

  try {

    const res =
      await fetch(
        FIREBASE_DB_URL,
        {
          method: 'PUT',

          headers: {
            'Content-Type':
              'application/json'
          },

          body:
            JSON.stringify(students)
        }
      );


    if (!res.ok) {

      throw new Error(
        `HTTP ${res.status}`
      );
    }

  } catch (err) {

    console.warn(
      'Cloud save error:',
      err
    );

  } finally {

    setTimeout(
      () => {
        isSyncing = false;
      },
      1000
    );
  }
}


// =====================================================
// HELPERS
// =====================================================

function formatDate(dateStr) {

  if (!dateStr) {
    return '—';
  }

  const d =
    new Date(dateStr);

  return d.toLocaleDateString(
    'fr-FR',
    {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }
  );
}


function resetForm() {

  const form =
    document.getElementById(
      'student-form'
    );

  if (form) {
    form.reset();
  }

  setDefaultRegDate();

  editingId = null;

  const title =
    document.getElementById(
      'page-title'
    );

  if (title) {

    title.textContent =
      SECTION_TITLES['add'];
  }
}


function animateNumber(
  id,
  target,
  suffix = ''
) {

  const el =
    document.getElementById(id);

  if (!el) return;

  const start =
    parseInt(
      el.textContent.replace(
        /[^0-9]/g,
        ''
      )
    ) || 0;

  const dur = 600;

  const step =
    (ts, startTs) => {

      const prog =
        Math.min(
          (ts - startTs) / dur,
          1
        );

      const currentVal =
        Math.round(
          start +
          (target - start) *
            prog
        );

      el.textContent =
        currentVal.toLocaleString(
          'fr-FR'
        ) + suffix;

      if (prog < 1) {

        requestAnimationFrame(
          nextTs =>
            step(
              nextTs,
              startTs
            )
        );
      }
    };


  requestAnimationFrame(
    ts => step(ts, ts)
  );
}


let toastTimer = null;


function showToast(
  msg,
  type = 'success'
) {

  const t =
    document.getElementById(
      'toast'
    );

  if (!t) return;

  t.textContent = msg;

  t.className =
    `toast ${type} show`;

  clearTimeout(toastTimer);

  toastTimer =
    setTimeout(
      () =>
        t.classList.remove(
          'show'
        ),
      3000
    );
}


// =====================================================
// PAYMENT HISTORY
// =====================================================

function openPaymentHistory(id) {

  currentPaymentStudentId =
    id;

  const student =
    students.find(
      s => s.id === id
    );

  if (!student) return;


  const dateInput =
    document.getElementById(
      'new-pay-date'
    );

  const amountInput =
    document.getElementById(
      'new-pay-amount'
    );

  const noteInput =
    document.getElementById(
      'new-pay-note'
    );


  if (dateInput) {

    dateInput.value =
      new Date()
        .toISOString()
        .split('T')[0];
  }

  if (amountInput) {
    amountInput.value = '';
  }

  if (noteInput) {
    noteInput.value = '';
  }


  renderPaymentModal(student);


  document
    .getElementById(
      'payment-modal-overlay'
    )
    ?.classList.add('open');
}


function closePaymentModal() {

  document
    .getElementById(
      'payment-modal-overlay'
    )
    ?.classList.remove('open');

  currentPaymentStudentId =
    null;
}


function renderPaymentModal(
  student
) {

  const paiements =
    student.paiements || [];

  const total =
    student.montantTotal || 0;


  const verse =
    paiements.length > 0

      ? paiements.reduce(
          (acc, p) =>
            acc +
            (parseFloat(p.montant) || 0),
          0
        )

      : (student.montantVerse || 0);


  const restant =
    total - verse;


  const pct =
    total > 0
      ? Math.min(
          (verse / total) * 100,
          100
        )
      : 0;


  const title =
    document.getElementById(
      'payment-modal-title'
    );

  if (title) {

    title.textContent =
      `💳 ${student.firstName} ${student.lastName}`;
  }


  const totalEl =
    document.getElementById(
      'pay-sum-total'
    );

  if (totalEl) {

    totalEl.textContent =
      total > 0
        ? total.toLocaleString('fr-FR') +
          ' MAD'
        : 'Non défini';
  }


  const verseEl =
    document.getElementById(
      'pay-sum-verse'
    );

  if (verseEl) {

    verseEl.textContent =
      verse.toLocaleString(
        'fr-FR'
      ) + ' MAD';
  }


  const restantEl =
    document.getElementById(
      'pay-sum-restant'
    );

  if (restantEl) {

    restantEl.textContent =
      restant <= 0
        ? 'Soldé ✅'
        : restant.toLocaleString(
            'fr-FR'
          ) + ' MAD';

    restantEl.className =
      'pay-sum-value ' +
      (
        restant <= 0
          ? 'green'
          : 'orange'
      );
  }


  const progress =
    document.getElementById(
      'pay-progress-fill'
    );

  if (progress) {

    progress.style.width =
      pct + '%';
  }


  const progressPct =
    document.getElementById(
      'pay-progress-pct'
    );

  if (progressPct) {

    progressPct.textContent =
      Math.round(pct) + '%';
  }


  const listEl =
    document.getElementById(
      'payment-history-list'
    );

  if (!listEl) return;


  if (paiements.length === 0) {

    listEl.innerHTML = `
      <div
        class="empty-state-small"
        style="padding:24px 0"
      >
        Aucun versement enregistré
      </div>
    `;

  } else {

    const sorted =
      [...paiements]
        .map(
          (p, i) => ({
            ...p,
            _idx: i
          })
        )
        .sort(
          (a, b) =>
            new Date(b.date) -
            new Date(a.date)
        );


    listEl.innerHTML =
      sorted.map(p => `

        <div class="pay-entry">

          <div class="pay-entry-date">
            📅 ${formatDate(p.date)}
          </div>

          <div class="pay-entry-amount">
            💰 ${
              (parseFloat(p.montant) || 0)
                .toLocaleString('fr-FR')
            } MAD
          </div>

          <div class="pay-entry-note">
            ${
              p.note ||
              '<span style="color:var(--text-muted)">—</span>'
            }
          </div>

          <button
            class="btn-icon danger"
            onclick="deletePaymentEntry(
              '${student.id}',
              ${p._idx}
            )"
            title="Supprimer ce versement"
          >
            🗑️
          </button>

        </div>

      `).join('');
  }
}


// =====================================================
// ADD PAYMENT
// =====================================================

function addPaymentEntry() {

  const student =
    students.find(
      s =>
        s.id ===
        currentPaymentStudentId
    );

  if (!student) return;


  const date =
    document.getElementById(
      'new-pay-date'
    )?.value;


  const montant =
    parseFloat(
      document.getElementById(
        'new-pay-amount'
      )?.value
    );


  const note =
    document
      .getElementById(
        'new-pay-note'
      )
      ?.value
      .trim() || '';


  if (!date) {

    showToast(
      'Veuillez saisir une date',
      'error'
    );

    return;
  }


  if (!montant || montant <= 0) {

    showToast(
      'Veuillez saisir un montant valide',
      'error'
    );

    return;
  }


  if (!student.paiements) {

    student.paiements = [];
  }


  student.paiements.push({
    date,
    montant,
    note
  });


  const totalVerse =
    student.paiements.reduce(
      (acc, p) =>
        acc +
        (parseFloat(p.montant) || 0),
      0
    );


  if (
    student.montantTotal > 0 &&
    totalVerse >=
      student.montantTotal
  ) {

    student.payment = 'paid';

  } else {

    student.payment = 'unpaid';
  }


  saveData();

  renderPaymentModal(student);

  renderTable();

  updateDashboard();


  if (
    document
      .getElementById(
        'section-finance'
      )
      ?.classList.contains(
        'active'
      )
  ) {

    renderFinancePage();
  }


  document.getElementById(
    'new-pay-amount'
  ).value = '';

  document.getElementById(
    'new-pay-note'
  ).value = '';


  showToast(
    '✅ Versement ajouté',
    'success'
  );
}


// =====================================================
// DELETE PAYMENT
// =====================================================

function deletePaymentEntry(
  studentId,
  idx
) {

  const student =
    students.find(
      s => s.id === studentId
    );

  if (
    !student ||
    !student.paiements
  ) {
    return;
  }


  student.paiements.splice(
    idx,
    1
  );


  const totalVerse =
    student.paiements.reduce(
      (acc, p) =>
        acc +
        (parseFloat(p.montant) || 0),
      0
    );


  if (
    student.montantTotal > 0 &&
    totalVerse >=
      student.montantTotal
  ) {

    student.payment = 'paid';

  } else {

    student.payment = 'unpaid';
  }


  saveData();

  renderPaymentModal(student);

  renderTable();

  updateDashboard();


  if (
    document
      .getElementById(
        'section-finance'
      )
      ?.classList.contains(
        'active'
      )
  ) {

    renderFinancePage();
  }


  showToast(
    '🗑️ Versement supprimé',
    'error'
  );
}


// =====================================================
// FINANCE PAGE
// =====================================================

function renderFinancePage() {

  updateDashboard();

  filterTransactions();
}


function getAllTransactions() {

  const list = [];

  students.forEach(s => {

    if (
      s.paiements &&
      Array.isArray(s.paiements)
    ) {

      s.paiements.forEach(
        (p, idx) => {

          list.push({

            date: p.date,

            montant:
              parseFloat(
                p.montant
              ) || 0,

            note:
              p.note || '',

            studentId:
              s.id,

            studentName:
              `${s.firstName} ${s.lastName}`,

            studentInitials:
              `${s.firstName?.charAt(0) || ''}${s.lastName?.charAt(0) || ''}`,

            license:
              s.license,

            pIdx:
              idx
          });

        }
      );

    } else if (
      s.montantVerse > 0
    ) {

      list.push({

        date:
          s.regDate,

        montant:
          parseFloat(
            s.montantVerse
          ) || 0,

        note:
          'Versement initial',

        studentId:
          s.id,

        studentName:
          `${s.firstName} ${s.lastName}`,

        studentInitials:
          `${s.firstName?.charAt(0) || ''}${s.lastName?.charAt(0) || ''}`,

        license:
          s.license,

        pIdx:
          -1
      });
    }

  });


  return list.sort(
    (a, b) =>
      new Date(b.date) -
      new Date(a.date)
  );
}


// =====================================================
// TRANSACTIONS TABLE
// =====================================================

function renderTransactionsTable(
  list
) {

  const data =
    list !== undefined
      ? list
      : getAllTransactions();


  const tbody =
    document.getElementById(
      'transactions-tbody'
    );

  if (!tbody) return;


  if (data.length === 0) {

    tbody.innerHTML = `
      <tr class="empty-row">

        <td colspan="7">

          <div class="empty-state">

            <div class="empty-icon">
              💳
            </div>

            <div>
              Aucun versement enregistré
            </div>

          </div>

        </td>

      </tr>
    `;

    return;
  }


  tbody.innerHTML =
    data.map((t, i) => `

      <tr>

        <td>
          ${i + 1}
        </td>

        <td>
          📅 ${formatDate(t.date)}
        </td>

        <td>

          <div class="student-name-cell">

            <div class="student-avatar">
              ${t.studentInitials}
            </div>

            <span>
              ${t.studentName}
            </span>

          </div>

        </td>

        <td>

          <span
            class="license-badge ${t.license}"
          >
            ${t.license}
          </span>

        </td>

        <td>

          <strong
            style="color:var(--green)"
          >
            💰 ${
              t.montant.toLocaleString(
                'fr-FR'
              )
            } MAD
          </strong>

        </td>

        <td>
          ${
            t.note
              ? t.note
              : '<span style="color:var(--text-muted)">—</span>'
          }
        </td>

        <td>

          <div class="action-btns">

            <button
              class="btn-icon pay"
              onclick="openPaymentHistory('${t.studentId}')"
              title="Voir l'historique complet"
            >
              💳
            </button>

          </div>

        </td>

      </tr>

    `).join('');
}


// =====================================================
// FILTER TRANSACTIONS
// =====================================================

function filterTransactions() {

  const q =
    document
      .getElementById(
        'search-finance-input'
      )
      ?.value
      .trim()
      .toLowerCase() || '';


  const period =
    document
      .getElementById(
        'filter-finance-period'
      )
      ?.value || 'all';


  const now =
    new Date();


  const todayStr =
    `${now.getFullYear()}-${String(
      now.getMonth() + 1
    ).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;


  const currentDay =
    now.getDay();


  const distanceToMonday =
    (currentDay + 6) % 7;


  const monday =
    new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() -
        distanceToMonday
    );

  monday.setHours(
    0,
    0,
    0,
    0
  );


  const sunday =
    new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + 6
    );

  sunday.setHours(
    23,
    59,
    59,
    999
  );


  const thisMonth =
    now.getMonth();

  const thisYear =
    now.getFullYear();


  const all =
    getAllTransactions();


  const filtered =
    all.filter(t => {

      const matchQ =
        !q ||
        t.studentName
          .toLowerCase()
          .includes(q) ||
        t.note
          .toLowerCase()
          .includes(q);


      let matchPeriod = true;


      if (
        period !== 'all' &&
        t.date
      ) {

        const parts =
          t.date.split('-');


        if (
          parts.length === 3
        ) {

          const d =
            new Date(
              parseInt(parts[0]),
              parseInt(parts[1]) - 1,
              parseInt(parts[2])
            );


          if (
            period === 'today'
          ) {

            matchPeriod =
              t.date ===
              todayStr;

          } else if (
            period === 'week'
          ) {

            matchPeriod =
              d >= monday &&
              d <= sunday;

          } else if (
            period === 'month'
          ) {

            matchPeriod =
              d.getFullYear() ===
                thisYear &&
              d.getMonth() ===
                thisMonth;

          } else if (
            period === 'year'
          ) {

            matchPeriod =
              d.getFullYear() ===
              thisYear;
          }
        }
      }


      return (
        matchQ &&
        matchPeriod
      );
    });


  renderTransactionsTable(
    filtered
  );
}
