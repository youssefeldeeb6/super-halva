(() => {
  const $ = (id) => document.getElementById(id);
  const config = window.GEOTRACK_CONFIG || {};
  const configured = config.supabaseUrl?.startsWith('https://') && config.supabaseAnonKey && !config.supabaseAnonKey.includes('YOUR_');
  const client = configured ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
  const loginBox = $('loginBox'), dashboard = $('dashboard');
  if (!client) {
    $('loginMsg').textContent = 'أكمل إعداد config.js وربط Supabase أولًا. راجع README.md.';
    $('login').disabled = true;
    return;
  }
  $('login').addEventListener('click', async () => {
    $('loginMsg').textContent = 'جارٍ تسجيل الدخول…';
    const { error } = await client.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
    if (error) { $('loginMsg').textContent = error.message; $('loginMsg').classList.add('error'); return; }
    $('loginMsg').classList.remove('error'); await render();
  });
  $('logout').addEventListener('click', async () => { await client.auth.signOut(); dashboard.hidden = true; loginBox.hidden = false; });
  $('refresh').addEventListener('click', render);
  async function render() {
    const { data: { session } } = await client.auth.getSession();
    if (!session) { loginBox.hidden = false; dashboard.hidden = true; return; }
    loginBox.hidden = true; dashboard.hidden = false;
    $('rows').innerHTML = '<div class="empty">جارٍ تحميل المشاركات…</div>';
    const { data, error } = await client.from('location_shares').select('*').order('captured_at', { ascending: false }).limit(100);
    if (error) { $('rows').innerHTML = `<div class="empty error">${escapeHtml(error.message)}</div>`; return; }
    $('count').textContent = `${data.length} مشاركة (آخر 100 مشاركة)`;
    if (!data.length) { $('rows').innerHTML = '<div class="empty">لا توجد مشاركات حتى الآن. أرسل رابط صفحة المشاركة لشخص يوافق على مشاركة موقعه.</div>'; return; }
    $('rows').innerHTML = data.map(row => {
      const map = `https://www.openstreetmap.org/?mlat=${encodeURIComponent(row.latitude)}&mlon=${encodeURIComponent(row.longitude)}#map=18/${row.latitude}/${row.longitude}`;
      return `<article class="record"><div><strong>مشاركة موقع</strong><small>خط العرض: ${Number(row.latitude).toFixed(7)} | خط الطول: ${Number(row.longitude).toFixed(7)}</small><small>الدقة التقريبية: ±${Math.round(row.accuracy_m)} متر</small><small>الوقت: ${new Date(row.captured_at).toLocaleString('ar-EG')}</small></div><div><a href="${map}" target="_blank" rel="noopener">عرض على الخريطة ↗</a></div></article>`;
    }).join('');
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  render();
})();
