function getTemplateOptions() {
  return getData(STORAGE_KEYS.plantillas).map((plantilla) => `<option value="${plantilla.id}">${plantilla.nombre}</option>`).join('');
}

function typographyStyle(tipografia) {
  if (!tipografia) return '';
  const parts = [];
  if (tipografia.fuente) parts.push(`font-family: ${tipografia.fuente}, sans-serif`);
  if (tipografia.tamano) parts.push(`font-size: ${tipografia.tamano}pt`);
  if (tipografia.color) parts.push(`color: ${tipografia.color}`);
  if (tipografia.negrita) parts.push('font-weight: bold');
  if (tipografia.cursiva) parts.push('font-style: italic');
  if (tipografia.subrayado) parts.push('text-decoration: underline');
  return parts.join('; ');
}

function getProjectOptions(selected = '') {
  return getData(STORAGE_KEYS.proyectos).map((project) => `<option value="${project.id}" ${project.id === selected ? 'selected' : ''}>${project.nombre}</option>`).join('');
}

function getRoleOptions(selected = '') {
  const roles = getData(STORAGE_KEYS.roles);
  return `<option value="">No notificar</option>${roles.map((role) => `<option value="${role.nombre}" ${role.nombre === selected ? 'selected' : ''}>${role.descripcion || role.nombre}</option>`).join('')}`;
}

function ensureDocxLibrary() {
  return new Promise((resolve, reject) => {
    if (typeof window.docx !== 'undefined' && window.docx) {
      console.log('✓ docx disponible');
      resolve(window.docx);
      return;
    }
    // Polling en caso de que todavía esté cargando
    let attempts = 0;
    const maxAttempts = 40; // 40 * 100ms = 4 segundos
    const pollInterval = setInterval(() => {
      attempts++;
      if (typeof window.docx !== 'undefined' && window.docx) {
        clearInterval(pollInterval);
        console.log('✓ docx cargada tras polling');
        resolve(window.docx);
        return;
      }
      if (attempts >= maxAttempts) {
        clearInterval(pollInterval);
        console.error('✗ Timeout: docx no se cargó');
        reject(new Error('La librería docx no está disponible'));
      }
    }, 100);
  });
}


function sendNotificationsToRole(roleName, report) {
  if (!roleName) return;
  const recipients = getData(STORAGE_KEYS.usuarios).filter((user) => user.rol === roleName && user.estado !== 'desactivado' && user.email);
  if (!recipients.length) {
    showToast(`No se encontraron usuarios activos con el rol ${roleName}`, 'warning');
    return;
  }
  const emails = recipients.map((user) => user.email).join(', ');
  const notifications = getData(STORAGE_KEYS.notificaciones) || [];
  notifications.push({
    id: `notificacion-${Date.now()}`,
    rol: roleName,
    informeId: report.id,
    informeNombre: report.nombre,
    destinatarios: recipients.map((user) => ({ nombre: user.nombre, email: user.email })),
    fecha: new Date().toISOString()
  });
  saveData(STORAGE_KEYS.notificaciones, notifications);
  showToast(`Notificación enviada a ${recipients.length} usuario(s) del rol ${roleName}`);
}

function renderReportFilters() {
  const templateSelect = document.getElementById('filterReportTemplate');
  const projectSelect = document.getElementById('filterReportProject');
  if (templateSelect) templateSelect.innerHTML = `<option value="all">Todas</option>${getTemplateOptions()}`;
  if (projectSelect) projectSelect.innerHTML = `<option value="all">Todos</option>${getData(STORAGE_KEYS.proyectos).map((project) => `<option value="${project.id}">${project.nombre}</option>`).join('')}`;
}

function isAdminSession() {
  const session = getSession();
  return !!(session && session.rol === 'admin');
}

function getTemplateRole(plantillaId) {
  if (!plantillaId) return '';
  const plantilla = getData(STORAGE_KEYS.plantillas).find((p) => p.id === plantillaId);
  return plantilla?.rolAsignado || '';
}

function canAccessReport(informe) {
  if (!informe) return false;
  if (isAdminSession()) return true;
  const session = getSession();
  if (!session) return false;
  const templateRole = getTemplateRole(informe.plantillaId);
  return !!templateRole && templateRole === session.rol;
}

function getVisibleReports() {
  const informes = getData(STORAGE_KEYS.informes);
  if (isAdminSession()) return informes;
  const session = getSession();
  if (!session) return [];
  return informes.filter((informe) => {
    const templateRole = getTemplateRole(informe.plantillaId);
    return !!templateRole && templateRole === session.rol;
  });
}

