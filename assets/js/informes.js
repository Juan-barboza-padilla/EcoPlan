function getTemplateOptions() {
  return getData(STORAGE_KEYS.plantillas).map((plantilla) => `<option value="${plantilla.id}">${plantilla.nombre}</option>`).join('');
}

function getProjectOptions(selected = '') {
  return getData(STORAGE_KEYS.proyectos).map((project) => `<option value="${project.id}" ${project.id === selected ? 'selected' : ''}>${project.nombre}</option>`).join('');
}

function getRoleOptions(selected = '') {
  const roles = getData(STORAGE_KEYS.roles);
  return `<option value="">No notificar</option>${roles.map((role) => `<option value="${role.nombre}" ${role.nombre === selected ? 'selected' : ''}>${role.descripcion || role.nombre}</option>`).join('')}`;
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
  const assignedSelect = document.getElementById('filterReportAssigned');
  if (templateSelect) templateSelect.innerHTML = `<option value="all">Todas</option>${getTemplateOptions()}`;
  if (projectSelect) projectSelect.innerHTML = `<option value="all">Todos</option>${getData(STORAGE_KEYS.proyectos).map((project) => `<option value="${project.id}">${project.nombre}</option>`).join('')}`;
  if (assignedSelect) {
    const responsableOptions = Array.from(new Set(getData(STORAGE_KEYS.informes).map((informe) => informe.responsable).filter(Boolean)));
    assignedSelect.innerHTML = `<option value="all">Todos</option>${responsableOptions.map((name) => `<option value="${name}">${name}</option>`).join('')}`;
  }
}

function renderReports(filter = '', status = 'all', templateId = 'all', projectId = 'all', assigned = 'all') {
  const tbody = document.querySelector('#reportsTable tbody');
  if (!tbody) return;
  const informes = getData(STORAGE_KEYS.informes);
  const filtered = informes.filter((item) => {
    const matchesText = [item.nombre, item.plantillaNombre, item.estado, item.proyectoNombre, item.responsable].some((field) => field?.toLowerCase().includes(filter.toLowerCase()));
    const matchesStatus = status === 'all' || item.estado === status;
    const matchesTemplate = templateId === 'all' || item.plantillaId === templateId;
    const matchesProject = projectId === 'all' || item.proyectoId === projectId;
    const matchesAssigned = assigned === 'all' || item.responsable === assigned;
    return matchesText && matchesStatus && matchesTemplate && matchesProject && matchesAssigned;
  });
  tbody.innerHTML = filtered.map((informe) => `
    <tr>
      <td>${informe.nombre}</td>
      <td>${informe.plantillaNombre || 'Sin plantilla'}</td>
      <td>${informe.proyectoNombre || 'Sin proyecto'}</td>
      <td>${informe.responsable || 'Sin responsable'}</td>
      <td>${informe.estado}</td>
      <td>${new Date(informe.creacion).toLocaleDateString()}</td>
      <td>${new Date(informe.actualizado || informe.creacion).toLocaleDateString()}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary me-1" onclick="viewInforme('${informe.id}')">Ver</button>
        <button class="btn btn-sm btn-outline-secondary me-1" onclick="editInforme('${informe.id}')">Editar</button>
        <button class="btn btn-sm btn-outline-success me-1" onclick="exportReportJson('${informe.id}')">Exportar</button>
        <button class="btn btn-sm btn-outline-warning me-1" onclick="generateReportPdf('${informe.id}')">PDF</button>
        <button class="btn btn-sm btn-outline-info" onclick="generateReportDocx('${informe.id}')">Word</button>
      </td>
    </tr>`).join('') || '<tr><td colspan="8" class="text-muted">No hay informes que coincidan.</td></tr>';
}

