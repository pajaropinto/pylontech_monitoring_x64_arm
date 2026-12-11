// === PESTAÑA GRÁFICAS ===
// Pide a la app (/api/history) los datos del histórico y dibuja las gráficas
// en SVG, sin librerías externas. Periodos: 1d 1w 1m 3m 6m 1y.

const CHARTS_SYSTEM = [
    { id: 'soc', title: 'SOC del sistema' },
    { id: 'potencia', title: 'Potencia (+ carga / − descarga)', zero: true },
    { id: 'tension', title: 'Tensión' },
    { id: 'corriente', title: 'Corriente (+ carga / − descarga)', zero: true },
    { id: 'energia', title: 'Energía almacenada' },
    { id: 'temperatura', title: 'Temperatura de las baterías' },
    { id: 'soc_baterias', title: 'SOC de cada batería', wide: true },
    { id: 'desequilibrio_baterias', title: 'Desequilibrio de celdas de cada batería', wide: true },
];
const CHARTS_BATTERY = [
    { id: 'soc', title: 'SOC' },
    { id: 'potencia', title: 'Potencia (+ carga / − descarga)', zero: true },
    { id: 'tension', title: 'Tensión' },
    { id: 'corriente', title: 'Corriente (+ carga / − descarga)', zero: true },
    { id: 'celdas', title: 'Celda más baja y más alta' },
    { id: 'desequilibrio', title: 'Desequilibrio de celdas' },
    { id: 'temperatura', title: 'Temperatura' },
    { id: 'energia', title: 'Energía almacenada' },
];

let chartsRange = '1d';
let chartsScope = 0;          // 0 = sistema, N = batería N
let chartsTimer = null;
let chartsLoadId = 0;

function chartsInit() {
    const sel = document.getElementById('chartsScope');
    if (!sel || sel.dataset.ready) return;
    sel.dataset.ready = '1';
    const n = (typeof liveNumBatteries !== 'undefined' && liveNumBatteries) || 15;
    let opts = '<option value="0">Sistema</option>';
    for (let i = 1; i <= n; i++) opts += `<option value="${i}">Batería ${i}</option>`;
    sel.innerHTML = opts;
    sel.addEventListener('change', () => { chartsScope = parseInt(sel.value, 10) || 0; chartsLoad(); });
    document.querySelectorAll('#chartsRange button').forEach(b => {
        b.addEventListener('click', () => {
            chartsRange = b.dataset.range;
            document.querySelectorAll('#chartsRange button').forEach(x => x.classList.toggle('active', x === b));
            chartsLoad();
        });
    });
}

function chartsShown() {
    chartsInit();
    chartsLoad();
    if (!chartsTimer) {
        chartsTimer = setInterval(() => {
            if (!document.hidden && tabVisible('tab6')) chartsLoad(true);
        }, 60000);
    }
}

async function chartsLoad(quiet) {
    const grid = document.getElementById('chartsGrid');
    const list = chartsScope ? CHARTS_BATTERY : CHARTS_SYSTEM;
    const loadId = ++chartsLoadId;
    if (!quiet || !grid.dataset.key || grid.dataset.key !== chartsScope + '|' + chartsRange) {
        grid.dataset.key = chartsScope + '|' + chartsRange;
        grid.innerHTML = list.map(c => `
            <section class="card chart-card${c.wide ? ' wide' : ''}" id="chart_${c.id}">
                <div class="chart-head"><h3>${esc(window.t(c.title))}</h3><span class="chart-last"></span></div>
                <div class="chart-body"><p class="chart-msg">Cargando...</p></div>
            </section>`).join('');
    }
    document.getElementById('chartsMsg').textContent = '';
    for (const c of list) {
        if (loadId !== chartsLoadId) return; // el usuario cambió de periodo o batería
        try {
            const r = await fetch(`/api/history?chart=${c.id}&bat=${chartsScope}&range=${chartsRange}`);
            const d = await r.json();
            if (loadId !== chartsLoadId) return;
            const card = document.getElementById('chart_' + c.id);
            if (!card) continue;
            if (!r.ok) {
                card.querySelector('.chart-body').innerHTML = `<p class="chart-msg">${esc(d.error || ('Error ' + r.status))}</p>`;
                if (r.status === 503) document.getElementById('chartsMsg').textContent = d.error || '';
                continue;
            }
            drawChart(card, d, c);
        } catch (e) {
            const card = document.getElementById('chart_' + c.id);
            if (card) card.querySelector('.chart-body').innerHTML = '<p class="chart-msg">Sin conexión con la aplicación</p>';
        }
    }
}

