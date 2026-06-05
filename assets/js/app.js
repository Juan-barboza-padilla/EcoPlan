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
  const link = Array.from(sectionLinks).find((l) => l.dataset.target === targetId);
  if (link && link.dataset.permission && link.classList.contains('d-none')) {
    return;
  }
  sections.forEach((section) => section.classList.toggle('active', section.id === targetId));
  sectionLinks.forEach((l) => l.classList.toggle('active', l.dataset.target === targetId));
}

function initNavigation() {
  sectionLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      if (link.classList.contains('d-none')) return;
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

function getSessionPermissions(session) {
  const roles = getData(STORAGE_KEYS.roles) || [];
  const role = roles.find((r) => r.nombre === session.rol);
  return (role && role.permisos) ? role.permisos : {};
}

function setupAdminControls(session) {
  const permisos = getSessionPermissions(session);
  sectionLinks.forEach((link) => {
    const key = link.dataset.permission;
    if (!key) return;
    const allowed = permisos[key] === true;
    link.classList.toggle('d-none', !allowed);
  });
  document.querySelectorAll('.admin-only').forEach((item) => {
    item.style.display = session.rol === 'admin' ? '' : 'none';
  });
}

function firstAllowedSection() {
  const link = Array.from(sectionLinks).find((l) => l.dataset.permission && !l.classList.contains('d-none'));
  return link ? link.dataset.target : null;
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
    const link = Array.from(sectionLinks).find((l) => l.dataset.target === target);
    if (document.getElementById(target) && link && !link.classList.contains('d-none')) {
      switchSection(target);
      return;
    }
  }

  const fallback = firstAllowedSection();
  if (fallback) {
    switchSection(fallback);
  } else {
    sections.forEach((section) => section.classList.remove('active'));
    showToast('Tu rol no tiene acceso a ningún módulo. Contacta al administrador.', 'warning');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await ensureInitialData();
  initApp();
});
