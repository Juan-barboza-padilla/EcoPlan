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
          <p class="small mb-2"><strong>Rol asignado:</strong> ${plantilla.rolAsignado ? plantilla.rolAsignado : '<em class="text-muted">Sin asignar</em>'}</p>
          <div class="d-flex flex-wrap gap-2">
            <button class="btn btn-sm btn-outline-primary" onclick="editPlantilla('${plantilla.id}')">Editar</button>
            <button class="btn btn-sm btn-outline-secondary" onclick="duplicatePlantilla('${plantilla.id}')">Duplicar</button>
            <button class="btn btn-sm btn-outline-success" onclick="exportPlantilla('${plantilla.id}')">Word</button>
            <button class="btn btn-sm btn-outline-danger" onclick="deletePlantilla('${plantilla.id}')">Eliminar</button>
          </div>
        </div>
      </div>
    </div>`).join('') || '<div class="col-12"><div class="card p-4 text-muted">No hay plantillas para mostrar.</div></div>';
}

function openPlantillaModal(plantilla = null) {
  const projects = getData(STORAGE_KEYS.proyectos);
  const sections = plantilla?.secciones || [{ id: `sec-${Date.now()}`, tipo: 'texto', titulo: 'Introducción' }];
  const portada = plantilla?.portada || {};
  const portadaState = {
    logoData: portada.logoData || '',
    logoAncho: Number(portada.logoAncho) > 0 ? Number(portada.logoAncho) : 150,
    logoAlto: Number(portada.logoAlto) > 0 ? Number(portada.logoAlto) : 150,
    imagenPrincipalData: portada.imagenPrincipalData || '',
    imagenPrincipalAncho: Number(portada.imagenPrincipalAncho) > 0 ? Number(portada.imagenPrincipalAncho) : 500,
    imagenPrincipalAlto: Number(portada.imagenPrincipalAlto) > 0 ? Number(portada.imagenPrincipalAlto) : 300,
    cliente: portada.cliente || '',
    autor: portada.autor || '',
    institucion: portada.institucion || '',
    textoLibre: portada.textoLibre || ''
  };
  const selectedProjects = plantilla?.proyectos || [];
  const portadaPickerHtml = (kind, label, data, w, h) => `
    <div class="col-md-6">
      <label class="form-label">${label}</label>
      <input type="file" accept="image/*" class="form-control mb-2" data-portada-file="${kind}" />
      <div class="row g-2 mb-2">
        <div class="col-6"><label class="form-label small mb-0">Ancho (px)</label><input type="number" min="20" max="2000" class="form-control form-control-sm" data-portada-field="${kind}Ancho" value="${w}" /></div>
        <div class="col-6"><label class="form-label small mb-0">Alto (px)</label><input type="number" min="20" max="2000" class="form-control form-control-sm" data-portada-field="${kind}Alto" value="${h}" /></div>
      </div>
      <div class="border rounded p-2 d-flex align-items-center justify-content-center" style="min-height: 120px; max-height: 240px; overflow: auto; background:#f8f9fa;" data-portada-preview-wrap="${kind}">
        ${data
          ? `<img data-portada-preview="${kind}" src="${data}" style="width:${w}px;height:${h}px;max-width:none;object-fit:contain;" />`
          : `<span class="text-muted small" data-portada-empty="${kind}">Sin imagen cargada</span>`}
      </div>
      <button type="button" class="btn btn-sm btn-outline-danger mt-2 ${data ? '' : 'd-none'}" data-portada-clear="${kind}">Quitar imagen</button>
    </div>`;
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
                <div class="col-md-6"><label class="form-label">Rol asignado para llenar el informe</label>
                  <select id="plantillaRolAsignado" class="form-select">
                    <option value="">Sin asignar (solo administrador)</option>
                    ${getData(STORAGE_KEYS.roles).map((role) => `<option value="${role.nombre}" ${plantilla?.rolAsignado === role.nombre ? 'selected' : ''}>${role.nombre}${role.descripcion ? ' — ' + role.descripcion : ''}</option>`).join('')}
                  </select>
                  <small class="text-muted">Cualquier usuario con este rol podrá ver y editar los informes generados desde esta plantilla.</small>
                </div>
              </div>
              <div class="card p-3 mb-3">
                <div class="row g-3">
                  <div class="col-md-12"><label class="form-label">Proyectos vinculados</label><select id="plantillaProyectos" class="form-select" multiple>${projects.map((project) => `<option value="${project.id}" ${selectedProjects.includes(project.id) ? 'selected' : ''}>${project.nombre}</option>`).join('')}</select></div>
                  ${portadaPickerHtml('logo', 'Logo de portada', portadaState.logoData, portadaState.logoAncho, portadaState.logoAlto)}
                  ${portadaPickerHtml('imagenPrincipal', 'Imagen principal de portada', portadaState.imagenPrincipalData, portadaState.imagenPrincipalAncho, portadaState.imagenPrincipalAlto)}
                  <div class="col-md-4"><label class="form-label">Cliente</label><input id="portadaCliente" class="form-control" value="${portadaState.cliente}" /></div>
                  <div class="col-md-4"><label class="form-label">Autor</label><input id="portadaAutor" class="form-control" value="${portadaState.autor}" /></div>
                  <div class="col-md-4"><label class="form-label">Institución</label><input id="portadaInstitucion" class="form-control" value="${portadaState.institucion}" /></div>
                  <div class="col-12"><label class="form-label">Texto libre de portada</label><textarea id="portadaTextoLibre" class="form-control" rows="3">${portadaState.textoLibre}</textarea></div>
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

  function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function renderPortadaPreview(kind) {
    const wrap = modalContainer.querySelector(`[data-portada-preview-wrap="${kind}"]`);
    const clearBtn = modalContainer.querySelector(`[data-portada-clear="${kind}"]`);
    if (!wrap) return;
    const data = portadaState[`${kind}Data`];
    const w = portadaState[`${kind}Ancho`];
    const h = portadaState[`${kind}Alto`];
    if (data) {
      wrap.innerHTML = `<img data-portada-preview="${kind}" src="${data}" style="width:${w}px;height:${h}px;max-width:none;object-fit:contain;" />`;
      if (clearBtn) clearBtn.classList.remove('d-none');
    } else {
      wrap.innerHTML = `<span class="text-muted small" data-portada-empty="${kind}">Sin imagen cargada</span>`;
      if (clearBtn) clearBtn.classList.add('d-none');
    }
  }

  modalContainer.addEventListener('change', async (event) => {
    const fileInput = event.target.closest('[data-portada-file]');
    if (!fileInput) return;
    const kind = fileInput.dataset.portadaFile;
    const file = fileInput.files?.[0];
    if (!file) return;
    portadaState[`${kind}Data`] = await readFileAsDataUrl(file);
    renderPortadaPreview(kind);
  });

  modalContainer.addEventListener('input', (event) => {
    const numberInput = event.target.closest('[data-portada-field]');
    if (!numberInput) return;
    const field = numberInput.dataset.portadaField;
    const value = Number(numberInput.value);
    if (!Number.isFinite(value) || value <= 0) return;
    portadaState[field] = value;
    const kind = field.replace(/(Ancho|Alto)$/, '');
    const img = modalContainer.querySelector(`[data-portada-preview="${kind}"]`);
    if (img) {
      if (field.endsWith('Ancho')) img.style.width = `${value}px`;
      if (field.endsWith('Alto')) img.style.height = `${value}px`;
    }
  });

  modalContainer.addEventListener('click', (event) => {
    const clearBtn = event.target.closest('[data-portada-clear]');
    if (!clearBtn) return;
    const kind = clearBtn.dataset.portadaClear;
    portadaState[`${kind}Data`] = '';
    const fileInput = modalContainer.querySelector(`[data-portada-file="${kind}"]`);
    if (fileInput) fileInput.value = '';
    renderPortadaPreview(kind);
  });

  function renderSectionList() {
    const list = modalContainer.querySelector('#sectionList');
    list.innerHTML = sections.map((sec, index) => `
      <div class="list-group-item d-flex justify-content-between align-items-center" data-id="${sec.id}">
        <div>
          <strong>${index + 1}. ${sec.titulo}</strong>
          <div class="text-muted small">Tipo: ${sec.tipo}${sec.tipo === 'tabla' ? ` · ${sec.cols || 3}x${sec.rows || 3}` : ''}</div>
        </div>
        <div class="d-flex gap-2">
          <button type="button" class="btn btn-sm btn-outline-secondary" data-action="edit">Editar</button>
          <button type="button" class="btn btn-sm btn-outline-danger" data-action="delete">Eliminar</button>
        </div>
      </div>`).join('');
    Sortable.create(list, { animation: 150, onEnd: () => {
      const ordered = Array.from(list.querySelectorAll('.list-group-item')).map((item) => sections.find((sec) => sec.id === item.dataset.id));
      sections.splice(0, sections.length, ...ordered);
    } });
  }

  function openSectionEditor(section = null) {
    const current = section ? { ...section } : { id: `sec-${Date.now()}`, tipo: 'texto', titulo: '', subtipo: 'texto', rows: 3, cols: 3, headers: [] };
    const sectionForm = `
      <div class="modal fade" id="sectionModal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${section ? 'Editar' : 'Agregar'} sección</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <div class="mb-3"><label class="form-label">Título</label><input id="sectionTitle" class="form-control" value="${current.titulo}" required /></div>
            <div class="mb-3"><label class="form-label">Tipo</label><select id="sectionType" class="form-select"><option value="texto">Texto enriquecido</option><option value="tabla">Tabla</option><option value="imagen">Imagen</option><option value="bibliografia">Bibliografía</option><option value="lista">Lista</option><option value="subtitulo">Subtítulo</option><option value="firma">Firma</option><option value="separador">Separador</option></select></div>
            <div id="tableOptions" class="border rounded p-3 mt-3" style="display: ${current.tipo === 'tabla' ? 'block' : 'none'};">
              <h6>Opciones de tabla</h6>
              <div class="row g-3">
                <div class="col-md-6"><label class="form-label">Columnas</label><input id="tableCols" type="number" min="1" class="form-control" value="${current.cols || 3}" /></div>
                <div class="col-md-6"><label class="form-label">Filas</label><input id="tableRows" type="number" min="1" class="form-control" value="${current.rows || 3}" /></div>
                <div class="col-12"><label class="form-label">Encabezados (separados por coma)</label><input id="tableHeaders" class="form-control" value="${(current.headers || []).join(', ')}" placeholder="Columna 1, Columna 2, ..." /></div>
              </div>
            </div>
            <div id="imageOptions" class="border rounded p-3 mt-3" style="display: ${current.tipo === 'imagen' ? 'block' : 'none'};">
              <h6>Opciones de imagen</h6>
              <div class="row g-3">
                <div class="col-md-6"><label class="form-label">Ancho por defecto (px)</label>
                  <input id="imageDefaultWidth" type="number" min="50" max="2000" class="form-control" value="${current.ancho || 400}" />
                </div>
                <div class="col-md-6"><label class="form-label">Alto por defecto (px)</label>
                  <input id="imageDefaultHeight" type="number" min="50" max="2000" class="form-control" value="${current.alto || 300}" />
                </div>
              </div>
              <small class="text-muted d-block mt-2">Cada imagen del informe podrá ajustar estas dimensiones y añadir un pie con descripción o URL.</small>
            </div>
            <div id="typoOptions" class="border rounded p-3 mt-3">
              <h6>Tipografía del contenido</h6>
              <div class="row g-3">
                <div class="col-md-6"><label class="form-label">Fuente</label>
                  <select id="typoFont" class="form-select">
                    ${['Arial','Helvetica','Times New Roman','Courier New','Verdana','Georgia','Calibri','Tahoma','Century Gothic']
                      .map((f) => `<option value="${f}" ${(current.tipografia?.fuente || 'Arial') === f ? 'selected' : ''}>${f}</option>`).join('')}
                  </select>
                </div>
                <div class="col-md-3"><label class="form-label">Tamaño (pt)</label>
                  <input id="typoSize" type="number" min="6" max="96" class="form-control" value="${current.tipografia?.tamano || 12}" />
                </div>
                <div class="col-md-3"><label class="form-label">Color</label>
                  <input id="typoColor" type="color" class="form-control form-control-color" value="${current.tipografia?.color || '#000000'}" />
                </div>
                <div class="col-12 d-flex gap-3 flex-wrap">
                  <div class="form-check"><input id="typoBold" type="checkbox" class="form-check-input" ${current.tipografia?.negrita ? 'checked' : ''}><label for="typoBold" class="form-check-label">Negrita</label></div>
                  <div class="form-check"><input id="typoItalic" type="checkbox" class="form-check-input" ${current.tipografia?.cursiva ? 'checked' : ''}><label for="typoItalic" class="form-check-label">Cursiva</label></div>
                  <div class="form-check"><input id="typoUnderline" type="checkbox" class="form-check-input" ${current.tipografia?.subrayado ? 'checked' : ''}><label for="typoUnderline" class="form-check-label">Subrayado</label></div>
                </div>
              </div>
              <small class="text-muted d-block mt-2">Se aplicará al texto que se escriba en esta sección del informe (vista, PDF y Word).</small>
            </div>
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

    function updateTableOptionsVisibility() {
      const type = sectionContainer.querySelector('#sectionType').value;
      sectionContainer.querySelector('#tableOptions').style.display = type === 'tabla' ? 'block' : 'none';
      const imgOpts = sectionContainer.querySelector('#imageOptions');
      if (imgOpts) imgOpts.style.display = type === 'imagen' ? 'block' : 'none';
      const typoOpts = sectionContainer.querySelector('#typoOptions');
      if (typoOpts) typoOpts.style.display = ['imagen', 'separador', 'firma'].includes(type) ? 'none' : 'block';
    }

    updateTableOptionsVisibility();
    sectionContainer.querySelector('#sectionType').addEventListener('change', updateTableOptionsVisibility);

    sectionContainer.querySelector('#saveSectionBtn').addEventListener('click', () => {
      const title = sectionContainer.querySelector('#sectionTitle').value.trim();
      const tipo = sectionContainer.querySelector('#sectionType').value;
      if (!title) return;
      current.titulo = title;
      current.tipo = tipo;
      if (tipo === 'tabla') {
        current.cols = Number(sectionContainer.querySelector('#tableCols').value) || 1;
        current.rows = Number(sectionContainer.querySelector('#tableRows').value) || 1;
        current.headers = sectionContainer.querySelector('#tableHeaders').value.split(',').map((h) => h.trim()).filter(Boolean);
      } else {
        delete current.cols;
        delete current.rows;
        delete current.headers;
      }
      if (tipo === 'imagen') {
        const w = Number(sectionContainer.querySelector('#imageDefaultWidth').value);
        const h = Number(sectionContainer.querySelector('#imageDefaultHeight').value);
        current.ancho = Number.isFinite(w) && w > 0 ? w : 400;
        current.alto = Number.isFinite(h) && h > 0 ? h : 300;
      } else {
        delete current.ancho;
        delete current.alto;
      }
      delete current.tamano;
      if (['imagen', 'separador', 'firma'].includes(tipo)) {
        delete current.tipografia;
      } else {
        current.tipografia = {
          fuente: sectionContainer.querySelector('#typoFont').value || 'Arial',
          tamano: Number(sectionContainer.querySelector('#typoSize').value) || 12,
          color: sectionContainer.querySelector('#typoColor').value || '#000000',
          negrita: sectionContainer.querySelector('#typoBold').checked,
          cursiva: sectionContainer.querySelector('#typoItalic').checked,
          subrayado: sectionContainer.querySelector('#typoUnderline').checked
        };
      }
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
      rolAsignado: modalContainer.querySelector('#plantillaRolAsignado').value,
      secciones: sections,
      proyectos: selectedOptions,
      portada: {
        logoData: portadaState.logoData || '',
        logoAncho: portadaState.logoAncho,
        logoAlto: portadaState.logoAlto,
        imagenPrincipalData: portadaState.imagenPrincipalData || '',
        imagenPrincipalAncho: portadaState.imagenPrincipalAncho,
        imagenPrincipalAlto: portadaState.imagenPrincipalAlto,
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

async function exportPlantilla(id) {
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((item) => item.id === id);
  if (!plantilla) return;
  if (typeof window.docx === 'undefined') {
    showToast('La librería de Word no está disponible', 'danger');
    return;
  }
  const docxLib = window.docx;
  const portadaInfo = plantilla.portada || {};
  const children = [
    new docxLib.Paragraph({ text: `Ejemplo de plantilla: ${plantilla.nombre}`, heading: docxLib.HeadingLevel.TITLE }),
    new docxLib.Paragraph({ text: plantilla.descripcion || 'Sin descripción', spacing: { after: 200 } }),
    new docxLib.Paragraph({ text: 'Portada', heading: docxLib.HeadingLevel.HEADING_2 }),
    new docxLib.Paragraph({ text: `Cliente: ${portadaInfo.cliente || 'N/A'}` }),
    new docxLib.Paragraph({ text: `Autor: ${portadaInfo.autor || 'N/A'}` }),
    new docxLib.Paragraph({ text: `Institución: ${portadaInfo.institucion || 'N/A'}` })
  ];

  const appendPortadaImage = (data, ancho, alto) => {
    if (!data) return;
    const match = data.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
    if (!match) return;
    const extension = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
    const base64 = match[2];
    const w = Number(ancho) > 0 ? Number(ancho) : 200;
    const h = Number(alto) > 0 ? Number(alto) : 200;
    children.push(new docxLib.Paragraph({
      children: [new docxLib.ImageRun({ data: base64, transformation: { width: w, height: h }, extension })]
    }));
  };
  appendPortadaImage(portadaInfo.logoData, portadaInfo.logoAncho, portadaInfo.logoAlto);
  appendPortadaImage(portadaInfo.imagenPrincipalData, portadaInfo.imagenPrincipalAncho, portadaInfo.imagenPrincipalAlto);
  children.push(new docxLib.Paragraph({ text: 'Secciones', heading: docxLib.HeadingLevel.HEADING_2 }));
  (plantilla.secciones || []).forEach((sec, index) => {
    children.push(new docxLib.Paragraph({ text: `${index + 1}. ${sec.titulo}`, heading: docxLib.HeadingLevel.HEADING_3 }));
    if (sec.tipo === 'tabla') {
      const headerRow = Array.isArray(sec.headers) && sec.headers.length ? sec.headers : [];
      const rowCount = sec.rows || 3;
      const colCount = sec.cols || Math.max(headerRow.length, 3);
      const rows = [];
      if (headerRow.length) {
        rows.push(new docxLib.TableRow({ children: headerRow.map((header) => new docxLib.TableCell({ children: [new docxLib.Paragraph({ text: String(header || ''), bold: true })] })) }));
      }
      for (let r = 0; r < rowCount; r += 1) {
        rows.push(new docxLib.TableRow({ children: Array.from({ length: colCount }).map(() => new docxLib.TableCell({ children: [new docxLib.Paragraph({ text: '' })] })) }));
      }
      children.push(new docxLib.Table({ rows, width: { size: 100, type: docxLib.WidthType.PERCENTAGE } }));
    } else {
      children.push(new docxLib.Paragraph({ text: `Tipo: ${sec.tipo}`, spacing: { after: 100 } }));
    }
  });
  const doc = new docxLib.Document({ sections: [{ properties: {}, children }] });
  try {
    let blob;
    if (docxLib.Packer && typeof docxLib.Packer.toBlob === 'function') {
      blob = await docxLib.Packer.toBlob(doc);
    } else {
      const packer = new docxLib.Packer();
      if (typeof packer.toBlob === 'function') {
        blob = await packer.toBlob(doc);
      } else {
        throw new Error('docx.Packer.toBlob no está disponible');
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${plantilla.nombre.replace(/[^a-z0-9]/gi, '_').toLowerCase() || plantilla.id}.docx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error generando Word de plantilla:', error);
    showToast('Error al generar Word de ejemplo', 'danger');
  }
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
