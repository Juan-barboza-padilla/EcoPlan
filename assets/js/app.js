const sectionLinks = document.querySelectorAll('[data-target]');
const sections = document.querySelectorAll('.module-section');
const sidebar = document.getElementById('sidebar');
const toggleSidebarBtn = document.getElementById('toggleSidebar');
const toggleThemeBtn = document.getElementById('toggleTheme');
const logoutBtn = document.getElementById('logoutBtn');
const userMenuBtn = document.getElementById('userMenuBtn');
const userRoleLabel = document.getElementById('userRole');

function requireAuth() {
  const session = getSession();
  if (!session) {
    window.location.href = 'login.html';
    return null;
  }
  return session;
}

function switchSection(targetId) {
  sections.forEach((section) => section.classList.toggle('active', section.id === targetId));
  sectionLinks.forEach((link) => link.classList.toggle('active', link.dataset.target === targetId));
}

function initNavigation() {
  sectionLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const target = link.dataset.target;
      if (target) switchSection(target);
    });
  });
}

function initSidebarToggle() {
  if (!toggleSidebarBtn) return;
  toggleSidebarBtn.addEventListener('click', () => sidebar.classList.toggle('collapsed'));
}

function initThemeToggle() {
  if (!toggleThemeBtn) return;
  const current = getCurrentTheme();
  toggleThemeBtn.textContent = current === 'dark' ? 'Modo claro' : 'Modo oscuro';
  toggleThemeBtn.addEventListener('click', () => {
    const next = toggleTheme();
    toggleThemeBtn.textContent = next === 'dark' ? 'Modo claro' : 'Modo oscuro';
  });
}

function initLogout() {
  if (!logoutBtn) return;
  logoutBtn.addEventListener('click', () => {
    clearSession();
    window.location.href = 'login.html';
  });
}

function setupAdminControls(session) {
  const adminOnly = document.querySelectorAll('.admin-only');
  adminOnly.forEach((item) => {
    item.style.display = session.rol === 'admin' ? 'block' : 'none';
  });
}

function initApp() {
  const session = requireAuth();
  if (!session) return;
  userMenuBtn.textContent = session.nombre;
  userRoleLabel.textContent = `Rol: ${session.rol}`;
  setupAdminControls(session);
  initNavigation();
  initSidebarToggle();
  initThemeToggle();
  initLogout();

  if (window.location.hash) {
    const target = window.location.hash.slice(1);
    if (document.getElementById(target)) {
      switchSection(target);
      return;
    }
  }

  if (sections.length && !Array.from(sections).some((section) => section.classList.contains('active'))) {
    switchSection('dashboard');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await ensureInitialData();
  initApp();
});
