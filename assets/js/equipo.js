function getRoleOptions(selected = '') {
  const roles = getData(STORAGE_KEYS.roles);
  if (!roles.length) {
    return `
      <option value="admin" ${selected === 'admin' ? 'selected' : ''}>Administrador</option>
      <option value="editor" ${selected === 'editor' ? 'selected' : ''}>Editor</option>
    `;
  }
  return roles.map((role) => `<option value="${role.nombre}" ${role.nombre === selected ? 'selected' : ''}>${role.descripcion || role.nombre}</option>`).join('');
}

function populateRoleFilter() {
  const roleFilter = document.getElementById('filterUserRole');
  if (!roleFilter) return;
  const roles = getData(STORAGE_KEYS.roles);
  roleFilter.innerHTML = `<option value="all">Todos</option>${roles.map((role) => `<option value="${role.nombre}">${role.descripcion || role.nombre}</option>`).join('')}`;
}

function renderUsers(filter = '', role = 'all') {
  const tbody = document.querySelector('#usersTable tbody');
  if (!tbody) return;
  const usuarios = getData(STORAGE_KEYS.usuarios);
  const filtered = usuarios.filter((user) => {
    const matchesText = [user.nombre, user.email, user.usuario, user.rol].some((field) => field?.toLowerCase().includes(filter.toLowerCase()));
    const matchesRole = role === 'all' || user.rol === role;
    return matchesText && matchesRole;
  });
  tbody.innerHTML = filtered.map((user) => `
    <tr>
      <td>${user.nombre}</td>
      <td>${user.email || '-'}</td>
      <td>${user.usuario}</td>
      <td>${user.rol}</td>
      <td>${user.estado || 'activo'}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="editUsuario('${user.id}')">Editar</button>
        <button class="btn btn-sm btn-outline-secondary me-1" onclick="toggleUsuarioStatus('${user.id}')">${user.estado === 'desactivado' ? 'Activar' : 'Desactivar'}</button>
        <button class="btn btn-sm btn-outline-danger ms-1" onclick="deleteUser('${user.id}')">Eliminar</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="6" class="text-muted">No se encontraron usuarios.</td></tr>';
}

function openUserModal(usuario = null) {
  const modalHtml = `
    <div class="modal fade" id="userModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${usuario ? 'Editar' : 'Crear'} usuario</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <form id="userForm" class="needs-validation" novalidate>
              <div class="mb-3"><label class="form-label">Nombre</label><input id="userNombre" type="text" class="form-control" required value="${usuario?.nombre || ''}"/></div>
              <div class="mb-3"><label class="form-label">Email</label><input id="userEmail" type="email" class="form-control" required value="${usuario?.email || ''}" placeholder="usuario@dominio.com"/></div>
              <div class="mb-3"><label class="form-label">Usuario</label><input id="userUsername" type="text" class="form-control" required value="${usuario?.usuario || ''}"/></div>
              <div class="mb-3"><label class="form-label">Contraseña</label><input id="userPassword" type="password" class="form-control" ${usuario ? '' : 'required'} /></div>
              <div class="mb-3"><label class="form-label">Rol</label><select id="userRole" class="form-select">${getRoleOptions(usuario?.rol)}</select></div>
            </form>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="saveUserBtn">Guardar</button></div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modal = new bootstrap.Modal(modalContainer.querySelector('#userModal'));
  modal.show();
  modalContainer.querySelector('#saveUserBtn').addEventListener('click', () => {
    const form = modalContainer.querySelector('#userForm');
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    const usuarios = getData(STORAGE_KEYS.usuarios);
    const newUser = {
      id: usuario?.id || `usuario-${Date.now()}`,
      nombre: modalContainer.querySelector('#userNombre').value.trim(),
      email: modalContainer.querySelector('#userEmail').value.trim(),
      usuario: modalContainer.querySelector('#userUsername').value.trim(),
      password: modalContainer.querySelector('#userPassword').value.trim() || usuario?.password,
      rol: modalContainer.querySelector('#userRole').value,
      estado: usuario?.estado || 'activo'
    };
    const existingIndex = usuarios.findIndex((item) => item.id === newUser.id);
    if (existingIndex >= 0) usuarios[existingIndex] = newUser;
    else usuarios.push(newUser);
    saveData(STORAGE_KEYS.usuarios, usuarios);
    showToast(`Usuario ${usuario ? 'actualizado' : 'creado'}`);
    renderUsers(document.getElementById('searchUsers')?.value || '', document.getElementById('filterUserRole')?.value || 'all');
    modal.hide();
    modalContainer.remove();
  });
  modalContainer.querySelector('#userModal').addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

const MENU_PERMISSIONS = [
  { key: 'accederDashboard', label: 'Dashboard', icon: '📊' },
  { key: 'accederProyectos', label: 'Proyectos', icon: '🗂️' },
  { key: 'accederPlantillas', label: 'Plantillas', icon: '📄' },
  { key: 'accederInformes', label: 'Informes', icon: '📝' },
  { key: 'accederEquipo', label: 'Equipo', icon: '👥' },
  { key: 'accederConfiguracion', label: 'Configuración', icon: '⚙️' }
];

function formatRolePermissions(permisos = {}) {
  const granted = MENU_PERMISSIONS.filter((p) => permisos[p.key]);
  if (!granted.length) return 'Sin acceso';
  return granted.map((p) => `${p.icon} ${p.label}`).join(', ');
}

function renderRoles() {
  const tbody = document.querySelector('#rolesTable tbody');
  if (!tbody) return;
  const roles = getData(STORAGE_KEYS.roles);
  tbody.innerHTML = roles.map((role) => `
    <tr>
      <td>${role.nombre}</td>
      <td>${role.descripcion || '-'}</td>
      <td>${formatRolePermissions(role.permisos)}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="editRole('${role.nombre}')">Editar</button>
        <button class="btn btn-sm btn-outline-danger ms-1" onclick="deleteRole('${role.nombre}')">Eliminar</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="4" class="text-muted">No hay roles definidos.</td></tr>';
}

function openRoleModal(role = null) {
  const permisos = role?.permisos || {};
  const checksHtml = MENU_PERMISSIONS.map((perm) => `
    <div class="form-check">
      <input class="form-check-input" type="checkbox" id="perm-${perm.key}" data-perm-key="${perm.key}" ${permisos[perm.key] ? 'checked' : ''}>
      <label class="form-check-label" for="perm-${perm.key}">${perm.icon} ${perm.label}</label>
    </div>`).join('');
  const modalHtml = `
    <div class="modal fade" id="roleModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${role ? 'Editar' : 'Crear'} rol</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <form id="roleForm" class="needs-validation" novalidate>
              <div class="mb-3"><label class="form-label">Nombre del rol</label><input id="roleNombre" type="text" class="form-control" required value="${role?.nombre || ''}" ${role ? 'readonly' : ''} /></div>
              <div class="mb-3"><label class="form-label">Descripción</label><input id="roleDescripcion" type="text" class="form-control" value="${role?.descripcion || ''}" /></div>
              <div class="mb-3"><label class="form-label">Acceso a módulos del menú</label>
                ${checksHtml}
              </div>
            </form>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="saveRoleBtn">Guardar rol</button></div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modal = new bootstrap.Modal(modalContainer.querySelector('#roleModal'));
  modal.show();
  modalContainer.querySelector('#saveRoleBtn').addEventListener('click', () => {
    const form = modalContainer.querySelector('#roleForm');
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    const roles = getData(STORAGE_KEYS.roles);
    const permisosObj = {};
    MENU_PERMISSIONS.forEach((perm) => {
      permisosObj[perm.key] = modalContainer.querySelector(`#perm-${perm.key}`).checked;
    });
    const newRole = {
      nombre: modalContainer.querySelector('#roleNombre').value.trim(),
      descripcion: modalContainer.querySelector('#roleDescripcion').value.trim(),
      permisos: permisosObj
    };
    const existingIndex = roles.findIndex((item) => item.nombre === newRole.nombre);
    if (existingIndex >= 0) roles[existingIndex] = newRole;
    else roles.push(newRole);
    saveData(STORAGE_KEYS.roles, roles);
    populateRoleFilter();
    showToast(`Rol ${role ? 'actualizado' : 'creado'}`);
    renderRoles();
    modal.hide();
    modalContainer.remove();
  });
  modalContainer.querySelector('#roleModal').addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function editRole(nombre) {
  const roles = getData(STORAGE_KEYS.roles);
  const role = roles.find((item) => item.nombre === nombre);
  if (role) openRoleModal(role);
}

function editUsuario(id) {
  const usuarios = getData(STORAGE_KEYS.usuarios);
  const usuario = usuarios.find((u) => String(u.id) === String(id));
  if (usuario) openUserModal(usuario);
}

function toggleUsuarioStatus(id) {
  const usuarios = getData(STORAGE_KEYS.usuarios);
  const index = usuarios.findIndex((u) => String(u.id) === String(id));
  if (index === -1) return;
  usuarios[index].estado = usuarios[index].estado === 'desactivado' ? 'activo' : 'desactivado';
  saveData(STORAGE_KEYS.usuarios, usuarios);
  renderUsers(document.getElementById('searchUsers')?.value || '', document.getElementById('filterUserRole')?.value || 'all');
}

function deleteUser(id) {
  const confirmed = confirm('¿Confirmar eliminación del usuario? Esta acción no se puede deshacer.');
  if (!confirmed) return;
  const usuarios = getData(STORAGE_KEYS.usuarios);
  const index = usuarios.findIndex((u) => String(u.id) === String(id));
  if (index === -1) { showToast('Usuario no encontrado', 'warning'); return; }
  usuarios.splice(index,1);
  saveData(STORAGE_KEYS.usuarios, usuarios);
  showToast('Usuario eliminado', 'success');
  renderUsers(document.getElementById('searchUsers')?.value || '', document.getElementById('filterUserRole')?.value || 'all');
}

function deleteRole(nombre) {
  const confirmed = confirm('¿Confirmar eliminación del rol? Los usuarios con este rol quedarán sin rol.');
  if (!confirmed) return;
  const roles = getData(STORAGE_KEYS.roles);
  const index = roles.findIndex((r) => r.nombre === nombre);
  if (index === -1) { showToast('Rol no encontrado', 'warning'); return; }
  roles.splice(index,1);
  saveData(STORAGE_KEYS.roles, roles);
  // Actualizar usuarios que tenían este rol
  const usuarios = getData(STORAGE_KEYS.usuarios).map((u) => (u.rol === nombre ? { ...u, rol: '' } : u));
  saveData(STORAGE_KEYS.usuarios, usuarios);
  populateRoleFilter();
  renderRoles();
  renderUsers(document.getElementById('searchUsers')?.value || '', document.getElementById('filterUserRole')?.value || 'all');
  showToast('Rol eliminado', 'success');
}

function initEquipoModule() {
  if (!document.getElementById('equipo')) return;
  populateRoleFilter();
  renderUsers();
  renderRoles();
  document.getElementById('openUserForm').addEventListener('click', () => openUserModal());
  document.getElementById('openRoleForm').addEventListener('click', () => openRoleModal());
  document.getElementById('searchUsers').addEventListener('input', (event) => renderUsers(event.target.value, document.getElementById('filterUserRole')?.value || 'all'));
  document.getElementById('filterUserRole').addEventListener('change', () => renderUsers(document.getElementById('searchUsers').value, document.getElementById('filterUserRole').value));
}

document.addEventListener('DOMContentLoaded', initEquipoModule);
