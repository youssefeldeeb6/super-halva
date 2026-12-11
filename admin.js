(() => {
  const $ = (id) => document.getElementById(id);
  const config = window.GEOTRACK_CONFIG || {};
  const configured = config.supabaseUrl?.startsWith('https://') && config.supabaseAnonKey && !config.supabaseAnonKey.includes('YOUR_');
  const client = configured ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
  const loginBox = $('loginBox');
  const dashboard = $('dashboard');
  const loginForm = $('loginForm');
  const loginBtn = $('login');
  const loginMsg = $('loginMsg');

  if (!client) {
    loginMsg.textContent = 'أكمل إعداد config.js وربط Supabase أولًا. راجع README.md.';
    loginMsg.classList.add('error');
    loginBtn.disabled = true;
    return;
  }

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    loginBtn.disabled = true;
    loginBtn.classList.add('loading');
    loginMsg.textContent = 'جارٍ التحقق وتسجيل الدخول…';
    loginMsg.classList.remove('error');

    const { error } = await client.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value
    });

    loginBtn.disabled = false;
    loginBtn.classList.remove('loading');

    if (error) {
      loginMsg.textContent = error.message;
      loginMsg.classList.add('error');
      return;
    }

    loginMsg.textContent = '';
    await render();
  });

  $('logout').addEventListener('click', async () => {
    await client.auth.signOut();
    dashboard.hidden = true;
    loginBox.hidden = false;
  });

  $('refresh').addEventListener('click', render);

  $('rows').addEventListener('click', async (event) => {
    const copyBtn = event.target.closest('[data-copy]');
    if (!copyBtn) return;
    const text = copyBtn.getAttribute('data-copy');
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = 'تم النسخ ✓';
      setTimeout(() => {
        copyBtn.textContent = 'نسخ الإحداثيات';
      }, 1500);
    } catch {
      copyBtn.textContent = 'تعذر النسخ';
    }
  });

  function accuracyMeta(meters) {
    const rounded = Math.round(meters);
    if (rounded <= 30) return { label: `±${rounded} م • دقة عالية`, cls: 'acc-high' };
    if (rounded <= 120) return { label: `±${rounded} م • دقة متوسطة`, cls: 'acc-mid' };
    return { label: `±${rounded} م • تقريبية`, cls: 'acc-low' };
  }

  async function render() {
    const { data: { session } } = await client.auth.getSession();
    if (!session) {
      loginBox.hidden = false;
      dashboard.hidden = true;
      return;
    }

    loginBox.hidden = true;
    dashboard.hidden = false;
    $('rows').innerHTML = '<div class="empty">جارٍ تحميل المشاركات…</div>';

    const { data, error } = await client
      .from('location_shares')
      .select('*')
      .order('captured_at', { ascending: false })
      .limit(100);

    if (error) {
      $('rows').innerHTML = `<div class="empty error">${escapeHtml(error.message)}</div>`;
      return;
    }

    $('count').textContent = `${data.length} مشاركة (أحدث 100 سجل)`;
    $('statTotal').textContent = String(data.length);

    if (!data.length) {
      $('statAvgAcc').textContent = '—';
      $('statLatest').textContent = '—';
      $('rows').innerHTML = '<div class="empty">لا توجد مشاركات حتى الآن. أرسل رابط صفحة المشاركة لشخص يوافق على مشاركة موقعه.</div>';
      return;
    }

    const avgAccuracy = Math.round(
      data.reduce((sum, item) => sum + Number(item.accuracy_m || 0), 0) / data.length
    );
    $('statAvgAcc').textContent = `± ${avgAccuracy} م`;
    $('statLatest').textContent = new Date(data[0].captured_at).toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit'
    });

    $('rows').innerHTML = data
      .map((row) => {
        const lat = Number(row.latitude).toFixed(6);
        const lon = Number(row.longitude).toFixed(6);
        const coords = `${lat}, ${lon}`;
        const acc = accuracyMeta(row.accuracy_m);
        const map = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(row.latitude)}&mlon=${encodeURIComponent(row.longitude)}#map=18/${encodeURIComponent(row.latitude)}/${encodeURIComponent(row.longitude)}`;
        const captured = new Date(row.captured_at).toLocaleString('ar-EG');

        return `
          <article class="record">
            <div class="record-main">
              <div class="record-top">
                <strong>مشاركة موقع #${escapeHtml(row.id)}</strong>
                <span class="acc-badge ${acc.cls}">${escapeHtml(acc.label)}</span>
              </div>
              <div class="record-meta">
                <span>${escapeHtml(coords)}</span>
                <span>${escapeHtml(captured)}</span>
              </div>
            </div>
            <div class="record-actions">
              <button type="button" class="record-btn" data-copy="${escapeHtml(coords)}">نسخ الإحداثيات</button>
              <a class="record-btn" href="${map}" target="_blank" rel="noopener">الخريطة ↗</a>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

  render();
})();
