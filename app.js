(() => {
  const $ = (id) => document.getElementById(id);
  const button = $('locate');
  const locateLabel = $('locateLabel');
  const status = $('status');
  const message = $('message');
  const copyBtn = $('copyCoords');
  const config = window.GEOTRACK_CONFIG || {};
  const configured = config.supabaseUrl?.startsWith('https://') && config.supabaseAnonKey && !config.supabaseAnonKey.includes('YOUR_');
  const supabase = configured ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey) : null;

  let lastCoordsText = '';

  function setStatus(text, state) {
    status.textContent = text;
    status.dataset.state = state;
  }

  function setMessage(text, tone = '') {
    message.textContent = text;
    message.className = tone ? `hint ${tone}` : 'hint';
  }

  function describeAccuracy(meters) {
    const rounded = Math.round(meters);
    if (rounded <= 30) return `± ${rounded} متر (عالية)`;
    if (rounded <= 120) return `± ${rounded} متر (متوسطة)`;
    return `± ${rounded} متر (تقريبية)`;
  }

  function showPosition(position) {
    const { latitude, longitude, accuracy } = position.coords;
    const capturedAt = new Date(position.timestamp || Date.now()).toISOString();
    const delta = 0.0045;
    const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${latitude + delta}`;

    lastCoordsText = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
    $('lat').textContent = latitude.toFixed(7);
    $('lon').textContent = longitude.toFixed(7);
    $('accuracy').textContent = describeAccuracy(accuracy);
    $('time').textContent = new Date(capturedAt).toLocaleString('ar-EG');
    $('map').href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
    $('mapFrame').src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${latitude},${longitude}`)}`;
    $('details').hidden = false;

    return { latitude, longitude, accuracy_m: accuracy, captured_at: capturedAt };
  }

  copyBtn.addEventListener('click', async () => {
    if (!lastCoordsText) return;
    try {
      await navigator.clipboard.writeText(lastCoordsText);
      copyBtn.textContent = 'تم النسخ ✓';
      setTimeout(() => {
        copyBtn.textContent = 'نسخ الإحداثيات';
      }, 1800);
    } catch {
      copyBtn.textContent = 'تعذر النسخ';
      setTimeout(() => {
        copyBtn.textContent = 'نسخ الإحداثيات';
      }, 1800);
    }
  });

  function requestLocation() {
    if (!navigator.geolocation) {
      setStatus('غير مدعوم', 'error');
      setMessage('المتصفح الحالي لا يدعم خدمة تحديد الموقع الجغرافي.', 'error');
      return;
    }

    if (button.disabled) return;

    button.disabled = true;
    button.classList.add('loading');
    locateLabel.textContent = 'جارٍ طلب الإذن وتحديد الموقع…';
    setStatus('جارٍ تحديد الموقع…', 'loading');
    setMessage('اسمح للمتصفح بالوصول إلى موقعك عند ظهور نافذة الطلب. قد يستغرق GPS بضع ثوانٍ.');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const record = showPosition(position);
        if (supabase) {
          const { error } = await supabase.from('location_shares').insert(record);
          if (error) {
            setStatus('تم التحديد ولم يُحفظ', 'warn');
            setMessage(`تم تحديد موقعك لكن تعذر الحفظ في قاعدة البيانات: ${error.message}`, 'error');
          } else {
            setStatus('تمت المشاركة بنجاح', 'success');
            setMessage('تم تحديد موقعك بدقة وإرساله إلى لوحة الإدارة بنجاح.', 'success');
          }
        } else {
          setStatus('تم تحديد الموقع محليًا', 'warn');
          setMessage('تم تحديد موقعك على هذا الجهاز. لإرساله إلى لوحة الإدارة، أكمل إعداد Supabase في config.js.');
        }
        button.disabled = false;
        button.classList.remove('loading');
        locateLabel.textContent = 'تحديث موقعي وإعادة الإرسال';
      },
      (error) => {
        const errors = {
          1: 'تم رفض إذن الموقع. اضغط على أيقونة القفل بجانب رابط الصفحة واسمح بالموقع ثم أعد المحاولة.',
          2: 'تعذر تحديد الموقع حاليًا. تأكد من تفعيل GPS أو الاتصال بالشبكة.',
          3: 'انتهت مهلة تحديد الموقع. حاول مرة أخرى في مكان بإشارة أفضل.'
        };
        setStatus('لم يتم تحديد الموقع', 'error');
        setMessage(errors[error.code] || 'حدث خطأ غير متوقع أثناء تحديد الموقع.', 'error');
        button.disabled = false;
        button.classList.remove('loading');
        locateLabel.textContent = 'إعادة طلب الموقع';
      },
      { enableHighAccuracy: true, timeout: 25000, maximumAge: 0 }
    );
  }

  button.addEventListener('click', requestLocation);
  requestLocation();
})();