// Colores de las líneas: una sola serie = acento; varias = paleta repartida
function seriesColor(i, n) {
    if (n === 1) return 'var(--accent)';
    if (n === 2) return ['var(--info)', 'var(--warn)'][i];
    const hue = Math.round((i * 360 / n + 200) % 360);
    return `hsl(${hue} 70% 50%)`;
}

function niceTicks(min, max, count) {
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    const raw = span / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= count) || 10 * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
    return { lo, hi, ticks, step };
}

// Decimales de cada unidad (valor actual y ventana de información)
const UNIT_DEC = { '%': 1, 'W': 0, 'V': 2, 'A': 1, 'kWh': 2, '°C': 1, 'mV': 0 };
function fmtVal(v, unit) {
    const dec = UNIT_DEC[unit] !== undefined ? UNIT_DEC[unit] : 2;
    return v.toLocaleString(window.LOCALE || 'es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function fmtNum(v, step) {
    const dec = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
    return v.toLocaleString(window.LOCALE || 'es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

const MESES = window.LANG === 'en'
    ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    : ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function fmtTime(t, range, full) {
    const d = new Date(t * 1000);
    const p2 = n => String(n).padStart(2, '0');
    const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    const dm = `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
    if (full) {
        // en periodos largos cada punto es un día o unas horas: sin minutos
        if (range === '1y') return `${dm}/${d.getFullYear()}`;
        return `${dm}/${d.getFullYear()} ${hm}`;
    }
    if (range === '1d') return hm;
    if (range === '1w') return `${d.getDate()} ${MESES[d.getMonth()]} ${hm}`;
    if (range === '1y') return `${MESES[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
    return `${d.getDate()} ${MESES[d.getMonth()]}`;
}

// Al cambiar el tamaño de la ventana se redibujan con el ancho real
let chartsResizeTimer = null;
window.addEventListener('resize', () => {
    clearTimeout(chartsResizeTimer);
    chartsResizeTimer = setTimeout(() => {
        document.querySelectorAll('.chart-card').forEach(card => {
            if (card._chart) drawChart(card, card._chart.d, card._chart.def);
        });
    }, 200);
});

function drawChart(card, d, def) {
    card._chart = { d, def };
    const body = card.querySelector('.chart-body');
    const series = (d.series || []).filter(s => s.points && s.points.length);
    const lastEl = card.querySelector('.chart-last');
    if (!series.length) {
        body.innerHTML = '<p class="chart-msg">Todavía no hay datos de este periodo</p>';
        lastEl.textContent = '';
        return;
    }
    // Tamaño real en píxeles (la letra no crece con el ancho)
    const W = Math.max(300, Math.round(body.clientWidth || 700));
    const H = def.wide ? 300 : 240, L = 56, R = 12, T = 12, B = 28;
    let ymin = Infinity, ymax = -Infinity;
    series.forEach(s => {
        s.points.forEach(p => { if (p[1] < ymin) ymin = p[1]; if (p[1] > ymax) ymax = p[1]; });
        (s.band || []).forEach(p => { if (p[1] < ymin) ymin = p[1]; if (p[2] > ymax) ymax = p[2]; });
    });
    if (def.zero) { ymin = Math.min(ymin, 0); ymax = Math.max(ymax, 0); }
    const yt = niceTicks(ymin, ymax, 5);
    const x0 = d.start, x1 = d.end;
    const X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
    const Y = v => T + (yt.hi - v) / (yt.hi - yt.lo) * (H - T - B);

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" class="chart-svg">`;
    yt.ticks.forEach(v => {
        const y = Y(v);
        svg += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid${v === 0 && def.zero ? ' zero' : ''}"/>`;
        svg += `<text x="${L - 6}" y="${y + 4}" class="ylab">${fmtNum(v, yt.step)}</text>`;
    });
    const nx = Math.max(2, Math.min(10, Math.floor((W - L) / (chartsRange === '1w' ? 150 : 110))));
    for (let k = 0; k <= nx; k++) {
        const t = x0 + (x1 - x0) * k / nx;
        const x = X(t);
        svg += `<line x1="${x}" x2="${x}" y1="${T}" y2="${H - B}" class="grid v"/>`;
        svg += `<text x="${x}" y="${H - 8}" class="xlab" text-anchor="${k === 0 ? 'start' : (k === nx ? 'end' : 'middle')}">${fmtTime(t, chartsRange)}</text>`;
    }
    const gap = (d.step || 60) * 2.5;
    // Banda sombreada: mínimo y máximo de cada intervalo (periodos de 1w o más)
    series.forEach((s, i) => {
        if (!s.band || !s.band.length) return;
        let segs = [], cur = [], prev = null;
        s.band.forEach(p => {
            if (prev !== null && p[0] - prev > gap) { segs.push(cur); cur = []; }
            cur.push(p); prev = p[0];
        });
        segs.push(cur);
        segs.forEach(seg => {
            if (seg.length < 2) return;
            const top = seg.map(p => `${X(p[0]).toFixed(1)},${Y(p[2]).toFixed(1)}`);
            const bot = seg.slice().reverse().map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`);
            svg += `<polygon points="${top.concat(bot).join(' ')}" class="band" style="fill:${seriesColor(i, series.length)}"/>`;
        });
    });
    series.forEach((s, i) => {
        let path = '', prev = null;
        s.points.forEach(p => {
            path += (prev === null || p[0] - prev > gap ? 'M' : 'L') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1) + ' ';
            prev = p[0];
        });
        svg += `<path d="${path}" class="line" style="stroke:${seriesColor(i, series.length)}"/>`;
    });
    svg += `<line class="cursor" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/>`;
    svg += `<rect class="hover" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/>`;
    svg += '</svg>';

    let legend = '';
    if (series.length > 1) {
        legend = '<div class="chart-legend">' + series.map((s, i) =>
            `<span><i style="background:${seriesColor(i, series.length)}"></i>${esc(window.t(s.name))}</span>`).join('') + '</div>';
    }
    body.innerHTML = svg + legend + '<div class="chart-tip" style="display:none"></div>';

    // Último valor junto al título (si es una sola línea)
    if (series.length === 1) {
        const p = series[0].points[series[0].points.length - 1];
        lastEl.textContent = `${fmtVal(p[1], d.unit)} ${d.unit}`;
    } else lastEl.textContent = d.unit;

    // Información al pasar el ratón / el dedo
    const svgEl = body.querySelector('svg');
    const cursor = svgEl.querySelector('.cursor');
    const tip = body.querySelector('.chart-tip');
    const move = ev => {
        const rect = svgEl.getBoundingClientRect();
        const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left;
        const sx = cx;
        const t = x0 + (sx - L) / (W - L - R) * (x1 - x0);
        let rows = [], tShown = null;
        series.forEach((s, i) => {
            let best = null;
            for (const p of s.points) if (best === null || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
            if (best && Math.abs(best[0] - t) <= gap) {
                tShown = tShown || best[0];
                const bd = (s.band || []).find(p => p[0] === best[0]);
                rows.push({ name: s.name, v: best[1], c: seriesColor(i, series.length), b: bd });
            }
        });
        if (!rows.length) { tip.style.display = 'none'; cursor.style.display = 'none'; return; }
        if (series.length > 2) rows.sort((a, b) => b.v - a.v);
        cursor.setAttribute('x1', X(tShown)); cursor.setAttribute('x2', X(tShown));
        cursor.style.display = '';
        tip.innerHTML = `<b>${fmtTime(tShown, chartsRange, true)}</b>` + rows.map(r =>
            `<div><i style="background:${r.c}"></i>${esc(window.t(r.name))}${r.b ? window.L(' (media)', ' (average)') : ''}: <b>${fmtVal(r.v, d.unit)}</b> ${esc(d.unit)}</div>` +
            (r.b ? `<div class="tip-sub">${window.L('mín.', 'min.')} ${fmtVal(r.b[1], d.unit)} · ${window.L('máx.', 'max.')} ${fmtVal(r.b[2], d.unit)} ${esc(d.unit)}</div>` : '')).join('');
        tip.style.display = 'block';
        const left = Math.min(Math.max(cx + 12, 0), rect.width - tip.offsetWidth - 4);
        tip.style.left = (cx + 12 + tip.offsetWidth > rect.width ? cx - tip.offsetWidth - 12 : left) + 'px';
    };
    const leave = () => { tip.style.display = 'none'; cursor.style.display = 'none'; };
    const hover = svgEl.querySelector('.hover');
    hover.addEventListener('mousemove', move);
    hover.addEventListener('touchmove', move, { passive: true });
    hover.addEventListener('mouseleave', leave);
}