function renderReports(filter = '', status = 'all', templateId = 'all', projectId = 'all') {
  const tbody = document.querySelector('#reportsTable tbody');
  if (!tbody) return;
  const informes = getVisibleReports();
  const filtered = informes.filter((item) => {
    const matchesText = [item.nombre, item.plantillaNombre, item.estado, item.proyectoNombre].some((field) => field?.toLowerCase().includes(filter.toLowerCase()));
    const matchesStatus = status === 'all' || item.estado === status;
    const matchesTemplate = templateId === 'all' || item.plantillaId === templateId;
    const matchesProject = projectId === 'all' || item.proyectoId === projectId;
    return matchesText && matchesStatus && matchesTemplate && matchesProject;
  });
  tbody.innerHTML = filtered.map((informe) => `
    <tr>
      <td>${informe.nombre}</td>
      <td>${informe.plantillaNombre || 'Sin plantilla'}</td>
      <td>${informe.proyectoNombre || 'Sin proyecto'}</td>
      <td>${informe.estado}</td>
      <td>${new Date(informe.creacion).toLocaleDateString()}</td>
      <td>${new Date(informe.actualizado || informe.creacion).toLocaleDateString()}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="viewInforme('${informe.id}')">Ver</button>
        <button class="btn btn-sm btn-outline-secondary me-1" onclick="editInforme('${informe.id}')">Editar</button>
        <button class="btn btn-sm btn-outline-danger me-1" onclick="deleteReport('${informe.id}')">Eliminar</button>
        <button class="btn btn-sm btn-outline-warning me-1" onclick="generateReportPdf('${informe.id}')">PDF</button>
        <button class="btn btn-sm btn-outline-info" onclick="generateReportDocx('${informe.id}')">Word</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="7" class="text-muted">No hay informes que coincidan.</td></tr>';
}

function createDynamicField(name, value = '', type = 'text', styleAttr = '') {
  const style = styleAttr ? ` style="${styleAttr}"` : '';
  if (type === 'textarea') return `<textarea class="form-control" name="${name}"${style}>${value}</textarea>`;
  if (type === 'number') return `<input type="number" class="form-control" name="${name}" value="${value}"${style} />`;
  if (type === 'date') return `<input type="date" class="form-control" name="${name}" value="${value}"${style} />`;
  return `<input type="text" class="form-control" name="${name}" value="${value}"${style} />`;
}

function parseTableContent(value, section = {}) {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
      return { headers: [], rows: parsed };
    }
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.rows)) {
      return { headers: Array.isArray(parsed.headers) ? parsed.headers : [], rows: parsed.rows };
    }
  } catch {
    // ignore invalid JSON
  }
  const cols = section.cols || 3;
  const rows = section.rows || 3;
  return { headers: Array.isArray(section.headers) ? section.headers : [], rows: Array.from({ length: rows }, () => Array.from({ length: cols }, () => '')) };
}

function sectionTitleInputHtml(sectionId, title) {
  const safe = String(title || '').replace(/"/g, '&quot;');
  return `<input class="form-control form-control-sm fw-bold mb-2 section-title-input" data-section-title="${sectionId}" value="${safe}" placeholder="Título de la sección" />`;
}

function tableEditorHtml(section, storedValue = '', currentTitle = '') {
  const tableData = parseTableContent(storedValue, section);
  const headers = tableData.headers || [];
  const rows = tableData.rows || [];
  const rowCount = rows.length;
  const colCount = rows[0]?.length || headers.length || 3;
  const headerHtml = headers.length ? `<thead><tr>${headers.map((header) => `<th contenteditable="true">${header}</th>`).join('')}</tr></thead>` : '';
  const bodyHtml = rows.map((row) => `<tr>${Array.from({ length: colCount }).map((_, colIndex) => `<td contenteditable="true">${(row[colIndex] || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</td>`).join('')}</tr>`).join('');
  return `
    <div class="card mb-3 p-3">
      ${sectionTitleInputHtml(section.id, currentTitle || section.titulo)}
      <div class="mb-2">
        <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="add-row" data-table-section="${section.id}">Agregar fila</button>
        <button type="button" class="btn btn-sm btn-outline-primary me-1" data-action="add-col" data-table-section="${section.id}">Agregar columna</button>
        <button type="button" class="btn btn-sm btn-outline-danger me-1" data-action="del-row" data-table-section="${section.id}">Eliminar fila</button>
        <button type="button" class="btn btn-sm btn-outline-danger me-1" data-action="del-col" data-table-section="${section.id}">Eliminar columna</button>
      </div>
      <div class="table-responsive">
        <table class="table table-bordered table-sm table-editor" data-table-section="${section.id}">
          ${headerHtml}
          <tbody>${bodyHtml}</tbody>
        </table>
      </div>
    </div>`;
}

function serializeTableEditor(sectionId) {
  const table = document.querySelector(`table.table-editor[data-table-section="${sectionId}"]`);
  if (!table) return { headers: [], rows: [] };
  const headers = Array.from(table.querySelectorAll('thead th')).map((th) => th.innerText.trim()).filter((text) => text !== '');
  const rows = Array.from(table.querySelectorAll('tbody tr')).map((row) => Array.from(row.querySelectorAll('td')).map((cell) => cell.innerText.trim()));
  return { headers, rows };
}

function openReportForm(informe = null) {
  const session = getSession() || { nombre: 'Anónimo', rol: 'editor' };
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const proyectos = getData(STORAGE_KEYS.proyectos);
  const selectedTemplateId = informe?.plantillaId || plantillas[0]?.id || '';
  const plantilla = plantillas.find((item) => item.id === selectedTemplateId) || plantillas[0] || { secciones: [] };
  const selectedProjectId = informe?.proyectoId || proyectos[0]?.id || '';
  const initialContent = informe?.contenido || {};
  const imageStore = {};
  const titleStore = { ...(informe?.titulos || {}) };
  const modalHtml = `
    <div class="modal fade" id="reportModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${informe ? 'Editar' : 'Crear'} solicitud</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body">
            <form id="reportForm" class="needs-validation" novalidate>
              <div class="row g-3 mb-3">
                <div class="col-md-4"><label class="form-label">Nombre del informe</label><input id="reportName" class="form-control" required value="${informe?.nombre || ''}" /></div>
                <div class="col-md-4"><label class="form-label">Plantilla</label><select id="reportTemplate" class="form-select">${plantillas.map((pl) => `<option value="${pl.id}" ${pl.id === selectedTemplateId ? 'selected' : ''}>${pl.nombre}</option>`).join('')}</select></div>
                <div class="col-md-4"><label class="form-label">Proyecto</label><select id="reportProject" class="form-select">${getProjectOptions(selectedProjectId)}</select></div>
                <div class="col-md-4"><label class="form-label">Notificar a rol</label><select id="reportNotificationRole" class="form-select">${getRoleOptions(informe?.notificationRole)}</select></div>
              </div>
              <div class="row g-3 mb-3">
                <div class="col-md-6"><label class="form-label">Estado</label><select id="reportStatus" class="form-select" ${session.rol !== 'admin' ? 'disabled' : ''}>
                    <option value="Sin Iniciar" ${informe?.estado === 'Sin Iniciar' ? 'selected' : ''}>Sin Iniciar</option>
                    <option value="En Proceso" ${informe?.estado === 'En Proceso' ? 'selected' : ''}>En Proceso</option>
                    <option value="Completado" ${informe?.estado === 'Completado' ? 'selected' : ''}>Completado</option>
                  </select></div>
                <div class="col-md-6"><label class="form-label">Creado por</label><input class="form-control" readonly value="${session.nombre}" /></div>
              </div>
              <div id="reportSections"></div>
            </form>
          </div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="saveReportBtn">Guardar solicitud</button></div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modalElement = modalContainer.querySelector('#reportModal');
  const modal = new bootstrap.Modal(modalElement);
  modal.show();

  async function readImages(files) {
    const items = [];
    for (const file of Array.from(files)) {
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve) => {
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });
      const dims = await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight });
        img.onerror = () => resolve({ naturalWidth: 0, naturalHeight: 0 });
        img.src = dataUrl;
      });
      items.push({ name: file.name, data: dataUrl, ancho: 0, alto: 0, caption: '', naturalWidth: dims.naturalWidth, naturalHeight: dims.naturalHeight });
    }
    return items;
  }

  function imageItemHtml(image, sectionId, index) {
    const safeCaption = (image.caption || '').replace(/"/g, '&quot;');
    const w = Number(image.ancho) > 0 ? Number(image.ancho) : 400;
    const h = Number(image.alto) > 0 ? Number(image.alto) : 300;
    return `
      <div class="image-item card p-2" data-image-section="${sectionId}" data-image-index="${index}" style="width: 260px;">
        <div class="image-preview-wrapper border rounded mb-2 d-flex align-items-center justify-content-center" style="height: 180px; overflow: auto; background:#f8f9fa;">
          <img class="image-preview-image" src="${image.data}" alt="" data-preview-img style="width: ${w}px; height: ${h}px; max-width: none; object-fit: contain;" />
        </div>
        <div class="row g-1 mb-2">
          <div class="col-6">
            <label class="form-label small mb-0">Ancho (px)</label>
            <input type="number" min="20" max="2000" class="form-control form-control-sm" data-image-field="ancho" value="${w}" />
          </div>
          <div class="col-6">
            <label class="form-label small mb-0">Alto (px)</label>
            <input type="number" min="20" max="2000" class="form-control form-control-sm" data-image-field="alto" value="${h}" />
          </div>
        </div>
        <label class="form-label small mb-1">Pie de imagen</label>
        <textarea class="form-control form-control-sm mb-2" rows="2" data-image-field="caption" placeholder="Descripción o URL">${safeCaption}</textarea>
        <button type="button" class="btn btn-sm btn-outline-danger" data-image-action="remove">Eliminar</button>
      </div>`;
  }

  function updateImagePreview(sectionId, images) {
    const preview = modalContainer.querySelector(`.image-preview[data-preview-for="${sectionId}"]`);
    if (!preview) return;
    preview.innerHTML = images.map((image, idx) => imageItemHtml(image, sectionId, idx)).join('');
  }

  function renderSections(selectedTemplate) {
    const container = modalContainer.querySelector('#reportSections');
    const dataSections = selectedTemplate.secciones;
    container.innerHTML = dataSections.map((section) => {
      const fieldName = `section-${section.id}`;
      const storedValue = initialContent[section.id] || '';
      const currentTitle = titleStore[section.id] ?? section.titulo;
      if (section.tipo === 'tabla') {
        return tableEditorHtml(section, storedValue, currentTitle);
      }
      if (section.tipo === 'imagen') {
        const rawImages = typeof storedValue === 'string' ? JSON.parse(storedValue || '[]') : storedValue;
        const defaultW = Number(section.ancho) > 0 ? Number(section.ancho) : 400;
        const defaultH = Number(section.alto) > 0 ? Number(section.alto) : 300;
        const images = (Array.isArray(rawImages) ? rawImages : []).map((img) => ({
          name: img.name || 'imagen',
          data: img.data,
          ancho: Number(img.ancho) > 0 ? Number(img.ancho) : defaultW,
          alto: Number(img.alto) > 0 ? Number(img.alto) : defaultH,
          caption: img.caption || '',
          naturalWidth: img.naturalWidth || 0,
          naturalHeight: img.naturalHeight || 0
        }));
        imageStore[section.id] = images;
        const previewHtml = images.map((image, idx) => imageItemHtml(image, section.id, idx)).join('');
        return `
          <div class="card mb-3 p-3">${sectionTitleInputHtml(section.id, currentTitle)}<input type="file" accept="image/*" multiple class="form-control mb-2" data-section="${section.id}" /><div class="image-preview d-flex flex-wrap gap-2" data-preview-for="${section.id}">${previewHtml}</div></div>`;
      }
      if (section.tipo === 'bibliografia') {
        const styleAttr = typographyStyle(section.tipografia);
        return `<div class="card mb-3 p-3">${sectionTitleInputHtml(section.id, currentTitle)}<textarea class="form-control" name="${fieldName}" rows="3" placeholder="Referencia 1\nReferencia 2" style="${styleAttr}">${storedValue}</textarea></div>`;
      }
      return `<div class="card mb-3 p-3">${sectionTitleInputHtml(section.id, currentTitle)}${createDynamicField(fieldName, storedValue, section.tipo === 'texto' ? 'textarea' : 'text', typographyStyle(section.tipografia))}</div>`;
    }).join('');
    container.querySelectorAll('[data-section]').forEach(async (input) => {
      input.addEventListener('change', async (event) => {
        const sectionId = event.target.dataset.section;
        const files = event.target.files;
        const sectionDef = dataSections.find((s) => s.id === sectionId) || {};
        const defaultW = Number(sectionDef.ancho) > 0 ? Number(sectionDef.ancho) : 400;
        const defaultH = Number(sectionDef.alto) > 0 ? Number(sectionDef.alto) : 300;
        const newImages = await readImages(files);
        const sized = newImages.map((img) => ({ ...img, ancho: img.ancho || defaultW, alto: img.alto || defaultH }));
        imageStore[sectionId] = [...(imageStore[sectionId] || []), ...sized];
        updateImagePreview(sectionId, imageStore[sectionId]);
      });
    });

    container.addEventListener('input', (event) => {
      const titleInput = event.target.closest('[data-section-title]');
      if (titleInput) {
        titleStore[titleInput.dataset.sectionTitle] = titleInput.value;
        return;
      }
      const target = event.target.closest('[data-image-field]');
      if (!target) return;
      const item = target.closest('[data-image-section]');
      if (!item) return;
      const sectionId = item.dataset.imageSection;
      const index = Number(item.dataset.imageIndex);
      const list = imageStore[sectionId];
      if (!list || !list[index]) return;
      const field = target.dataset.imageField;
      if (field === 'ancho' || field === 'alto') {
        const value = Number(target.value);
        list[index][field] = Number.isFinite(value) && value > 0 ? value : list[index][field];
        const img = item.querySelector('[data-preview-img]');
        if (img) {
          if (field === 'ancho') img.style.width = `${list[index].ancho}px`;
          if (field === 'alto') img.style.height = `${list[index].alto}px`;
        }
      } else {
        list[index][field] = target.value;
      }
    });

    container.addEventListener('click', (event) => {
      const removeBtn = event.target.closest('[data-image-action="remove"]');
      if (!removeBtn) return;
      const item = removeBtn.closest('[data-image-section]');
      if (!item) return;
      const sectionId = item.dataset.imageSection;
      const index = Number(item.dataset.imageIndex);
      if (!imageStore[sectionId]) return;
      imageStore[sectionId].splice(index, 1);
      updateImagePreview(sectionId, imageStore[sectionId]);
    });
  }

  function updateTableEditor(table, action) {
    const tbody = table.querySelector('tbody');
    if (!tbody) return;
    const rows = Array.from(tbody.querySelectorAll('tr'));
    const colCount = table.querySelector('thead th')?.parentElement.children.length || rows[0]?.children.length || 1;
    if (action === 'add-row') {
      const newRow = document.createElement('tr');
      for (let i = 0; i < colCount; i += 1) {
        const cell = document.createElement('td');
        cell.contentEditable = 'true';
        newRow.appendChild(cell);
      }
      tbody.appendChild(newRow);
    }
    if (action === 'add-col') {
      const headerRow = table.querySelector('thead tr');
      if (headerRow) {
        const th = document.createElement('th');
        th.contentEditable = 'true';
        headerRow.appendChild(th);
      }
      rows.forEach((row) => {
        const cell = document.createElement('td');
        cell.contentEditable = 'true';
        row.appendChild(cell);
      });
      if (!rows.length) {
        const newRow = document.createElement('tr');
        for (let i = 0; i < colCount + 1; i += 1) {
          const cell = document.createElement('td');
          cell.contentEditable = 'true';
          newRow.appendChild(cell);
        }
        tbody.appendChild(newRow);
      }
    }
    if (action === 'del-row') {
      if (rows.length <= 1) {
        showToast('Debe quedar al menos una fila', 'warning');
        return;
      }
      tbody.removeChild(rows[rows.length - 1]);
    }
    if (action === 'del-col') {
      if (colCount <= 1) {
        showToast('Debe quedar al menos una columna', 'warning');
        return;
      }
      const headerRow = table.querySelector('thead tr');
      if (headerRow && headerRow.children.length) {
        headerRow.removeChild(headerRow.lastElementChild);
      }
      rows.forEach((row) => {
        if (row.lastElementChild) row.removeChild(row.lastElementChild);
      });
    }
  }

  modalContainer.querySelector('#reportSections').addEventListener('click', (event) => {
    const actionButton = event.target.closest('[data-action]');
    if (!actionButton) return;
    const sectionId = actionButton.dataset.tableSection;
    const table = modalContainer.querySelector(`table.table-editor[data-table-section="${sectionId}"]`);
    if (!table) return;
    if (actionButton.dataset.action === 'add-row') updateTableEditor(table, 'add-row');
    if (actionButton.dataset.action === 'add-col') updateTableEditor(table, 'add-col');
    if (actionButton.dataset.action === 'del-row') updateTableEditor(table, 'del-row');
    if (actionButton.dataset.action === 'del-col') updateTableEditor(table, 'del-col');
  });

  function applyTemplateChange() {
    const templateId = modalContainer.querySelector('#reportTemplate').value;
    const selectedTemplate = plantillas.find((pl) => pl.id === templateId) || plantilla;
    renderSections(selectedTemplate);
  }

  applyTemplateChange();
  modalContainer.querySelector('#reportTemplate').addEventListener('change', applyTemplateChange);

  modalContainer.querySelector('#saveReportBtn').addEventListener('click', async () => {
    const form = modalContainer.querySelector('#reportForm');
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      return;
    }
    const templateId = modalContainer.querySelector('#reportTemplate').value;
    const selectedTemplate = plantillas.find((pl) => pl.id === templateId) || plantilla;
    const values = {};
    selectedTemplate.secciones.forEach((section) => {
      if (section.tipo === 'imagen') {
        values[section.id] = JSON.stringify(imageStore[section.id] || []);
      } else if (section.tipo === 'tabla') {
        values[section.id] = JSON.stringify(serializeTableEditor(section.id));
      } else {
        const field = form.querySelector(`[name="section-${section.id}"]`);
        values[section.id] = field ? field.value.trim() : '';
      }
    });
    const reportProjectId = modalContainer.querySelector('#reportProject').value;
    const project = proyectos.find((proj) => proj.id === reportProjectId) || {};
    const selectedNotificationRole = modalContainer.querySelector('#reportNotificationRole')?.value || '';
    const selectedStatus = modalContainer.querySelector('#reportStatus').value;
    const reports = getData(STORAGE_KEYS.informes);
    const newReport = {
      id: informe?.id || `informe-${Date.now()}`,
      nombre: modalContainer.querySelector('#reportName').value.trim(),
      plantillaId: templateId,
      plantillaNombre: selectedTemplate.nombre,
      proyectoId: reportProjectId,
      proyectoNombre: project.nombre || 'Sin proyecto',
      estado: session.rol === 'admin' ? selectedStatus : informe?.estado || 'Sin Iniciar',
      creacion: informe?.creacion || new Date().toISOString(),
      actualizado: new Date().toISOString(),
      contenido: values,
      titulos: { ...titleStore },
      notificationRole: selectedNotificationRole
    };
    if (informe) {
      const index = reports.findIndex((item) => item.id === informe.id);
      reports[index] = newReport;
    } else {
      reports.push(newReport);
    }
    saveData(STORAGE_KEYS.informes, reports);
    if (selectedNotificationRole) {
      sendNotificationsToRole(selectedNotificationRole, newReport);
    }
    modal.hide();
    modalContainer.remove();
    showToast('Informe guardado');
    renderReports(
      document.getElementById('searchReports')?.value || '',
      document.getElementById('filterReportStatus')?.value || 'all',
      document.getElementById('filterReportTemplate')?.value || 'all',
      document.getElementById('filterReportProject')?.value || 'all'
    );
  });
  modalElement.addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function viewInforme(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  if (!canAccessReport(informe)) { showToast('No tienes acceso a este informe', 'warning'); return; }
  const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [], portada: {} };
  const sectionMap = Object.fromEntries(plantilla.secciones.map((s) => [s.id, s.titulo]));
  const portada = plantilla.portada || {};

  function renderTableHtml(headers, rows) {
    const headHtml = headers.length
      ? `<thead><tr>${headers.map((h) => `<th style="background:#285aa0;color:#fff;padding:6px 8px;border:1px solid #b0b8c8;">${h ?? ''}</th>`).join('')}</tr></thead>`
      : '';
    const bodyHtml = `<tbody>${(rows || []).map((row, ri) => {
      const bg = ri % 2 === 1 ? '#f0f4fa' : '#ffffff';
      return `<tr style="background:${bg};">${(Array.isArray(row) ? row : [row]).map((cell) => `<td style="padding:6px 8px;border:1px solid #b0b8c8;">${cell ?? ''}</td>`).join('')}</tr>`;
    }).join('')}</tbody>`;
    return `<div style="overflow-x:auto;margin:8px 0;"><table style="width:100%;border-collapse:collapse;font-size:0.9em;">${headHtml}${bodyHtml}</table></div>`;
  }

  function renderSectionContent(value, sectionDef) {
    if (!value) return '<em style="color:#999;">Sin contenido</em>';
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && (Array.isArray(parsed.rows) || Array.isArray(parsed.headers))) {
        return renderTableHtml(parsed.headers || [], parsed.rows || []);
      }
      if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
        return renderTableHtml([], parsed);
      }
      if (Array.isArray(parsed) && parsed.length && parsed[0]?.data) {
        return `<div style="display:flex;flex-wrap:wrap;gap:12px;margin:8px 0;">${parsed.map((img) => {
          const w = Number(img.ancho) > 0 ? img.ancho : 400;
          const h = Number(img.alto) > 0 ? img.alto : 300;
          return `<div style="display:inline-block;"><img src="${img.data}" alt="Imagen" style="width:${w}px;height:${h}px;object-fit:contain;border:1px solid #ddd;display:block;" />${img.caption ? `<div style="font-size:0.85em;font-style:italic;color:#666;margin-top:4px;max-width:${w}px;">${img.caption}</div>` : ''}</div>`;
        }).join('')}</div>`;
      }
    } catch { /* fallback */ }
    const styleAttr = typographyStyle(sectionDef.tipografia);
    return `<div style="${styleAttr};white-space:pre-wrap;">${value}</div>`;
  }

  // --- Portada ---
  let portadaHtml = '';
  if (portada.logoData) {
    portadaHtml += `<div style="text-align:center;margin-bottom:12px;"><img src="${portada.logoData}" style="width:${portada.logoAncho || 150}px;height:${portada.logoAlto || 150}px;object-fit:contain;" /></div>`;
  }
  portadaHtml += `<h2 style="text-align:center;font-size:1.6rem;font-weight:700;margin-bottom:6px;">${informe.nombre}</h2>`;
  portadaHtml += `<div style="text-align:center;color:#666;font-size:0.9em;margin-bottom:4px;">${informe.plantillaNombre}</div>`;
  if (informe.proyectoNombre) portadaHtml += `<div style="text-align:center;color:#666;font-size:0.9em;margin-bottom:4px;">${informe.proyectoNombre}</div>`;
  portadaHtml += `<div style="text-align:center;color:#888;font-size:0.85em;margin-bottom:12px;">${informe.estado} &bull; ${new Date(informe.creacion).toLocaleDateString()}</div>`;
  if (portada.imagenPrincipalData) {
    portadaHtml += `<div style="text-align:center;margin-bottom:12px;"><img src="${portada.imagenPrincipalData}" style="max-width:100%;width:${portada.imagenPrincipalAncho || 500}px;height:${portada.imagenPrincipalAlto || 300}px;object-fit:contain;" /></div>`;
  }
  const portadaMeta = [portada.cliente, portada.autor, portada.institucion].filter(Boolean);
  if (portadaMeta.length) portadaHtml += `<div style="text-align:center;color:#777;font-size:0.85em;margin-bottom:8px;">${portadaMeta.join(' &bull; ')}</div>`;
  if (portada.textoLibre) portadaHtml += `<div style="text-align:center;font-size:0.9em;margin-bottom:12px;">${portada.textoLibre}</div>`;

  // --- Secciones ---
  const sectionsHtml = Object.entries(informe.contenido || {}).map(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = informe.titulos?.[idSection] || sectionMap[idSection] || idSection;
    const sectionDef = plantilla.secciones.find((s) => s.id === idSection) || {};
    return `<div style="margin-bottom:1.5rem;">
      <div style="font-weight:700;font-size:1.05rem;color:#285aa0;border-bottom:2px solid #285aa0;padding-bottom:4px;margin-bottom:10px;">${title}</div>
      ${renderSectionContent(value, sectionDef)}
    </div>`;
  }).join('');

  const modalHtml = `
    <div class="modal fade" id="viewReportModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header border-0 pb-0"><span class="text-muted small">Vista previa del informe</span><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body" style="padding:2rem 2.5rem;">
            ${portadaHtml}
            <hr style="border-top:2px solid #285aa0;margin:1.5rem 0;" />
            ${sectionsHtml}
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-warning me-1" onclick="generateReportPdf('${informe.id}')">Descargar PDF</button>
            <button type="button" class="btn btn-outline-info me-1" onclick="generateReportDocx('${informe.id}')">Descargar Word</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
          </div>
        </div>
      </div>
    </div>`;
  const modalContainer = document.createElement('div');
  modalContainer.innerHTML = modalHtml;
  document.body.appendChild(modalContainer);
  const modal = new bootstrap.Modal(modalContainer.querySelector('#viewReportModal'));
  modal.show();
  modalContainer.querySelector('#viewReportModal').addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function editInforme(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  if (!canAccessReport(informe)) { showToast('No tienes acceso a este informe', 'warning'); return; }
  openReportForm(informe);
}

