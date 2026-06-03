function renderPlantillas(filter = '') {
  const container = document.getElementById('templatesList');
  if (!container) return;
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const filtered = plantillas.filter((item) => [item.nombre, item.descripcion].some((field) => field.toLowerCase().includes(filter.toLowerCase())));
  container.innerHTML = filtered.map((plantilla) => `
    <div class="col-md-4">
      <div class="card shadow-sm h-100">
        <div class="card-body">
          <h5>${plantilla.nombre}</h5>
          <p class="text-muted">${plantilla.descripcion}</p>
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-sm btn-outline-primary" onclick="editPlantilla('${plantilla.id}')">Editar</button>
            <button class="btn btn-sm btn-outline-secondary" onclick="duplicatePlantilla('${plantilla.id}')">Duplicar</button>
            <button class="btn btn-sm btn-outline-success" onclick="exportPlantilla('${plantilla.id}')">Exportar</button>
            <button class="btn btn-sm btn-outline-danger" onclick="deletePlantilla('${plantilla.id}')">Eliminar</button>
          </div>
        </div>
      </div>
    </div>`).join('') || '<div class="col-12"><div class="card p-4 text-muted">No hay plantillas para mostrar.</div></div>';
}

function openPlantillaModal(plantilla = null) {
  const projects = getData(STORAGE_KEYS.proyectos);
  const sections = plantilla?.secciones || [{ id: `sec-${Date.now()}`, tipo: 'texto', titulo: 'Introducción' }];
  const portada = plantilla?.portada || { logoUrl: '', imagenPrincipalUrl: '', cliente: '', autor: '', institucion: '', textoLibre: '' };
  const selectedProjects = plantilla?.proyectos || [];
  const modalHtml = `
    <div class="modal fade" id="plantillaModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${plantilla ? 'Editar' : 'Crear'} plantilla</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <form id="plantillaForm" class="needs-validation" novalidate>
              <div class="row g-3 mb-4">
                <div class="col-md-6"><label class="form-label">Nombre</label><input id="plantillaNombre" class="form-control" required value="${plantilla?.nombre || ''}"/></div>
                <div class="col-md-6"><label class="form-label">Descripción</label><input id="plantillaDescripcion" class="form-control" required value="${plantilla?.descripcion || ''}"/></div>
              </div>
              <div class="card p-3 mb-3">
                <div class="row g-3">
                  <div class="col-md-6"><label class="form-label">Proyectos vinculados</label><select id="plantillaProyectos" class="form-select" multiple>${projects.map((project) => `<option value="${project.id}" ${selectedProjects.includes(project.id) ? 'selected' : ''}>${project.nombre}</option>`).join('')}</select></div>
                  <div class="col-md-6"><label class="form-label">Logo de portada</label><input id="portadaLogoUrl" class="form-control" value="${portada.logoUrl}" placeholder="assets/img/logo.svg"/></div>
                  <div class="col-md-12"><label class="form-label">Imagen principal de portada</label><input id="portadaImagenUrl" class="form-control" value="${portada.imagenPrincipalUrl}" placeholder="URL de imagen"/></div>
                  <div class="col-md-4"><label class="form-label">Cliente</label><input id="portadaCliente" class="form-control" value="${portada.cliente}" /></div>
                  <div class="col-md-4"><label class="form-label">Autor</label><input id="portadaAutor" class="form-control" value="${portada.autor}" /></div>
                  <div class="col-md-4"><label class="form-label">Institución</label><input id="portadaInstitucion" class="form-control" value="${portada.institucion}" /></div>
                  <div class="col-12"><label class="form-label">Texto libre de portada</label><textarea id="portadaTextoLibre" class="form-control" rows="3">${portada.textoLibre}</textarea></div>
                </div>
              </div>
              <div class="card p-3 mb-3">
                <div class="d-flex justify-content-between align-items-center mb-3"><h6>Secciones</h6><button type="button" class="btn btn-sm btn-outline-primary" id="addSectionBtn">Agregar sección</button></div>
                <div id="sectionList" class="list-group"></div>
              </div>
            </form>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="savePlantillaBtn">Guardar plantilla</button></div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modalElement = modalContainer.querySelector('#plantillaModal');
  const modal = new bootstrap.Modal(modalElement);
  modal.show();

  function renderSectionList() {
    const list = modalContainer.querySelector('#sectionList');
    list.innerHTML = sections.map((sec, index) => `
      <div class="list-group-item d-flex justify-content-between align-items-center" data-id="${sec.id}">
        <div>
          <strong>${index + 1}. ${sec.titulo}</strong>
          <div class="text-muted small">Tipo: ${sec.tipo}</div>
        </div>
        <div class="d-flex gap-2">
          <button class="btn btn-sm btn-outline-secondary" data-action="edit">Editar</button>
          <button class="btn btn-sm btn-outline-danger" data-action="delete">Eliminar</button>
        </div>
      </div>`).join('');
    Sortable.create(list, { animation: 150, onEnd: () => {
      const ordered = Array.from(list.querySelectorAll('.list-group-item')).map((item) => sections.find((sec) => sec.id === item.dataset.id));
      sections.splice(0, sections.length, ...ordered);
    } });
  }

  function openSectionEditor(section = null) {
    const current = section ? { ...section } : { id: `sec-${Date.now()}`, tipo: 'texto', titulo: '', subtipo: 'texto' };
    const sectionForm = `
      <div class="modal fade" id="sectionModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${section ? 'Editar' : 'Agregar'} sección</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <div class="mb-3"><label class="form-label">Título</label><input id="sectionTitle" class="form-control" value="${current.titulo}" required /></div>
            <div class="mb-3"><label class="form-label">Tipo</label><select id="sectionType" class="form-select"><option value="texto">Texto enriquecido</option><option value="tabla">Tabla</option><option value="imagen">Imagen</option><option value="bibliografia">Bibliografía</option><option value="lista">Lista</option><option value="subtitulo">Subtítulo</option><option value="firma">Firma</option><option value="separador">Separador</option></select></div>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="saveSectionBtn">Guardar sección</button></div>
        </div></div>
      </div>`;
    const sectionContainer = document.createElement('div');
    sectionContainer.innerHTML = sectionForm;
    document.body.appendChild(sectionContainer);
    const sectionModal = new bootstrap.Modal(sectionContainer.querySelector('#sectionModal'));
    sectionModal.show();
    sectionContainer.querySelector('#sectionType').value = current.tipo;
    sectionContainer.querySelector('#saveSectionBtn').addEventListener('click', () => {
      const title = sectionContainer.querySelector('#sectionTitle').value.trim();
      const tipo = sectionContainer.querySelector('#sectionType').value;
      if (!title) return;
      current.titulo = title;
      current.tipo = tipo;
      const index = sections.findIndex((item) => item.id === current.id);
      if (index >= 0) sections[index] = current;
      else sections.push(current);
      renderSectionList();
      sectionModal.hide();
      sectionContainer.remove();
    });
    sectionModal._element.addEventListener('hidden.bs.modal', () => sectionContainer.remove());
  }

  modalContainer.querySelector('#addSectionBtn').addEventListener('click', () => openSectionEditor());
  modalContainer.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]');
    if (!action) return;
    const item = action.closest('.list-group-item');
    const sectionId = item?.dataset.id;
    if (!sectionId) return;
    const targetSection = sections.find((sec) => sec.id === sectionId);
    if (action.dataset.action === 'edit') openSectionEditor(targetSection);
    if (action.dataset.action === 'delete') {
      sections.splice(sections.findIndex((sec) => sec.id === sectionId), 1);
      renderSectionList();
    }
  });

  renderSectionList();
  modalContainer.querySelector('#savePlantillaBtn').addEventListener('click', () => {
    const form = modalContainer.querySelector('#plantillaForm');
    if (!form.checkValidity() || sections.length === 0) {
      form.classList.add('was-validated');
      return;
    }
    const selectedOptions = Array.from(modalContainer.querySelectorAll('#plantillaProyectos option:checked')).map((option) => option.value);
    const plantillas = getData(STORAGE_KEYS.plantillas);
    const newTemplate = {
      id: plantilla?.id || `plantilla-${Date.now()}`,
      nombre: modalContainer.querySelector('#plantillaNombre').value.trim(),
      descripcion: modalContainer.querySelector('#plantillaDescripcion').value.trim(),
      secciones: sections,
      proyectos: selectedOptions,
      portada: {
        logoUrl: modalContainer.querySelector('#portadaLogoUrl').value.trim(),
        imagenPrincipalUrl: modalContainer.querySelector('#portadaImagenUrl').value.trim(),
        cliente: modalContainer.querySelector('#portadaCliente').value.trim(),
        autor: modalContainer.querySelector('#portadaAutor').value.trim(),
        institucion: modalContainer.querySelector('#portadaInstitucion').value.trim(),
        textoLibre: modalContainer.querySelector('#portadaTextoLibre').value.trim()
      }
    };
    if (plantilla) {
      const index = plantillas.findIndex((item) => item.id === plantilla.id);
      plantillas[index] = newTemplate;
    } else {
      plantillas.push(newTemplate);
    }
    saveData(STORAGE_KEYS.plantillas, plantillas);
    modal.hide();
    modalContainer.remove();
    showToast('Plantilla guardada');
    renderPlantillas(document.getElementById('searchTemplates')?.value || '');
  });
  modalElement.addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function editPlantilla(id) {
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((item) => item.id === id);
  openPlantillaModal(plantilla);
}

function duplicatePlantilla(id) {
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((item) => item.id === id);
  if (!plantilla) return;
  const copy = { ...plantilla, id: `plantilla-${Date.now()}`, nombre: `${plantilla.nombre} (copia)` };
  plantillas.push(copy);
  saveData(STORAGE_KEYS.plantillas, plantillas);
  showToast('Plantilla duplicada');
  renderPlantillas(document.getElementById('searchTemplates')?.value || '');
}

function exportPlantilla(id) {
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((item) => item.id === id);
  if (!plantilla) return;
  const blob = new Blob([JSON.stringify(plantilla, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${plantilla.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function deletePlantilla(id) {
  if (!confirm('¿Eliminar esta plantilla?')) return;
  const plantillas = getData(STORAGE_KEYS.plantillas).filter((item) => item.id !== id);
  saveData(STORAGE_KEYS.plantillas, plantillas);
  showToast('Plantilla eliminada', 'warning');
  renderPlantillas(document.getElementById('searchTemplates')?.value || '');
}

function handleTemplateImport(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const plantilla = JSON.parse(reader.result);
      const plantillas = getData(STORAGE_KEYS.plantillas);
      plantilla.id = plantilla.id || `plantilla-${Date.now()}`;
      plantillas.push(plantilla);
      saveData(STORAGE_KEYS.plantillas, plantillas);
      showToast('Plantilla importada');
      renderPlantillas(document.getElementById('searchTemplates')?.value || '');
    } catch {
      showToast('Error importando plantilla', 'danger');
    }
  };
  reader.readAsText(file);
}

function initPlantillasModule() {
  if (!document.getElementById('plantillas')) return;
  renderPlantillas();
  document.getElementById('openTemplateForm').addEventListener('click', () => openPlantillaModal());
  document.getElementById('searchTemplates').addEventListener('input', (event) => renderPlantillas(event.target.value));
  document.getElementById('importTemplateFile').addEventListener('change', handleTemplateImport);
}

document.addEventListener('DOMContentLoaded', initPlantillasModule);