function createDynamicField(name, value = '', type = 'text') {
  if (type === 'textarea') return `<textarea class="form-control" name="${name}">${value}</textarea>`;
  if (type === 'number') return `<input type="number" class="form-control" name="${name}" value="${value}" />`;
  if (type === 'date') return `<input type="date" class="form-control" name="${name}" value="${value}" />`;
  return `<input type="text" class="form-control" name="${name}" value="${value}" />`;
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
                <div class="col-md-4"><label class="form-label">Responsable</label><input id="reportResponsable" class="form-control" readonly value="${informe?.responsable || session.nombre}" /></div>
                <div class="col-md-4"><label class="form-label">Estado</label><select id="reportStatus" class="form-select" ${session.rol !== 'admin' ? 'disabled' : ''}>
                    <option value="Sin Iniciar" ${informe?.estado === 'Sin Iniciar' ? 'selected' : ''}>Sin Iniciar</option>
                    <option value="En Proceso" ${informe?.estado === 'En Proceso' ? 'selected' : ''}>En Proceso</option>
                    <option value="Completado" ${informe?.estado === 'Completado' ? 'selected' : ''}>Completado</option>
                  </select></div>
                <div class="col-md-4"><label class="form-label">Creado por</label><input class="form-control" readonly value="${session.nombre}" /></div>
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
      items.push(await new Promise((resolve) => {
        reader.onload = () => resolve({ name: file.name, data: reader.result });
        reader.readAsDataURL(file);
      }));
    }
    return items;
  }

  function updateImagePreview(sectionId, images) {
    const preview = modalContainer.querySelector(`.image-preview[data-preview-for="${sectionId}"]`);
    if (!preview) return;
    preview.innerHTML = images.map((image) => `<div class="image-preview-thumb"><img class="image-preview-image" src="${image.data}" alt="${image.name}" title="${image.name}" /></div>`).join('');
  }

  function renderSections(selectedTemplate) {
    const container = modalContainer.querySelector('#reportSections');
    const dataSections = selectedTemplate.secciones;
    container.innerHTML = dataSections.map((section) => {
      const fieldName = `section-${section.id}`;
      const storedValue = initialContent[section.id] || '';
      if (section.tipo === 'tabla') {
        return `
          <div class="card mb-3 p-3"><h6>${section.titulo} (Tabla)</h6><textarea class="form-control" name="${fieldName}" rows="4" placeholder="Use comas para filas y celdas">${storedValue}</textarea></div>`;
      }
      if (section.tipo === 'imagen') {
        const images = typeof storedValue === 'string' ? JSON.parse(storedValue || '[]') : storedValue;
        imageStore[section.id] = images;
        const previewHtml = images.map((image) => `<div class="image-preview-thumb"><img class="image-preview-image" src="${image.data}" alt="${image.name}" /></div>`).join('');
        return `
          <div class="card mb-3 p-3"><h6>${section.titulo} (Imágenes)</h6><input type="file" accept="image/*" multiple class="form-control mb-2" data-section="${section.id}" /><div class="image-preview d-flex flex-wrap gap-2" data-preview-for="${section.id}">${previewHtml}</div></div>`;
      }
      if (section.tipo === 'bibliografia') {
        return `<div class="card mb-3 p-3"><h6>${section.titulo} (Bibliografía)</h6><textarea class="form-control" name="${fieldName}" rows="3" placeholder="Referencia 1\nReferencia 2">${storedValue}</textarea></div>`;
      }
      return `<div class="card mb-3 p-3"><h6>${section.titulo}</h6>${createDynamicField(fieldName, storedValue, section.tipo === 'texto' ? 'textarea' : 'text')}</div>`;
    }).join('');
    container.querySelectorAll('[data-section]').forEach(async (input) => {
      input.addEventListener('change', async (event) => {
        const sectionId = event.target.dataset.section;
        const files = event.target.files;
        const images = await readImages(files);
        imageStore[sectionId] = [...(imageStore[sectionId] || []), ...images];
        updateImagePreview(sectionId, imageStore[sectionId]);
      });
    });
  }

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
      responsable: modalContainer.querySelector('#reportResponsable').value.trim(),
      estado: session.rol === 'admin' ? selectedStatus : informe?.estado || 'Sin Iniciar',
      creacion: informe?.creacion || new Date().toISOString(),
      actualizado: new Date().toISOString(),
      contenido: values,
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
      document.getElementById('filterReportProject')?.value || 'all',
      document.getElementById('filterReportAssigned')?.value || 'all'
    );
  });
  modalElement.addEventListener('hidden.bs.modal', () => modalContainer.remove());
}

