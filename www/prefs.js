// Preferencias de presentación (5.3): modo día/noche e idioma.
// - Tema: lo elige cada navegador (Auto / Día / Noche) y se guarda en localStorage.
// - Idioma: es de la aplicación (Configuración → "Idioma de la aplicación"); el
//   servidor lo da en /api/lang (público, también para la pantalla de acceso) y
//   se guarda en localStorage para pintar la página ya en el idioma correcto.
// La web está escrita en español; en inglés se traducen los textos al vuelo
// con el diccionario EN (texto exacto) y las reglas RX (textos con números).
(function () {
    // ---------- Tema ----------
    const THEMES = ['auto', 'light', 'dark'];
    function applyTheme(th) {
        if (th === 'light' || th === 'dark') document.documentElement.setAttribute('data-theme', th);
        else document.documentElement.removeAttribute('data-theme');
    }
    window.getTheme = () => localStorage.getItem('pylon_theme') || 'auto';
    window.setTheme = th => {
        localStorage.setItem('pylon_theme', th);
        applyTheme(th);
        updateThemeButton();
    };
    window.cycleTheme = () => setTheme(THEMES[(THEMES.indexOf(getTheme()) + 1) % THEMES.length]);
    const THEME_ICON = {
        auto: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
        light: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
        dark: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
    };
    const THEME_TXT = { auto: 'Auto', light: 'Día', dark: 'Noche' };
    function updateThemeButton() {
        document.querySelectorAll('.theme-btn').forEach(b => {
            const th = getTheme();
            b.innerHTML = THEME_ICON[th] + '<span>' + THEME_TXT[th] + '</span>';
            b.title = 'Modo de visualización: Auto (según el sistema) → Día → Noche';
        });
    }
    window.updateThemeButton = updateThemeButton;
    applyTheme(getTheme());

    // ---------- Idioma ----------
    const LANG = localStorage.getItem('pylon_lang') === 'en' ? 'en' : 'es';
    window.LANG = LANG;
    window.LOCALE = LANG === 'en' ? 'en-GB' : 'es-ES';
    window.L = (es, en) => (LANG === 'en' ? en : es);
    document.documentElement.lang = LANG;

    // Comprobar con el servidor; si el idioma ha cambiado, recargar una vez.
    fetch('/api/lang').then(r => r.ok ? r.json() : null).then(j => {
        if (!j || (j.lang !== 'es' && j.lang !== 'en')) return;
        localStorage.setItem('pylon_lang', j.lang);
        if (j.lang !== LANG) location.reload();
    }).catch(() => { });

    const EN = {
        // Cabecera, pestañas, avisos
        'Monitor Pylontech': 'Pylontech Monitor',
        'Acceso - Monitor Pylontech': 'Sign in - Pylontech Monitor',
        'Salir': 'Log out',
        'Auto': 'Auto', 'Día': 'Day', 'Noche': 'Night',
        'Modo de visualización: Auto (según el sistema) → Día → Noche': 'Display mode: Auto (follow the system) → Day → Night',
        'MQTT activo': 'MQTT active', 'MQTT en error': 'MQTT error', 'MQTT desactivado': 'MQTT disabled',
        'MQTT conectando…': 'MQTT connecting…', 'Sin conexión con la app': 'No connection to the app',
        'Estás usando la contraseña por defecto (admin/admin). Cámbiala en la pestaña Usuarios.':
            'You are using the default password (admin/admin). Change it in the Users tab.',
        'Totales': 'Totals', 'Baterías': 'Batteries', 'Gráficas': 'Charts', 'Configuración': 'Settings', 'Usuarios': 'Users',
        // Totales
        'Totales del sistema': 'System totals',
        'Voltaje (V)': 'Voltage (V)', 'Corriente (A)': 'Current (A)', 'Temperatura (°C)': 'Temperature (°C)',
        'Potencia (W)': 'Power (W)', 'Energía (kWh)': 'Energy (kWh)', 'Estado': 'Status',
        'Cap. restante (Ah)': 'Remaining cap. (Ah)', 'Ciclos': 'Cycles', 'SOH mín. (%)': 'Min. SOH (%)',
        'Δ celdas máx. (mV)': 'Max. cell Δ (mV)', 'Alarma voltaje': 'Voltage alarm', 'Alarma corriente': 'Current alarm',
        'Alarma temperatura': 'Temperature alarm', 'Alarma SOC': 'SOC alarm', 'Alarma deseq.': 'Imbalance alarm',
        'Alarma BMS': 'BMS alarm', 'Alarma comunicación': 'Comm. alarm', 'Alarma general': 'General alarm',
        'Capacidad de las baterías': 'Battery capacity',
        'Nominal del fabricante · útil = nominal × profundidad de descarga × SOH':
            'Manufacturer nominal · usable = nominal × depth of discharge × SOH',
        'Suma de la capacidad nominal que da el fabricante para cada modelo': 'Sum of the manufacturer nominal capacity of each model',
        'Capacidad ideal (kWh)': 'Ideal capacity (kWh)',
        'Ideal × profundidad de descarga útil × SOH de cada batería': 'Ideal × usable depth of discharge × SOH of each battery',
        'Capacidad real (kWh)': 'Real capacity (kWh)', 'Capacidad real × SOC del sistema': 'Real capacity × system SOC',
        'Capacidad restante (kWh)': 'Remaining capacity (kWh)', 'Capacidad real − capacidad restante': 'Real capacity − remaining capacity',
        'Capacidad consumida (kWh)': 'Used capacity (kWh)', 'Capacidad restante ÷ capacidad real': 'Remaining capacity ÷ real capacity',
        '% Capacidad restante': '% Remaining capacity', 'Capacidad consumida ÷ capacidad real': 'Used capacity ÷ real capacity',
        '% Capacidad consumida': '% Used capacity',
        'Totales por batería': 'Totals per battery', 'Batería': 'Battery', 'Δ celdas (mV)': 'Cell Δ (mV)',
        'Alarma V': 'V alarm', 'Alarma I': 'I alarm', 'Alarma T': 'T alarm', 'Alarma com.': 'Comm. alarm',
        'Carga': 'Charging', 'Descarga': 'Discharging', 'Inactiva': 'Idle', 'Sin comunicación': 'No communication',
        'Cargando': 'Charging', 'Descargando': 'Discharging',
        'ALARMA': 'ALARM',
        'Esperando la primera lectura de las baterías...': 'Waiting for the first battery reading...',
        'Sin conexión con la aplicación': 'No connection to the application',
        // Baterías
        'Cargando datos de baterías...': 'Loading battery data...', 'Celda': 'Cell', 'Temp. (°C)': 'Temp. (°C)',
        'Balance': 'Balance', 'Sí': 'Yes', 'Esperando datos...': 'Waiting for data...',
        'Sin comunicación con esta batería': 'No communication with this battery',
        'Error al cargar la configuración': 'Error loading the settings',
        // Configuración
        'Configuración del sistema': 'System settings', 'Baterías y consola': 'Batteries and console',
        'Número de baterías instaladas (1-16):': 'Number of installed batteries (1-16):',
        'IP del interface TCP/Serial:': 'TCP/Serial interface IP:', 'Puerto del interface TCP/Serial:': 'TCP/Serial interface port:',
        'Pausa entre órdenes a la consola (ms):': 'Pause between console commands (ms):',
        'Revisar configuración y ciclos cada (min):': 'Check settings and cycles every (min):',
        'Leer ciclos cada (horas):': 'Read cycles every (hours):',
        'Baterías con detalle de celdas por ciclo:': 'Batteries with cell detail per cycle:',
        'Alarmas': 'Alarms', 'Umbral alarma de desequilibrio de celdas (mV):': 'Cell imbalance alarm threshold (mV):',
        'Fallos seguidos para alarma de comunicación:': 'Consecutive failures for the communication alarm:',
        'Profundidad de descarga útil para la capacidad real (%, fabricante: 95):': 'Usable depth of discharge for the real capacity (%, manufacturer: 95):',
        'Umbral alarma de SOC (puntos sobre la mediana de las de su mismo modelo):': 'SOC alarm threshold (points from the median of the same model):',
        'MQTT y Home Assistant': 'MQTT and Home Assistant', 'Publicar en MQTT:': 'Publish to MQTT:',
        'IP del Broker MQTT:': 'MQTT broker IP:', 'Puerto MQTT:': 'MQTT port:', 'Usuario MQTT:': 'MQTT user:',
        'Contraseña MQTT:': 'MQTT password:', 'Publicar totales en MQTT cada (s):': 'Publish totals to MQTT every (s):',
        'Topic base de los datos:': 'Data base topic:', 'Autodescubrimiento Home Assistant:': 'Home Assistant discovery:',
        'Prefijo de autodescubrimiento:': 'Discovery prefix:', 'Autodescubrir también las celdas:': 'Also discover the cells:',
        'Presentación': 'Display', 'Idioma de la aplicación:': 'Application language:',
        'Español': 'Spanish', 'Inglés': 'English',
        'Cargar': 'Load', 'Salvar': 'Save',
        '(guardada; dejar vacío para no cambiarla)': '(saved; leave empty to keep it)', '(sin contraseña)': '(no password)',
        'Configuración cargada correctamente.': 'Settings loaded.', 'Configuración guardada correctamente.': 'Settings saved.',
        // Gráficas
        'Qué mostrar': 'What to show', 'Periodo': 'Period', 'Sistema': 'System', 'Cargando...': 'Loading...',
        'Todavía no hay datos de este periodo': 'No data for this period yet',
        'SOC del sistema': 'System SOC', 'Potencia (+ carga / − descarga)': 'Power (+ charge / − discharge)',
        'Tensión': 'Voltage', 'Corriente (+ carga / − descarga)': 'Current (+ charge / − discharge)',
        'Energía almacenada': 'Stored energy', 'Temperatura de las baterías': 'Battery temperature',
        'SOC de cada batería': 'SOC of each battery', 'Desequilibrio de celdas de cada batería': 'Cell imbalance of each battery',
        'Celda más baja y más alta': 'Lowest and highest cell', 'Desequilibrio de celdas': 'Cell imbalance',
        'Temperatura': 'Temperature', 'Media': 'Average', 'Máxima': 'Maximum', 'Máximo': 'Maximum', 'Mínima': 'Minimum',
        'Celda más alta': 'Highest cell', 'Celda más baja': 'Lowest cell', 'Celdas': 'Cells', 'Corriente': 'Current',
        'Desequilibrio': 'Imbalance', 'Potencia': 'Power',
        // Usuarios y acceso
        'Cambiar mi contraseña': 'Change my password', 'Contraseña actual:': 'Current password:',
        'Contraseña nueva (mín. 4 caracteres):': 'New password (min. 4 characters):',
        'Repetir contraseña nueva:': 'Repeat new password:', 'Cambiar contraseña': 'Change password',
        'Usuario': 'User', 'Categoría': 'Role', 'Acciones': 'Actions', 'Añadir o modificar usuario': 'Add or edit user',
        'Usuario:': 'User:', 'Categoría:': 'Role:', 'user (solo ver)': 'user (view only)', 'admin (todo)': 'admin (everything)',
        'Contraseña:': 'Password:', 'Guardar usuario': 'Save user', 'Editar': 'Edit', 'Eliminar': 'Delete',
        'Las contraseñas nuevas no coinciden': 'The new passwords do not match', 'Contraseña cambiada': 'Password changed',
        'Usuario guardado': 'User saved', 'Usuario eliminado': 'User deleted',
        'Inicia sesión para continuar': 'Sign in to continue', 'Contraseña': 'Password', 'Entrar': 'Sign in',
        // Mensajes del servidor
        'No autenticado': 'Not authenticated', 'Se necesita categoría admin': 'Admin role required',
        'No se pudo guardar la configuración': 'The settings could not be saved', 'Petición no válida': 'Invalid request',
        'Nombre no válido (1-32 caracteres: letras, números, _ . -)': 'Invalid name (1-32 characters: letters, numbers, _ . -)',
        'Categoría no válida (user o admin)': 'Invalid role (user or admin)',
        'La contraseña debe tener al menos 4 caracteres': 'The password must have at least 4 characters',
        'Demasiados usuarios': 'Too many users', 'Debe quedar al menos un administrador': 'At least one administrator must remain',
        'El usuario no existe': 'The user does not exist', 'La contraseña actual no es correcta': 'The current password is not correct',
        'Demasiados intentos fallidos. Espera unos segundos.': 'Too many failed attempts. Wait a few seconds.',
        'Usuario o contraseña incorrectos': 'Wrong user or password',
        'La profundidad de descarga útil debe estar entre 50 y 100 %': 'The usable depth of discharge must be between 50 and 100 %',
        'El broker rechaza el usuario o la contraseña': 'The broker rejects the user or password',
        'El broker no responde a la conexión MQTT': 'The broker does not answer the MQTT connection',
        'Se ha perdido la conexión con el broker': 'The connection to the broker was lost',
        'Publicación MQTT desactivada en Configuración': 'MQTT publishing disabled in Settings',
        'Conectando con el broker...': 'Connecting to the broker...',
    };
    const RX = [
        [/^Batería (\d+)$/, 'Battery $1'],
        [/^Celda (\d+):/, 'Cell $1:'],
        [/^Celdas en alarma \((\d+)\):$/, 'Cells in alarm ($1):'],
        [/^En línea · datos de hace (\d+) s$/, 'Online · data from $1 s ago'],
        [/^Sin datos nuevos desde hace (\d+) s \(revisa el conversor de las baterías\)$/, 'No new data for $1 s (check the battery converter)'],
        [/^Firmware principal (.+)$/, 'Main firmware $1'],
        [/^Falta el campo (.+)$/, 'Missing field $1'],
        [/^(\S+) debe ser un número entero$/, '$1 must be an integer'],
        [/^(\S+) debe ser un número$/, '$1 must be a number'],
        [/^(\S+) debe estar entre (\S+) y (\S+)$/, '$1 must be between $2 and $3'],
        [/^(\S+) debe ser una dirección IPv4 válida$/, '$1 must be a valid IPv4 address'],
        [/^(\S+) debe ser verdadero\/falso$/, '$1 must be true/false'],
        [/^(\S+) no es un topic válido .*$/, '$1 is not a valid topic (no # or +, no spaces, no leading or trailing /)'],
        [/^No se puede conectar con el broker (.+)$/, 'Cannot connect to the broker $1'],
        [/^Conectado a (.+)$/, 'Connected to $1'],
        [/^Falló la publicación en (.+)$/, 'Publishing failed on $1'],
        [/^El broker rechaza la conexión \(código (\d+)\)$/, 'The broker rejects the connection (code $1)'],
        [/^Error al salvar: (.*)$/, m => 'Error saving: ' + t(m.replace(/^Error al salvar: /, ''))],
        [/^Error al cargar la configuración: (.*)$/, 'Error loading the settings: $1'],
    ];
    function tr(s) {
        if (LANG !== 'en' || !s) return s;
        const k = s.trim();
        if (!k) return s;
        if (Object.prototype.hasOwnProperty.call(EN, k)) return s.replace(k, EN[k]);
        for (const [re, rep] of RX) {
            if (re.test(k)) return s.replace(k, typeof rep === 'function' ? rep(k) : k.replace(re, rep));
        }
        return s;
    }
    window.t = tr;
    if (LANG !== 'en') return;

    const ATTRS = ['title', 'placeholder', 'aria-label'];
    function trEl(el) {
        for (const a of ATTRS) {
            const v = el.getAttribute && el.getAttribute(a);
            if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n); }
        }
    }
    function trTree(root) {
        if (root.nodeType === 3) {
            const n = tr(root.nodeValue);
            if (n !== root.nodeValue) root.nodeValue = n;
            return;
        }
        if (root.nodeType !== 1) return;
        if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
        trEl(root);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        let node;
        while ((node = w.nextNode())) {
            if (node.nodeType === 3) {
                const p = node.parentNode;
                if (p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE')) continue;
                const n = tr(node.nodeValue);
                if (n !== node.nodeValue) node.nodeValue = n;
            } else trEl(node);
        }
    }
    const obs = new MutationObserver(muts => {
        for (const m of muts) {
            if (m.type === 'childList') m.addedNodes.forEach(trTree);
            else if (m.type === 'characterData') trTree(m.target);
            else if (m.type === 'attributes') trEl(m.target);
        }
    });
    obs.observe(document.documentElement, {
        childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS
    });
    document.title = tr(document.title);
    document.addEventListener('DOMContentLoaded', () => { document.title = tr(document.title); trTree(document.body); });
})();
document.addEventListener('DOMContentLoaded', () => window.updateThemeButton && window.updateThemeButton());
