function loadSettings() {
  const config = JSON.parse(localStorage.getItem(STORAGE_KEYS.configuracion) || '{}');
  document.getElementById('configSystemName').value = config.nombreSistema || 'Ecoplan';
  document.getElementById('configPrimaryColor').value = config.colorPrimario || '#0d6efd';
  document.getElementById('configLogo').value = config.logo || 'assets/img/logo.svg';
  document.getElementById('configSmtpHost').value = config.notificaciones?.smtpHost || '';
  document.getElementById('configSmtpPort').value = config.notificaciones?.smtpPort || 587;
  document.getElementById('configSmtpUser').value = config.notificaciones?.smtpUser || '';
  document.getElementById('configSmtpPass').value = config.notificaciones?.smtpPass || '';
  document.getElementById('configEmailSender').value = config.notificaciones?.remitente || '';
}

function saveSettings() {
  const config = {
    nombreSistema: document.getElementById('configSystemName').value.trim(),
    colorPrimario: document.getElementById('configPrimaryColor').value,
    logo: document.getElementById('configLogo').value.trim(),
    notificaciones: {
      smtpHost: document.getElementById('configSmtpHost').value.trim(),
      smtpPort: Number(document.getElementById('configSmtpPort').value) || 587,
      smtpUser: document.getElementById('configSmtpUser').value.trim(),
      smtpPass: document.getElementById('configSmtpPass').value.trim(),
      remitente: document.getElementById('configEmailSender').value.trim()
    }
  };
  localStorage.setItem(STORAGE_KEYS.configuracion, JSON.stringify(config));
  showToast('Configuración guardada');
}

function initConfiguracionModule() {
  if (!document.getElementById('configuracion')) return;
  loadSettings();
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  document.getElementById('exportBackupBtn').addEventListener('click', exportBackup);
  document.getElementById('importBackupFile').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      await importBackup(file);
      showToast('Respaldo importado con éxito');
      loadSettings();
      renderUsers();
      renderPlantillas();
      renderReports();
      renderProyectos();
      buildDashboardCards();
      buildRecentReports();
      renderReportFilters();
    } catch (error) {
      showToast('Error al importar respaldo', 'danger');
    }
  });
}

document.addEventListener('DOMContentLoaded', initConfiguracionModule);
