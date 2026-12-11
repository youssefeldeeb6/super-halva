(() => {
  const $ = (id) => document.getElementById(id);
  const button = $('locate');
  const status = $('status');
  const message = $('message');
  const config = window.GEOTRACK_CONFIG || {};
  const configured = config.supabaseUrl?.startsWith('https://') && config.supabaseAnonKey && !config.supabaseAnonKey.includes('YOUR_');
  const supabase = configured ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;

  function showPosition(position) {
    const { latitude, longitude, accuracy } = position.coords;
    const capturedAt = new Date(position.timestamp || Date.now()).toISOString();
    $('lat').textContent = latitude.toFixed(7);
    $('lon').textContent = longitude.toFixed(7);
    $('accuracy').textContent = `± ${Math.round(accuracy)} متر`;
    $('time').textContent = new Date(capturedAt).toLocaleString('ar-EG');
    $('map').href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
    $('details').hidden = false;
    return { latitude, longitude, accuracy_m: accuracy, captured_at: capturedAt };
  }

  button.addEventListener('click', () => {
    if (!$('consent').checked) {
      message.textContent = 'من فضلك وافق على مشاركة الموقع أولًا.';
      return;
    }
    if (!navigator.geolocation) {
      message.textContent = 'المتصفح لا يدعم تحديد الموقع.';
      return;
    }
    button.disabled = true;
    status.textContent = 'جارٍ تحديد الموقع…';
    message.textContent = 'قد يستغرق تحديد GPS الدقيق عدة ثوانٍ. تأكد من تفعيل خدمات الموقع.';
    navigator.geolocation.getCurrentPosition(async (position) => {
      const record = showPosition(position);
      if (supabase) {
        const { error } = await supabase.from('location_shares').insert(record);
        if (error) {
          status.textContent = 'تم تحديد الموقع ولم يُحفظ';
          message.textContent = `تعذر الحفظ في قاعدة البيانات: ${error.message}`;
        } else {
          status.textContent = 'تمت المشاركة بنجاح';
          message.textContent = 'تم تحديد موقعك وحفظه في لوحة الإدارة بموافقتك.';
        }
      } else {
        status.textContent = 'تم تحديد الموقع محليًا';
        message.textContent = 'تم تحديد موقعك على هذا الجهاز. لإرساله إلى لوحة الإدارة، أكمل إعداد Supabase في config.js.';
      }
      button.disabled = false;
    }, (error) => {
      const errors = {1:'تم رفض إذن الموقع. اسمح للموقع من إعدادات المتصفح.',2:'تعذر تحديد الموقع. تحقق من GPS أو الشبكة.',3:'انتهت مهلة تحديد الموقع. حاول مرة أخرى.'};
      status.textContent = 'لم يتم تحديد الموقع';
      message.textContent = errors[error.code] || 'حدث خطأ أثناء تحديد الموقع.';
      button.disabled = false;
    }, { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 });
  });
})();