function deleteReport(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) { showToast('Informe no encontrado', 'warning'); return; }
  if (!canAccessReport(informe)) { showToast('No tienes acceso a este informe', 'warning'); return; }
  const confirmed = confirm('¿Confirmar eliminación del informe? Esta acción no se puede deshacer.');
  if (!confirmed) return;
  const index = informes.findIndex((item) => item.id === id);
  if (index === -1) {
    showToast('Informe no encontrado', 'warning');
    return;
  }
  informes.splice(index, 1);
  saveData(STORAGE_KEYS.informes, informes);
  showToast('Informe eliminado', 'success');
  renderReports(document.getElementById('searchReports')?.value || '', document.getElementById('filterReportStatus')?.value || 'all', document.getElementById('filterReportTemplate')?.value || 'all', document.getElementById('filterReportProject')?.value || 'all');
}

function generateReportPdf(id) {
  const renderPdfTable = (doc, headers, rows, startY) => {
    const safeHeaders = Array.isArray(headers) ? headers.map((h) => String(h ?? '')) : [];
    const safeRows = (Array.isArray(rows) ? rows : []).map((row) =>
      (Array.isArray(row) ? row : [row]).map((cell) => String(cell ?? ''))
    );
    if (!safeRows.length && !safeHeaders.length) return startY;

    // Usa jspdf-autotable si está disponible para dibujar una tabla real con bordes.
    if (typeof doc.autoTable === 'function') {
      doc.autoTable({
        head: safeHeaders.length ? [safeHeaders] : undefined,
        body: safeRows,
        startY,
        margin: { left: 40, right: 40 },
        tableWidth: 'auto',
        styles: {
          fontSize: 9,
          cellPadding: 4,
          lineColor: [120, 120, 120],
          lineWidth: 0.5,
          overflow: 'linebreak',
          valign: 'top'
        },
        headStyles: {
          fillColor: [40, 90, 160],
          textColor: 255,
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: { textColor: 30 },
        alternateRowStyles: { fillColor: [240, 244, 250] }
      });
      return (doc.lastAutoTable?.finalY || startY) + 14;
    }

    // Fallback: dibuja celdas manualmente con bordes si autoTable no está disponible.
    const x = 40;
    const width = 520;
    const colCount = Math.max(safeHeaders.length, safeRows[0]?.length || 1);
    const colWidth = width / colCount;
    const rowHeight = 18;
    let y = startY;
    doc.setFontSize(9);
    doc.setDrawColor(120);
    doc.setLineWidth(0.5);

    if (safeHeaders.length) {
      doc.setFillColor(40, 90, 160);
      doc.rect(x, y, width, rowHeight, 'F');
      doc.setTextColor(255);
      safeHeaders.forEach((text, i) => {
        doc.rect(x + i * colWidth, y, colWidth, rowHeight);
        doc.text(text, x + i * colWidth + 4, y + 12);
      });
      y += rowHeight;
      doc.setTextColor(30);
    }

    safeRows.forEach((row, rIdx) => {
      if (rIdx % 2 === 1) {
        doc.setFillColor(240, 244, 250);
        doc.rect(x, y, width, rowHeight, 'F');
      }
      for (let i = 0; i < colCount; i += 1) {
        doc.rect(x + i * colWidth, y, colWidth, rowHeight);
        if (row[i] !== undefined) {
          const lines = doc.splitTextToSize(row[i], colWidth - 8);
          doc.text(lines, x + i * colWidth + 4, y + 12);
        }
      }
      y += rowHeight;
      if (y > 760) {
        doc.addPage();
        y = 60;
      }
    });
    return y + 8;
  };
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  if (!canAccessReport(informe)) { showToast('No tienes acceso a este informe', 'warning'); return; }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const PAGE_W = 595;
  const MARGIN = 40;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [], portada: {} };
  const sectionMap = Object.fromEntries(plantilla.secciones.map((section) => [section.id, section.titulo]));
  const portada = plantilla.portada || {};
  let y = 60;
  // --- Portada ---
  if (portada.logoData) {
    try {
      const lType = (portada.logoData.match(/^data:image\/(png|jpeg|jpg)/i)?.[1] || 'PNG').toUpperCase();
      const lw = Math.min(Number(portada.logoAncho) > 0 ? Number(portada.logoAncho) * 0.75 : 112, 200);
      const lh = Math.min(Number(portada.logoAlto) > 0 ? Number(portada.logoAlto) * 0.75 : 112, 150);
      doc.addImage(portada.logoData, lType === 'JPG' ? 'JPEG' : lType, (PAGE_W - lw) / 2, y, lw, lh);
      y += lh + 14;
    } catch {}
  }
  doc.setFont('helvetica', 'bold').setFontSize(22).setTextColor(0);
  const pdfTitleLines = doc.splitTextToSize(informe.nombre, CONTENT_W);
  doc.text(pdfTitleLines, PAGE_W / 2, y, { align: 'center' });
  y += pdfTitleLines.length * 26 + 8;
  doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(80);
  doc.text(informe.plantillaNombre, PAGE_W / 2, y, { align: 'center' });
  y += 16;
  if (informe.proyectoNombre) { doc.text(informe.proyectoNombre, PAGE_W / 2, y, { align: 'center' }); y += 16; }
  doc.setFontSize(10).text(`${informe.estado}  •  ${new Date(informe.creacion).toLocaleDateString()}`, PAGE_W / 2, y, { align: 'center' });
  y += 20;
  if (portada.imagenPrincipalData) {
    try {
      const ipType = (portada.imagenPrincipalData.match(/^data:image\/(png|jpeg|jpg)/i)?.[1] || 'PNG').toUpperCase();
      let iw = Number(portada.imagenPrincipalAncho) > 0 ? Number(portada.imagenPrincipalAncho) * 0.75 : 375;
      let ih = Number(portada.imagenPrincipalAlto) > 0 ? Number(portada.imagenPrincipalAlto) * 0.75 : 225;
      if (iw > CONTENT_W) { const sc = CONTENT_W / iw; iw = CONTENT_W; ih = Math.round(ih * sc); }
      if (y + ih > 760) { doc.addPage(); y = 60; }
      doc.addImage(portada.imagenPrincipalData, ipType === 'JPG' ? 'JPEG' : ipType, (PAGE_W - iw) / 2, y, iw, ih);
      y += ih + 14;
    } catch {}
  }
  doc.setFontSize(10).setTextColor(100);
  const pMeta = [portada.cliente, portada.autor, portada.institucion].filter(Boolean);
  if (pMeta.length) { doc.text(pMeta.join('  •  '), PAGE_W / 2, y, { align: 'center' }); y += 14; }
  if (portada.textoLibre) {
    const tlLines = doc.splitTextToSize(portada.textoLibre, CONTENT_W);
    doc.text(tlLines, PAGE_W / 2, y, { align: 'center' });
    y += tlLines.length * 13 + 8;
  }
  doc.setDrawColor(40, 90, 160).setLineWidth(1.5);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 20;
  const applyPdfTypography = (tipografia) => {
    const fontMap = {
      'Arial': 'helvetica', 'Helvetica': 'helvetica', 'Verdana': 'helvetica', 'Tahoma': 'helvetica', 'Calibri': 'helvetica', 'Century Gothic': 'helvetica',
      'Times New Roman': 'times', 'Georgia': 'times',
      'Courier New': 'courier'
    };
    const family = fontMap[tipografia?.fuente] || 'helvetica';
    let style = 'normal';
    if (tipografia?.negrita && tipografia?.cursiva) style = 'bolditalic';
    else if (tipografia?.negrita) style = 'bold';
    else if (tipografia?.cursiva) style = 'italic';
    doc.setFont(family, style);
    doc.setFontSize(tipografia?.tamano || 10);
    const color = tipografia?.color || '#000000';
    if (/^#([0-9a-f]{6})$/i.test(color)) {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      doc.setTextColor(r, g, b);
    } else {
      doc.setTextColor(0);
    }
  };
  Object.entries(informe.contenido || {}).forEach(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = informe.titulos?.[idSection] || sectionMap[idSection] || idSection;
    const sectionDef = plantilla.secciones.find((s) => s.id === idSection) || {};
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(40, 90, 160);
    doc.text(title, MARGIN, y);
    doc.setDrawColor(40, 90, 160).setLineWidth(1);
    doc.line(MARGIN, y + 3, PAGE_W - MARGIN, y + 3);
    y += 20;
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(0);
      let rendered = false;
      try {
        const parsed = JSON.parse(value);
        // Soporte explícito para el formato que guarda serializeTableEditor(): { headers: [], rows: [] }
        if (parsed && typeof parsed === 'object' && (Array.isArray(parsed.rows) || Array.isArray(parsed.headers))) {
          const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
          const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
          if (rows.length || headers.length) {
            // renderPdfTable espera rows como matriz de celdas
            y = renderPdfTable(doc, headers, rows, y);
            rendered = true;
          }
        } else if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
          y = renderPdfTable(doc, [], parsed, y);
          rendered = true;
        } else if (Array.isArray(parsed) && parsed.length && parsed[0].data) {
          const PX_TO_PT = 0.75;
          const MAX_WIDTH = 520;
          parsed.forEach((image) => {
            const imageType = image.data.match(/^data:image\/(png|jpeg|jpg);base64,/i)?.[1]?.toUpperCase() || 'PNG';
            let widthPt = Number(image.ancho) > 0 ? Number(image.ancho) * PX_TO_PT : 350;
            let heightPt = Number(image.alto) > 0 ? Number(image.alto) * PX_TO_PT : Math.round(widthPt * 0.66);
            if (widthPt > MAX_WIDTH) {
              const scale = MAX_WIDTH / widthPt;
              widthPt = MAX_WIDTH;
              heightPt = Math.round(heightPt * scale);
            }
            const captionLines = image.caption
              ? doc.splitTextToSize(image.caption, widthPt)
              : [];
            const captionHeight = captionLines.length ? captionLines.length * 12 + 6 : 0;
            const blockHeight = heightPt + captionHeight + 18;
            if (y + blockHeight > 780) {
              doc.addPage();
              y = 60;
            }
            doc.addImage(image.data, imageType === 'JPG' ? 'JPEG' : imageType, 40, y, widthPt, heightPt);
            y += heightPt + 6;
            if (captionLines.length) {
              doc.setFontSize(9).setTextColor(90);
              doc.text(captionLines, 40, y + 8);
              doc.setTextColor(0);
              y += captionHeight;
            }
            y += 12;
            rendered = true;
          });
        }
      } catch {
        // fallback to raw text
      }
    if (!rendered) {
      const displayValue = value || 'Sin contenido';
      applyPdfTypography(sectionDef.tipografia);
      const fontSize = sectionDef.tipografia?.tamano || 10;
      const lineHeight = fontSize * 1.2;
      const lines = doc.splitTextToSize(displayValue, 520);
      doc.text(lines, 40, y);
      if (sectionDef.tipografia?.subrayado) {
        lines.forEach((line, i) => {
          const width = doc.getTextWidth(line);
          const baseline = y + i * lineHeight + 2;
          doc.setLineWidth(0.5);
          doc.line(40, baseline, 40 + width, baseline);
        });
      }
      y += lines.length * lineHeight + 18;
      doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(0);
    }
    if (y > 720) {
      doc.addPage();
      y = 60;
    }
  });
  doc.save(`${informe.id}.pdf`);
}

