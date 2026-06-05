const STORAGE_KEYS = {
  usuarios: 'usuarios',
  plantillas: 'plantillas',
  informes: 'informes',
  proyectos: 'proyectos',
  roles: 'roles',
  notificaciones: 'notificaciones',
  configuracion: 'configuracion',
  session: 'sessionUser'
};

const defaultConfig = {
  nombreSistema: 'Ecoplan',
  logo: 'assets/img/logo.svg',
  colorPrimario: '#0d6efd',
  notificaciones: {
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpPass: '',
    remitente: ''
  }
};

const sampleData = {
  usuarios: [
    { id: 1, nombre: 'Administrador', email: 'admin@ecoplan.local', usuario: 'admin', password: 'admin123', rol: 'admin', estado: 'activo' },
    { id: 2, nombre: 'Usuario', email: 'usuario@ecoplan.local', usuario: 'usuario', password: 'usuario123', rol: 'editor', estado: 'activo' }
  ],
  proyectos: [
    { id: 'proyecto-1', nombre: 'Proyecto Central', descripcion: 'Proyecto principal de infraestructura', cliente: 'Cliente A', ubicacion: 'Zona Centro', fechaInicio: '2026-06-01', fechaFin: '2026-12-31', estado: 'Activo', responsable: 'Coordinador A' },
    { id: 'proyecto-2', nombre: 'Proyecto Norte', descripcion: 'Proyecto de supervisión ambiental', cliente: 'Cliente B', ubicacion: 'Zona Norte', fechaInicio: '2026-03-15', fechaFin: '2026-10-15', estado: 'Activo', responsable: 'Coordinador B' }
  ],
  roles: [
    { nombre: 'admin', descripcion: 'Administrador', permisos: { accederDashboard: true, accederProyectos: true, accederPlantillas: true, accederInformes: true, accederEquipo: true, accederConfiguracion: true } },
    { nombre: 'editor', descripcion: 'Editor', permisos: { accederDashboard: true, accederProyectos: true, accederPlantillas: true, accederInformes: true, accederEquipo: false, accederConfiguracion: false } }
  ],
  plantillas: [
    {
      id: 'plantilla-001',
      nombre: 'Informe Ambiental',
      descripcion: 'Plantilla para informes ambientales',
      proyectos: ['proyecto-1', 'proyecto-2'],
      portada: { logoData: '', logoAncho: 150, logoAlto: 150, imagenPrincipalData: '', imagenPrincipalAncho: 500, imagenPrincipalAlto: 300, cliente: '', autor: '', institucion: '', textoLibre: '' },
      secciones: [
        { id: 'sec1', tipo: 'texto', titulo: 'Introducción' },
        { id: 'sec2', tipo: 'tabla', titulo: 'Resultados' },
        { id: 'sec3', tipo: 'imagen', titulo: 'Evidencias' },
        { id: 'sec4', tipo: 'bibliografia', titulo: 'Bibliografía' }
      ]
    }
  ]
};

async function fetchJson(path) {
  try {
    const response = await fetch(path);
    if (response.ok) return response.json();
  } catch (error) {
    // Ignorar error para uso local sin servidor
  }
  if (path.includes('usuarios.json')) return sampleData.usuarios;
  if (path.includes('proyectos.json')) return sampleData.proyectos;
  if (path.includes('roles.json')) return sampleData.roles;
  if (path.includes('plantillas.json')) return sampleData.plantillas;
  return [];
}

async function ensureInitialData() {
  if (!localStorage.getItem(STORAGE_KEYS.usuarios)) {
    const usuarios = await fetchJson('data/usuarios.json');
    localStorage.setItem(STORAGE_KEYS.usuarios, JSON.stringify(usuarios));
  }
  if (!localStorage.getItem(STORAGE_KEYS.proyectos)) {
    const proyectos = await fetchJson('data/proyectos.json');
    localStorage.setItem(STORAGE_KEYS.proyectos, JSON.stringify(proyectos));
  }
  if (!localStorage.getItem(STORAGE_KEYS.roles)) {
    const roles = await fetchJson('data/roles.json');
    localStorage.setItem(STORAGE_KEYS.roles, JSON.stringify(roles));
  }
  if (!localStorage.getItem(STORAGE_KEYS.plantillas)) {
    const plantillas = await fetchJson('data/plantillas.json').catch(() => []);
    localStorage.setItem(STORAGE_KEYS.plantillas, JSON.stringify(plantillas));
  }
  if (!localStorage.getItem(STORAGE_KEYS.informes)) {
    localStorage.setItem(STORAGE_KEYS.informes, JSON.stringify([]));
  }
  if (!localStorage.getItem(STORAGE_KEYS.notificaciones)) {
    localStorage.setItem(STORAGE_KEYS.notificaciones, JSON.stringify([]));
  }
  if (!localStorage.getItem(STORAGE_KEYS.configuracion)) {
    localStorage.setItem(STORAGE_KEYS.configuracion, JSON.stringify(defaultConfig));
  }
}

function getData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function getSession() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.session));
}

function setSession(user) {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.session);
}

function exportBackup() {
  const backup = {
    usuarios: getData(STORAGE_KEYS.usuarios),
    plantillas: getData(STORAGE_KEYS.plantillas),
    informes: getData(STORAGE_KEYS.informes),
    proyectos: getData(STORAGE_KEYS.proyectos),
    roles: getData(STORAGE_KEYS.roles),
    notificaciones: getData(STORAGE_KEYS.notificaciones),
    configuracion: JSON.parse(localStorage.getItem(STORAGE_KEYS.configuracion) || '{}')
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ecoplan-respaldo.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function importBackup(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (data.usuarios && data.plantillas && data.informes && data.proyectos && data.roles) {
          saveData(STORAGE_KEYS.usuarios, data.usuarios);
          saveData(STORAGE_KEYS.plantillas, data.plantillas);
          saveData(STORAGE_KEYS.informes, data.informes);
          saveData(STORAGE_KEYS.proyectos, data.proyectos);
          saveData(STORAGE_KEYS.roles, data.roles);
          saveData(STORAGE_KEYS.notificaciones, data.notificaciones || []);
          localStorage.setItem(STORAGE_KEYS.configuracion, JSON.stringify(data.configuracion || defaultConfig));
          resolve();
        } else {
          reject(new Error('Archivo de respaldo inválido'));
        }
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast align-items-center text-bg-${type} border-0`;
  toast.role = 'alert';
  toast.innerHTML = `<div class="d-flex"><div class="toast-body">${message}</div><button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
  container.appendChild(toast);
  const bsToast = new bootstrap.Toast(toast, { delay: 3200 });
  bsToast.show();
  toast.addEventListener('hidden.bs.toast', () => toast.remove());
}
