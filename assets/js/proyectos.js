function renderProyectos(filter = '') {
  const tbody = document.querySelector('#proyectosTable tbody');
  if (!tbody) return;
  const proyectos = getData(STORAGE_KEYS.proyectos);
  const filtered = proyectos.filter((item) => [item.nombre, item.cliente, item.ubicacion, item.responsable, item.estado].some((value) => value.toLowerCase().includes(filter.toLowerCase())));
  tbody.innerHTML = filtered.map((proyecto) => `
    <tr class="project-row" style="cursor: pointer;" onclick="openInformesForProject('${proyecto.id}')" title="Ver informes de este proyecto">
      <td>${proyecto.nombre}</td>
      <td>${proyecto.cliente}</td>
      <td>${proyecto.ubicacion}</td>
      <td>${proyecto.estado}</td>
      <td>${proyecto.responsable}</td>
      <td onclick="event.stopPropagation()">
        <button class="btn btn-sm btn-outline-primary me-1" onclick="editProyecto('${proyecto.id}')">Editar</button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteProyecto('${proyecto.id}')">Eliminar</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="6" class="text-muted">No se encontraron proyectos.</td></tr>';
}

function openProyectoModal(proyecto = null) {
  const modalHtml = `
    <div class="modal fade" id="proyectoModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${proyecto ? 'Editar' : 'Crear'} proyecto</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <form id="proyectoForm" class="needs-validation" novalidate>
              <div class="row g-3">
                <div class="col-md-6"><label class="form-label">Nombre</label><input id="proyectoNombre" class="form-control" required value="${proyecto?.nombre || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Cliente</label><input id="proyectoCliente" class="form-control" required value="${proyecto?.cliente || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Ubicación</label><input id="proyectoUbicacion" class="form-control" required value="${proyecto?.ubicacion || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Responsable</label><input id="proyectoResponsable" class="form-control" required value="${proyecto?.responsable || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Fecha inicio</label><input id="proyectoFechaInicio" type="date" class="form-control" required value="${proyecto?.fechaInicio || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Fecha fin</label><input id="proyectoFechaFin" type="date" class="form-control" required value="${proyecto?.fechaFin || ''}"/></div>
                <div class="col-12"><label class="form-label">Descripción</label><textarea id="proyectoDescripcion" class="form-control" rows="3">${proyecto?.descripcion || ''}</textarea></div>
                <div class="col-md-6"><label class="form-label">Estado</label><select id="proyectoEstado" class="form-select"><option value="Activo" ${proyecto?.estado === 'Activo' ? 'selected' : ''}>Activo</option><option value="Suspendido" ${proyecto?.estado === 'Suspendido' ? 'selected' : ''}>Suspendido</option><option value="Cerrado" ${proyecto?.estado === 'Cerrado' ? 'selected' : ''}>Cerrado</option></select></div>
              </div>
            </form>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="saveProyectoBtn">Guardar proyecto</button></div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modal = new bootstrap.Modal(modalContainer.querySelector('#proyectoModal'));
  modal.show();

  modalContainer.querySelector('#saveProyectoBtn').addEventListener('click', () => {
    const form = modalContainer.querySelector('#proyectoForm');
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    const newProyecto = {
      id: proyecto?.id || `proyecto-${Date.now()}`,
      nombre: modalContainer.querySelector('#proyectoNombre').value.trim(),
      descripcion: modalContainer.querySelector('#proyectoDescripcion').value.trim(),
      cliente: modalContainer.querySelector('#proyectoCliente').value.trim(),
      ubicacion: modalContainer.querySelector('#proyectoUbicacion').value.trim(),
      fechaInicio: modalContainer.querySelector('#proyectoFechaInicio').value,
      fechaFin: modalContainer.querySelector('#proyectoFechaFin').value,
      estado: modalContainer.querySelector('#proyectoEstado').value,
      responsable: modalContainer.querySelector('#proyectoResponsable').value.trim()
    };
    const proyectos = getData(STORAGE_KEYS.proyectos);
    if (proyecto) {
      const index = proyectos.findIndex((item) => item.id === proyecto.id);
      proyectos[index] = newProyecto;
    } else {
      proyectos.push(newProyecto);
    }
    saveData(STORAGE_KEYS.proyectos, proyectos);
    modal.hide();
    modalContainer.remove();
    showToast('Proyecto guardado');
    renderProyectos(document.getElementById('searchProyectos')?.value || '');
  });
  modalContainer.querySelector('#proyectoModal').addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function editProyecto(id) {
  const proyectos = getData(STORAGE_KEYS.proyectos);
  const proyecto = proyectos.find((item) => item.id === id);
  openProyectoModal(proyecto);
}

function deleteProyecto(id) {
  if (!confirm('¿Eliminar este proyecto?')) return;
  const proyectos = getData(STORAGE_KEYS.proyectos).filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.proyectos, proyectos);
  showToast('Proyecto eliminado', 'warning');
  renderProyectos(document.getElementById('searchProyectos')?.value || '');
}

function initProyectosModule() {
  if (!document.getElementById('proyectos')) return;
  renderProyectos();
  document.getElementById('openProyectoForm').addEventListener('click', () => openProyectoModal());
  document.getElementById('searchProyectos').addEventListener('input', (event) => renderProyectos(event.target.value));
}

function openInformesForProject(projectId) {
  if (typeof switchSection === 'function') {
    switchSection('informes');
  } else {
    const link = document.querySelector('[data-target="informes"]');
    if (link) link.click();
  }
  const search = document.getElementById('searchReports');
  const statusFilter = document.getElementById('filterReportStatus');
  const templateFilter = document.getElementById('filterReportTemplate');
  const projectFilter = document.getElementById('filterReportProject');
  if (search) search.value = '';
  if (statusFilter) statusFilter.value = 'all';
  if (templateFilter) templateFilter.value = 'all';
  if (projectFilter) {
    projectFilter.value = projectId;
    projectFilter.dispatchEvent(new Event('change'));
  } else if (typeof renderReports === 'function') {
    renderReports('', 'all', 'all', projectId);
  }
}

document.addEventListener('DOMContentLoaded', initProyectosModule);