async function generateReportDocx(id) {
  try {
    const informes = getData(STORAGE_KEYS.informes);
    const informe = informes.find((item) => item.id === id);
    if (!informe) {
      showToast('Informe no encontrado', 'danger');
      return;
    }
    if (!canAccessReport(informe)) { showToast('No tienes acceso a este informe', 'warning'); return; }

    let docxLib = typeof window.docx !== 'undefined' ? window.docx : (typeof docx !== 'undefined' ? docx : undefined);
    if (!docxLib) {
      try {
        docxLib = await ensureDocxLibrary();
      } catch (error) {
        console.error('No se pudo cargar la librería docx:', error);
        showToast('La librería de Word no está disponible', 'danger');
        return;
      }
    }

    const plantillas = getData(STORAGE_KEYS.plantillas);
    const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [], portada: {} };
    const sectionMap = Object.fromEntries(plantilla.secciones.map((section) => [section.id, section.titulo]));
    const buildTypedRun = (text, tipografia) => {
      const opts = { text: String(text ?? '') };
      if (tipografia) {
        if (tipografia.fuente) opts.font = tipografia.fuente;
        if (tipografia.tamano) opts.size = Number(tipografia.tamano) * 2;
        if (tipografia.negrita) opts.bold = true;
        if (tipografia.cursiva) opts.italics = true;
        if (tipografia.subrayado) opts.underline = {};
        if (tipografia.color && /^#([0-9a-f]{6})$/i.test(tipografia.color)) opts.color = tipografia.color.slice(1);
      }
      return new docxLib.TextRun(opts);
    };
    const portadaDocx = plantilla.portada || {};
    const children = [];
    // --- Portada ---
    if (portadaDocx.logoData) {
      const lm = portadaDocx.logoData.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
      if (lm) {
        const lExt = lm[1].toLowerCase() === 'jpg' ? 'jpeg' : lm[1].toLowerCase();
        const lw = Number(portadaDocx.logoAncho) > 0 ? Number(portadaDocx.logoAncho) : 150;
        const lh = Number(portadaDocx.logoAlto) > 0 ? Number(portadaDocx.logoAlto) : 150;
        children.push(new docxLib.Paragraph({ alignment: 'center', children: [new docxLib.ImageRun({ data: lm[2], transformation: { width: lw, height: lh }, extension: lExt })] }));
      }
    }
    children.push(new docxLib.Paragraph({ text: informe.nombre, heading: docxLib.HeadingLevel.TITLE, alignment: 'center' }));
    children.push(new docxLib.Paragraph({ text: informe.plantillaNombre, alignment: 'center' }));
    if (informe.proyectoNombre) children.push(new docxLib.Paragraph({ text: informe.proyectoNombre, alignment: 'center' }));
    children.push(new docxLib.Paragraph({ text: `${informe.estado}  •  ${new Date(informe.creacion).toLocaleDateString()}`, alignment: 'center' }));
    if (portadaDocx.imagenPrincipalData) {
      const ipm = portadaDocx.imagenPrincipalData.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
      if (ipm) {
        const ipExt = ipm[1].toLowerCase() === 'jpg' ? 'jpeg' : ipm[1].toLowerCase();
        const iw = Number(portadaDocx.imagenPrincipalAncho) > 0 ? Number(portadaDocx.imagenPrincipalAncho) : 500;
        const ih = Number(portadaDocx.imagenPrincipalAlto) > 0 ? Number(portadaDocx.imagenPrincipalAlto) : 300;
        children.push(new docxLib.Paragraph({ alignment: 'center', children: [new docxLib.ImageRun({ data: ipm[2], transformation: { width: iw, height: ih }, extension: ipExt })] }));
      }
    }
    const portadaMetaDocx = [portadaDocx.cliente, portadaDocx.autor, portadaDocx.institucion].filter(Boolean);
    if (portadaMetaDocx.length) children.push(new docxLib.Paragraph({ text: portadaMetaDocx.join('  •  '), alignment: 'center' }));
    if (portadaDocx.textoLibre) children.push(new docxLib.Paragraph({ text: portadaDocx.textoLibre, alignment: 'center' }));
    children.push(new docxLib.Paragraph({ text: '', border: { bottom: { color: '285aa0', size: 6, space: 1, style: 'single' } }, spacing: { after: 200 } }));
  Object.entries(informe.contenido || {}).forEach(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = informe.titulos?.[idSection] || sectionMap[idSection] || idSection;
    const sectionDef = plantilla.secciones.find((s) => s.id === idSection) || {};
    children.push(new docxLib.Paragraph({
      children: [new docxLib.TextRun({ text: title, bold: true, color: '285aa0', size: 26 })],
      border: { bottom: { color: '285aa0', size: 6, space: 1, style: 'single' } },
      spacing: { after: 120 }
    }));
    let renderedValue = false;
    try {
      const parsed = JSON.parse(value);
      // Soporte explícito para el formato que guarda serializeTableEditor(): { headers: [], rows: [] }
      if (parsed && typeof parsed === 'object' && (Array.isArray(parsed.rows) || Array.isArray(parsed.headers))) {
        const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
        const rowsData = Array.isArray(parsed.rows) ? parsed.rows : [];

        // Si no hay headers, igual generamos filas para que Word lo renderice como tabla.
        const computedRows = [];

        if (headers.length) {
          computedRows.push(
            new docxLib.TableRow({
              children: headers.map((header) =>
                new docxLib.TableCell({
                  children: [new docxLib.Paragraph({ text: String(header ?? ''), bold: true })],
                }),
              ),
            }),
          );
        }

        rowsData.forEach((row) => {
          if (!Array.isArray(row)) return;
          computedRows.push(
            new docxLib.TableRow({
              children: row.map((cell) =>
                new docxLib.TableCell({
                  children: [new docxLib.Paragraph({ text: String(cell ?? '') })],
                }),
              ),
            }),
          );
        });

        // Normalizamos: si hay datos pero no entró por headers/rows vacíos, igualmente insertamos una tabla mínima.
        if (computedRows.length) {
          children.push(
            new docxLib.Table({
              rows: computedRows,
              width: { size: 100, type: docxLib.WidthType.PERCENTAGE },
            }),
          );
          renderedValue = true;
        }
      } else if (Array.isArray(parsed) && parsed.length && Array.isArray(parsed[0])) {
        const rows = parsed.map((row) =>
          new docxLib.TableRow({
            children: row.map((cell) =>
              new docxLib.TableCell({
                children: [new docxLib.Paragraph({ text: String(cell ?? '') })],
              }),
            ),
          }),
        );
        children.push(new docxLib.Table({ rows, width: { size: 100, type: docxLib.WidthType.PERCENTAGE } }));
        renderedValue = true;
      } else if (Array.isArray(parsed) && parsed.length && parsed[0]?.data) {
        parsed.forEach((image) => {
          const match = image.data.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
          if (match) {
            const extension = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
            const base64 = match[2];
            const targetWidth = Number(image.ancho) > 0 ? Number(image.ancho) : 400;
            const targetHeight = Number(image.alto) > 0 ? Number(image.alto) : 300;
            children.push(new docxLib.Paragraph({
              children: [new docxLib.ImageRun({ data: base64, transformation: { width: targetWidth, height: targetHeight }, extension })]
            }));
            if (image.caption) {
              children.push(new docxLib.Paragraph({
                children: [new docxLib.TextRun({ text: image.caption, italics: true, size: 18 })],
                spacing: { after: 200 }
              }));
            }
            renderedValue = true;
          }
        });
      }
    } catch {
      // fallback to text
    }
    if (!renderedValue) {
      const textValue = typeof value === 'string' ? value : JSON.stringify(value || 'Sin contenido', null, 2);
      children.push(new docxLib.Paragraph({
        children: [buildTypedRun(textValue, sectionDef.tipografia)]
      }));
    }
  });
  const doc = new docxLib.Document({ sections: [{ properties: {}, children }] });
  const packer = new docxLib.Packer();
  let blob;
  try {
    blob = await packer.toBlob(doc);
  } catch (error) {
    if (docxLib.Packer && typeof docxLib.Packer.toBlob === 'function') {
      blob = await docxLib.Packer.toBlob(doc);
    } else {
      throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${informe.id}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
} catch (error) {
  console.error('Error al generar Word:', error);
  showToast('Error al generar Word', 'danger');
}
}

function initInformesModule() {
  if (!document.getElementById('informes')) return;
  renderReportFilters();
  renderReports();
  document.getElementById('openReportForm').addEventListener('click', () => openReportForm());
  document.getElementById('searchReports').addEventListener('input', (event) => renderReports(event.target.value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value));
  document.getElementById('filterReportStatus').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value));
  document.getElementById('filterReportTemplate').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value));
  document.getElementById('filterReportProject').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value));
}

document.addEventListener('DOMContentLoaded', initInformesModule);
