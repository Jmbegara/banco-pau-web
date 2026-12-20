(() => {
  const key = 'banco-pau.portal.tema';
  const root = document.documentElement;
  function apply(theme) {
    if (!theme || theme === 'green') delete root.dataset.theme;
    else root.dataset.theme = theme;
  }

  // Aplicar antes de pintar la cabecera. El almacenamiento puede estar bloqueado.
  try { apply(localStorage.getItem(key)); } catch {}
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('portal-theme');
    function restore(value) {
      select.value = value || 'green';
      if (!select.value) select.value = 'green';
      apply(select.value);
    }
    restore(root.dataset.theme);
    select.addEventListener('change', () => {
      apply(select.value);
      try { localStorage.setItem(key, select.value); } catch {}
    });
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) restore(event.newValue);
    });
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  const byId = id => document.getElementById(id);
  const key = 'banco-pau.portal.apariencia';
  const original = byId('portal-logo').src;
  const defaults = {style:'actual', center:'', subtitle:byId('portal-subtitle').textContent, motion:false, logo:''};
  const fields = {style:'portal-style', center:'center-name', subtitle:'subtitle-text', motion:'reduce-motion'};
  const status = byId('brand-status');
  let prefs = {...defaults};
  let revision = 0;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const name of Object.keys(defaults)) {
      if (typeof saved?.[name] === typeof defaults[name]) prefs[name] = saved[name];
    }
  } catch {}

  function render() {
    document.documentElement.dataset.style = prefs.style;
    document.documentElement.toggleAttribute('data-reduced', prefs.motion);
    byId('portal-center').textContent = prefs.center;
    byId('portal-center').hidden = !prefs.center;
    byId('portal-subtitle').textContent = prefs.subtitle;
    const logo = prefs.logo.startsWith('data:image/png;base64,') ? prefs.logo : original;
    byId('portal-logo').src = byId('logo-preview').src = logo;
    for (const [name,id] of Object.entries(fields)) {
      byId(id)[name === 'motion' ? 'checked' : 'value'] = prefs[name];
    }
  }

  function save() {
    render();
    try {
      localStorage.setItem(key, JSON.stringify(prefs));
      status.textContent = 'Aspecto guardado en este navegador.';
    } catch {
      status.textContent = 'El navegador no permite guardar estos cambios.';
    }
  }

  render();
  byId('personalizar').onclick = () => byId('apariencia').showModal();
  for (const [name,id] of Object.entries(fields)) {
    byId(id).oninput = e => {
      prefs[name] = name === 'motion' ? e.target.checked : e.target.value;
      save();
    };
  }
  byId('logo-file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    const current = ++revision;
    e.target.value = '';
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 5*1024*1024) {
      status.textContent = 'Elige un PNG, JPG o WebP de hasta 5 MB.';
      return;
    }
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const scale = 192 / Math.max(image.width,image.height);
      const w = image.width*scale, h = image.height*scale;
      canvas.getContext('2d').drawImage(image,(192-w)/2,(192-h)/2,w,h);
      image.close();
      if (current !== revision) return;
      prefs.logo = canvas.toDataURL();
      save();
    } catch {
      status.textContent = 'No se pudo leer la imagen.';
    }
  };
  byId('brand-reset').onclick = () => {
    revision++;
    prefs = {...defaults};
    byId('portal-theme').value = 'green';
    byId('portal-theme').dispatchEvent(new Event('change'));
    save();
  };
});
