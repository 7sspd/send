/* WiFi Send - cliente */
(() => {
  const $ = (sel) => document.querySelector(sel);
  const fileList = $('#fileList');
  const emptyMsg = $('#emptyMsg');
  const countBadge = $('#count');
  const dropzone = $('#dropzone');
  const fileInput = $('#fileInput');
  const pickBtn = $('#pickBtn');
  const progressArea = $('#progressArea');
  const progressList = $('#progressList');
  const statusEl = $('#status');
  const statusText = $('#statusText');
  const serverUrlEl = $('#serverUrl');
  const qrImg = $('#qr');
  const copyBtn = $('#copyUrl');

  // --- Helpers --------------------------------------------------------------
  const fmtSize = (bytes) => {
    if (!bytes && bytes !== 0) return '';
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < u.length - 1) {
      n /= 1024;
      i++;
    }
    return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
  };

  const fmtTime = (ms) => {
    const d = new Date(ms);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    return sameDay
      ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleString([], {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  };

  const iconFor = (name) => {
    const ext = name.toLowerCase().split('.').pop();
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic'].includes(ext)) return '🖼️';
    if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'].includes(ext)) return '🎬';
    if (['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'].includes(ext)) return '🎵';
    if (['pdf'].includes(ext)) return '📕';
    if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return '📘';
    if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) return '📗';
    if (['ppt', 'pptx', 'odp'].includes(ext)) return '📙';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return '🗜️';
    if (['txt', 'md'].includes(ext)) return '📝';
    if (['apk', 'exe', 'dmg', 'deb', 'rpm'].includes(ext)) return '📦';
    return '📄';
  };

  // --- Render ---------------------------------------------------------------
  function render(files) {
    fileList.innerHTML = '';
    countBadge.textContent = files.length;
    emptyMsg.hidden = files.length > 0;

    for (const f of files) {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `
        <div class="icon">${iconFor(f.name)}</div>
        <div class="meta">
          <div class="name" title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</div>
          <div class="sub">${fmtSize(f.size)} · ${fmtTime(f.uploadedAt)}</div>
        </div>
        <div class="actions">
          <a class="btn btn-ghost btn-sm" href="/api/download/${encodeURIComponent(f.id)}" download>Descargar</a>
          <button class="btn btn-danger btn-sm" data-del="${encodeURIComponent(f.id)}">Eliminar</button>
        </div>
      `;
      fileList.appendChild(li);
    }
  }

  function escapeHtml(s) {
    return s.replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  }

  // --- Delete ---------------------------------------------------------------
  fileList.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    if (!confirm('Eliminar este archivo del servidor?')) return;
    const id = btn.getAttribute('data-del');
    btn.disabled = true;
    try {
      const res = await fetch(`/api/files/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('No se pudo eliminar');
    } catch (err) {
      alert(err.message);
      btn.disabled = false;
    }
  });

  // --- Upload ---------------------------------------------------------------
  function uploadFiles(filesArr) {
    if (!filesArr.length) return;
    progressArea.hidden = false;

    for (const file of filesArr) {
      const item = document.createElement('li');
      item.className = 'progress-item';
      item.innerHTML = `
        <div>
          <div><strong>${escapeHtml(file.name)}</strong> <span class="sub" style="color:var(--muted);font-size:12px">${fmtSize(file.size)}</span></div>
          <div class="bar"><span></span></div>
        </div>
        <div class="pct">0%</div>
      `;
      progressList.prepend(item);

      const fd = new FormData();
      fd.append('files', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/upload', true);

      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const pct = Math.round((ev.loaded / ev.total) * 100);
        item.querySelector('.bar > span').style.width = pct + '%';
        item.querySelector('.pct').textContent = pct + '%';
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          item.classList.add('done');
          item.querySelector('.pct').textContent = 'Listo';
          setTimeout(() => {
            item.remove();
            if (!progressList.children.length) progressArea.hidden = true;
          }, 1500);
        } else {
          item.classList.add('error');
          item.querySelector('.pct').textContent = 'Error';
        }
      };

      xhr.onerror = () => {
        item.classList.add('error');
        item.querySelector('.pct').textContent = 'Error';
      };

      xhr.send(fd);
    }
  }

  pickBtn.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('click', (e) => {
    if (e.target === pickBtn) return;
    fileInput.click();
  });
  fileInput.addEventListener('change', (e) => {
    uploadFiles([...e.target.files]);
    fileInput.value = '';
  });

  // Drag & drop
  ['dragenter', 'dragover'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    }),
  );
  ['dragleave', 'drop'].forEach((ev) =>
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
    }),
  );
  dropzone.addEventListener('drop', (e) => {
    const files = [...(e.dataTransfer?.files || [])];
    uploadFiles(files);
  });
  // Evitar que arrastrar al body abra el archivo
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  // --- Socket.io ------------------------------------------------------------
  const socket = io();

  socket.on('connect', () => {
    statusEl.classList.add('online');
    statusEl.classList.remove('offline');
    statusText.textContent = 'Conectado';
  });
  socket.on('disconnect', () => {
    statusEl.classList.add('offline');
    statusEl.classList.remove('online');
    statusText.textContent = 'Sin conexion';
  });

  socket.on('files:list', render);
  socket.on('files:changed', async () => {
    const r = await fetch('/api/files');
    if (r.ok) render(await r.json());
  });

  // --- QR / URL -------------------------------------------------------------
  (async () => {
    try {
      const r = await fetch('/api/qr');
      if (r.ok) {
        const { url, qr } = await r.json();
        serverUrlEl.textContent = url;
        qrImg.src = qr;
      }
    } catch (_) {
      serverUrlEl.textContent = location.origin;
    }
  })();

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(serverUrlEl.textContent);
      copyBtn.textContent = 'Copiado';
      setTimeout(() => (copyBtn.textContent = 'Copiar'), 1200);
    } catch {
      copyBtn.textContent = 'Error';
    }
  });

  // Carga inicial (por si socket tarda)
  fetch('/api/files')
    .then((r) => r.json())
    .then(render)
    .catch(() => {});
})();
