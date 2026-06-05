function getVisibleInformesForSession() {
  const informes = getData(STORAGE_KEYS.informes);
  const session = getSession();
  if (!session) return [];
  if (session.rol === 'admin') return informes;
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const templateRoleById = Object.fromEntries(plantillas.map((p) => [p.id, p.rolAsignado || '']));
  return informes.filter((informe) => {
    const templateRole = templateRoleById[informe.plantillaId] || '';
    return !!templateRole && templateRole === session.rol;
  });
}

function buildDashboardCards() {
  const cardsContainer = document.getElementById('dashboardCards');
  if (!cardsContainer) return;
  const informes = getVisibleInformesForSession();
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const proyectos = getData(STORAGE_KEYS.proyectos);
  const totals = {
    total: informes.length,
    sinIniciar: informes.filter((i) => i.estado === 'Sin Iniciar').length,
    enProceso: informes.filter((i) => i.estado === 'En Proceso').length,
    completado: informes.filter((i) => i.estado === 'Completado').length,
    plantillas: plantillas.length,
    proyectos: proyectos.length
  };
  cardsContainer.innerHTML = `
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>Total de informes</h6><p class="display-6 mb-0">${totals.total}</p></div></div>
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>Sin iniciar</h6><p class="display-6 mb-0">${totals.sinIniciar}</p></div></div>
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>En proceso</h6><p class="display-6 mb-0">${totals.enProceso}</p></div></div>
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>Plantillas</h6><p class="display-6 mb-0">${totals.plantillas}</p></div></div>
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>Proyectos</h6><p class="display-6 mb-0">${totals.proyectos}</p></div></div>
    <div class="col-md-3"><div class="card shadow-sm p-4"><h6>Completados</h6><p class="display-6 mb-0">${totals.completado}</p></div></div>
  `;
}

function buildRecentReports() {
  const list = document.getElementById('recentReports');
  if (!list) return;
  const informes = getVisibleInformesForSession()
    .slice()
    .sort((a, b) => new Date(b.actualizado || b.creacion) - new Date(a.actualizado || a.creacion))
    .slice(0, 5);
  list.innerHTML = informes.length ? informes.map((item) => `<li class="list-group-item"><strong>${item.nombre}</strong><br/><small>${item.proyectoNombre || 'Sin proyecto'} • ${item.plantillaNombre || 'Sin plantilla'} • ${new Date(item.creacion).toLocaleDateString()}</small></li>`).join('') : '<li class="list-group-item text-muted">No hay informes creados aún.</li>';
}

function buildStatusChart() {
  const ctx = document.getElementById('statusChart');
  if (!ctx) return;
  const informes = getVisibleInformesForSession();
  const counts = {
    sinIniciar: informes.filter((item) => item.estado === 'Sin Iniciar').length,
    enProceso: informes.filter((item) => item.estado === 'En Proceso').length,
    completado: informes.filter((item) => item.estado === 'Completado').length
  };
  const styles = getComputedStyle(document.documentElement);
  const accentPrimary = styles.getPropertyValue('--accent-primary').trim() || '#2563eb';
  const accentWarning = styles.getPropertyValue('--accent-warning').trim() || '#d97706';
  const accentSuccess = styles.getPropertyValue('--accent-success').trim() || '#16a34a';

  new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Sin Iniciar', 'En Proceso', 'Completado'],
      datasets: [{ data: [counts.sinIniciar, counts.enProceso, counts.completado], backgroundColor: [accentPrimary, accentWarning, accentSuccess] }]
    },
    options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
  });
}

function initDashboardModule() {
  if (!document.getElementById('dashboard')) return;
  buildDashboardCards();
  buildRecentReports();
  buildStatusChart();
}

document.addEventListener('DOMContentLoaded', initDashboardModule);