function viewInforme(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [] };
  const sectionMap = Object.fromEntries(plantilla.secciones.map((section) => [section.id, section.titulo]));

  function renderSectionValue(value) {
    if (!value) return '<em>Sin contenido</em>';
    if (typeof value !== 'string') return `<pre class="bg-light p-2 rounded">${String(value)}</pre>`;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length) {
        const images = parsed.filter((item) => item && typeof item.data === 'string');
        if (images.length) {
          return `<div class="d-flex flex-wrap gap-2">${images.map((image) => `<div class="image-preview-large"><img class="image-preview-image" src="${image.data}" alt="${image.name || 'Imagen'}" /></div>`).join('')}</div>`;
        }
        return `<pre class="bg-light p-2 rounded">${JSON.stringify(parsed, null, 2)}</pre>`;
      }
    } catch {
      // No-op, seguir con texto simple
    }
    if (value.startsWith('data:image/')) {
      return `<div class="image-preview-large"><img class="image-preview-image" src="${value}" alt="Imagen" /></div>`;
    }
    return `<pre class="bg-light p-2 rounded">${value}</pre>`;
  }

  const sections = Object.entries(informe.contenido || {}).map(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = sectionMap[idSection] || idSection;
    const content = renderSectionValue(value);
    return `<div class="mb-3"><strong>${title}</strong><div>${content}</div></div>`;
  }).join('');

  const modalHtml = `
    <div class="modal fade" id="viewReportModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-lg modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header"><h5 class="modal-title">${informe.nombre}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
          <div class="modal-body"><p><strong>Plantilla:</strong> ${informe.plantillaNombre}</p><p><strong>Proyecto:</strong> ${informe.proyectoNombre || 'Sin proyecto'}</p><p><strong>Responsable:</strong> ${informe.responsable || 'N/A'}</p><p><strong>Estado:</strong> ${informe.estado}</p>${sections}</div>
          <div class="modal-footer"><button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button></div>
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
  if (informe) openReportForm(informe);
}

function exportReportJson(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  const blob = new Blob([JSON.stringify(informe, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${informe.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function generateReportPdf(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(22).text(informe.nombre, 40, 60);
  doc.setFontSize(12).text(`Plantilla: ${informe.plantillaNombre}`, 40, 90);
  doc.setFontSize(10).text(`Creado: ${new Date(informe.creacion).toLocaleDateString()}`, 40, 110);
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [] };
  const sectionMap = Object.fromEntries(plantilla.secciones.map((section) => [section.id, section.titulo]));
  let y = 140;
  Object.entries(informe.contenido || {}).forEach(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = sectionMap[idSection] || idSection;
    doc.setFontSize(12).text(title, 40, y);
    y += 18;
    doc.setFontSize(10);
    let rendered = false;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length && parsed[0].data) {
        parsed.forEach((image) => {
          if (y > 650) {
            doc.addPage();
            y = 60;
          }
          const imageType = image.data.match(/^data:image\/(png|jpeg|jpg);base64,/i)?.[1]?.toUpperCase() || 'PNG';
          const imageHeight = 150;
          const imageWidth = 420;
          doc.text(image.name || 'Imagen adjunta', 40, y);
          y += 18;
          doc.addImage(image.data, imageType === 'JPG' ? 'JPEG' : imageType, 40, y, imageWidth, imageHeight);
          y += imageHeight + 18;
          rendered = true;
        });
      }
    } catch {
      // fallback to raw text
    }
    if (!rendered) {
      const displayValue = value || 'Sin contenido';
      const lines = doc.splitTextToSize(displayValue, 520);
      doc.text(lines, 40, y);
      y += lines.length * 14 + 18;
    }
    if (y > 720) {
      doc.addPage();
      y = 60;
    }
  });
  doc.save(`${informe.id}.pdf`);
}

async function generateReportDocx(id) {
  const informes = getData(STORAGE_KEYS.informes);
  const informe = informes.find((item) => item.id === id);
  if (!informe) return;
  const plantillas = getData(STORAGE_KEYS.plantillas);
  const plantilla = plantillas.find((pl) => pl.id === informe.plantillaId) || { secciones: [] };
  const sectionMap = Object.fromEntries(plantilla.secciones.map((section) => [section.id, section.titulo]));
  const children = [
    new docx.Paragraph({ text: informe.nombre, heading: docx.HeadingLevel.TITLE }),
    new docx.Paragraph({ text: `Plantilla: ${informe.plantillaNombre}` }),
    new docx.Paragraph({ text: `Estado: ${informe.estado}` })
  ];
  Object.entries(informe.contenido || {}).forEach(([key, value]) => {
    const idSection = key.replace('section-', '');
    const title = sectionMap[idSection] || idSection;
    children.push(new docx.Paragraph({ text: title, heading: docx.HeadingLevel.HEADING_2 }));
    let renderedValue = false;
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed) && parsed.length && parsed[0].data) {
        parsed.forEach((image) => {
          const match = image.data.match(/^data:image\/(png|jpeg|jpg);base64,(.*)$/i);
          if (match) {
            const extension = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
            const base64 = match[2];
            children.push(new docx.Paragraph({ children: [new docx.ImageRun({ data: base64, transformation: { width: 400, height: 250 }, extension })] }));
            renderedValue = true;
          }
        });
      }
    } catch {
      // fallback to text
    }
    if (!renderedValue) {
      children.push(new docx.Paragraph({ text: typeof value === 'string' ? value : JSON.stringify(value || 'Sin contenido', null, 2) }));
    }
  });
  const doc = new docx.Document({ sections: [{ properties: {}, children }] });
  const packer = new docx.Packer();
  const blob = await packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${informe.id}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function initInformesModule() {
  if (!document.getElementById('informes')) return;
  renderReportFilters();
  renderReports();
  document.getElementById('openReportForm').addEventListener('click', () => openReportForm());
  document.getElementById('searchReports').addEventListener('input', (event) => renderReports(event.target.value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value, document.getElementById('filterReportAssigned').value));
  document.getElementById('filterReportStatus').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value, document.getElementById('filterReportAssigned').value));
  document.getElementById('filterReportTemplate').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value, document.getElementById('filterReportAssigned').value));
  document.getElementById('filterReportProject').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value, document.getElementById('filterReportAssigned').value));
  document.getElementById('filterReportAssigned').addEventListener('change', () => renderReports(document.getElementById('searchReports').value, document.getElementById('filterReportStatus').value, document.getElementById('filterReportTemplate').value, document.getElementById('filterReportProject').value, document.getElementById('filterReportAssigned').value));
}

document.addEventListener('DOMContentLoaded', initInformesModule);
