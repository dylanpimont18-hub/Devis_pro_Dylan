// --- 1. DONNÉES PAR DÉFAUT ---
// Prix au m² de surface à peindre (Sp = murs + plafond), support en très bon état.
const defaultCatalog = [
    { id: 1, name: "Protection & bâchage", price: 2, category: "Préparation", preselected: true },
    { id: 2, name: "Lessivage / égrenage", price: 4, category: "Préparation" },
    { id: 3, name: "Rebouchage / enduit partiel", price: 6, category: "Enduits" },
    { id: 4, name: "Ratissage (enduit 2 passes)", price: 18, category: "Enduits" },
    { id: 5, name: "Impression (sous-couche)", price: 7, category: "Peinture", preselected: true },
    { id: 6, name: "Peinture 2 couches (mat / velours)", price: 20, category: "Peinture", preselected: true },
    { id: 7, name: "Peinture lessivable (satin)", price: 24, category: "Peinture" }
];

const defaultProfile = {
    name: "",
    monthlyGoal: 5000,
    coeffs: { bon: 1, moyen: 1.2, mauvais: 1.5 },
    windowPrice: 60,
    acomptePct: 30,
    roundPrices: true
};

const CATEGORIES = ["Préparation", "Enduits", "Peinture", "Divers"];
const LEVELS = [
    { key: 'bon', label: "Très bon état" },
    { key: 'moyen', label: "État moyen" },
    { key: 'mauvais', label: "Mauvais état" }
];
const STATUS_LABELS = { pending: "En attente", accepted: "Acceptée", refused: "Refusée" };

const KEYS = { catalog: 'estim_catalog', estimates: 'estim_history', profile: 'estim_profile', theme: 'painter_theme' };

function load(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch(e) { return fallback; }
}

function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const euro = (n) => Math.round(n).toLocaleString('fr-FR') + " €";
const num = (n, d = 1) => (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('fr-FR');

// --- 2. APPLICATION LOGIQUE ---
const app = {
    data: {
        catalog: load(KEYS.catalog, null) || defaultCatalog.map(i => ({ ...i })),
        estimates: load(KEYS.estimates, []),
        profile: { ...defaultProfile, ...load(KEYS.profile, {}) }
    },
    current: null,
    historyFilter: 'all',
    editingCatalogId: null,

    init() {
        this.data.profile.coeffs = { ...defaultProfile.coeffs, ...this.data.profile.coeffs };
        if(localStorage.getItem(KEYS.theme) === 'dark') document.body.classList.add('dark-mode');
        this.updateDarkModeLabel();
        this.loadProfile();
        this.renderCatalogList();
        this.renderDashboard();
        this.renderHistory();
    },

    // --- PERSISTANCE ---
    persist(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch(e) {
            this.toast("Mémoire pleine : supprimez des photos ou d'anciennes estimations.", "error");
            return false;
        }
    },

    toast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        if(!container) return;
        const icons = { success: 'fa-circle-check', error: 'fa-triangle-exclamation', info: 'fa-circle-info' };
        const div = document.createElement('div');
        div.className = `toast ${type}`;
        div.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${esc(msg)}`;
        container.appendChild(div);
        setTimeout(() => {
            div.style.opacity = '0';
            div.style.transform = 'translateY(20px)';
            setTimeout(() => div.remove(), 300);
        }, 3000);
    },

    nav(viewId) {
        if(viewId !== 'result') this.setClientMode(false);
        document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
        const target = document.getElementById(`view-${viewId}`);
        if(target) target.classList.add('active');
        document.querySelectorAll('.main-nav button').forEach(b => b.classList.remove('active'));
        const navBtn = document.getElementById(`btn-nav-${viewId}`);
        if(navBtn) navBtn.classList.add('active');
        document.getElementById('main-container').scrollTo(0, 0);
        window.scrollTo(0, 0);

        if(viewId === 'dashboard') { this.renderDashboard(); this.renderHistory(); }
    },

    openGPS() {
        const addr = document.getElementById('clientAddress').value;
        if(!addr) return this.toast("L'adresse est vide", "info");
        window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`, '_blank');
    },

    // --- CALCULS ---
    // Surface à peindre approchée à partir de la surface au sol :
    // plafond (S) + murs d'une pièce carrée (périmètre 4√S × hauteur H).
    paintSurface(S, H) {
        S = Math.max(0, parseFloat(S) || 0);
        H = Math.max(0, parseFloat(H) || 0);
        return S + 4 * H * Math.sqrt(S);
    },

    computeEstimate(est) {
        const H = parseFloat(est.height) || 0;
        const floor = est.surfaceMode === 'rooms'
            ? est.rooms.reduce((a, r) => a + (parseFloat(r.surface) || 0), 0)
            : (parseFloat(est.surface) || 0);
        const sp = est.surfaceMode === 'rooms'
            ? est.rooms.reduce((a, r) => a + this.paintSurface(r.surface, H), 0)
            : this.paintSurface(est.surface, H);

        const items = est.items.map(it => ({ ...it, total: it.price * sp }));
        const base = items.reduce((a, it) => a + it.total, 0);
        const pricePerM2 = items.reduce((a, it) => a + it.price, 0);
        const windowsTotal = (parseInt(est.windows) || 0) * (parseFloat(est.windowPrice) || 0);
        const p = this.data.profile;

        const prices = {};
        LEVELS.forEach(l => {
            let v = base * (parseFloat(p.coeffs[l.key]) || 1) + windowsTotal;
            if(p.roundPrices) v = Math.round(v / 10) * 10;
            prices[l.key] = v;
        });
        return { floor, sp, items, base, pricePerM2, windowsTotal, prices };
    },

    // --- ACCUEIL ---
    parseDate(est) {
        if(est.createdAt) return new Date(est.createdAt);
        return new Date(est.id);
    },

    renderDashboard() {
        const div = document.getElementById('dashboard-stats');
        if(!div) return;
        const now = new Date();
        let caMonth = 0, countMonth = 0, acceptedMonth = 0;
        this.data.estimates.forEach(e => {
            const d = this.parseDate(e);
            if(d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return;
            countMonth++;
            if(e.status === 'accepted') {
                acceptedMonth++;
                caMonth += this.computeEstimate(e).prices[e.chosenLevel || 'moyen'] || 0;
            }
        });
        const pending = this.data.estimates.filter(e => (e.status || 'pending') === 'pending').length;
        const goal = parseFloat(this.data.profile.monthlyGoal) || 5000;
        const percent = Math.min(100, (caMonth / goal) * 100);
        const hello = this.data.profile.name ? `Bonjour, ${esc(this.data.profile.name)}` : "Bonjour";
        const monthName = now.toLocaleDateString('fr-FR', { month: 'long' });

        div.innerHTML = `
            <div class="hello">${hello}</div>
            <div class="kpi-card">
                <div class="kpi-label">CA accepté · ${monthName}</div>
                <div class="kpi-value">${euro(caMonth)}</div>
                <div class="progress"><div style="width:${percent}%"></div></div>
                <div class="kpi-foot"><span>${Math.round(percent)} %</span><span>Objectif ${euro(goal)}</span></div>
            </div>
            <div class="mini-stats">
                <div class="mini-stat"><strong>${countMonth}</strong><span>estimations ce mois</span></div>
                <div class="mini-stat"><strong>${acceptedMonth}</strong><span>acceptées</span></div>
                <div class="mini-stat"><strong>${pending}</strong><span>en attente</span></div>
            </div>
        `;
    },

    setHistoryFilter(f) {
        this.historyFilter = f;
        document.querySelectorAll('#history-filters .chip').forEach(c => c.classList.toggle('active', c.dataset.filter === f));
        this.renderHistory();
    },

    renderHistory() {
        const div = document.getElementById('history-list');
        if(!div) return;
        const list = this.data.estimates.filter(e => this.historyFilter === 'all' || (e.status || 'pending') === this.historyFilter);
        if(list.length === 0) {
            div.innerHTML = `<div class="empty"><i class="fas fa-ruler-combined"></i><p>Aucune estimation pour l'instant</p></div>`;
            return;
        }
        div.innerHTML = list.map(e => {
            const c = this.computeEstimate(e);
            const status = e.status || 'pending';
            const date = this.parseDate(e).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
            const range = `${euro(c.prices.bon)} – ${euro(c.prices.mauvais)}`;
            return `
            <div class="list-item" onclick="app.openEstimate(${e.id})">
                <div class="item-content">
                    <strong>${esc(e.client) || 'Sans nom'}</strong>
                    <small>${date} · ${num(c.floor, 0)} m² au sol · <span class="status-pill ${status}">${STATUS_LABELS[status]}</span></small>
                </div>
                <div class="item-side">
                    <div class="item-price">${status === 'accepted' ? euro(c.prices[e.chosenLevel || 'moyen']) : range}</div>
                    <div class="item-actions" onclick="event.stopPropagation()">
                        <button onclick="app.duplicateEstimate(${e.id})" class="btn-icon" title="Dupliquer"><i class="fas fa-copy"></i></button>
                        <button onclick="app.deleteEstimate(${e.id})" class="btn-icon danger" title="Supprimer"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            </div>`;
        }).join('');
    },

    // --- ESTIMATION ---
    emptyEstimate() {
        return {
            id: null, createdAt: null, client: "", phone: "", address: "",
            surfaceMode: 'global', surface: "", rooms: [{ name: "Salon", surface: "" }],
            height: 2.5, windows: 0, windowPrice: this.data.profile.windowPrice,
            items: this.data.catalog.filter(i => i.preselected).map(i => ({ id: i.id, name: i.name, price: i.price })),
            photos: [], showDownPayment: false, status: 'pending', chosenLevel: 'moyen'
        };
    },

    startNewEstimate() {
        this.current = this.emptyEstimate();
        this.fillForm();
        document.getElementById('estimate-title').innerText = "Nouvelle estimation";
        this.nav('estimate');
    },

    openEstimate(id) {
        const est = this.data.estimates.find(e => e.id === id);
        if(!est) return;
        this.current = JSON.parse(JSON.stringify(est));
        this.fillForm();
        this.showResult(false);
    },

    fillForm() {
        const e = this.current;
        document.getElementById('clientName').value = e.client;
        document.getElementById('clientPhone').value = e.phone;
        document.getElementById('clientAddress').value = e.address;
        document.getElementById('surfaceGlobal').value = e.surface;
        document.getElementById('height').value = e.height;
        document.getElementById('windows').value = e.windows;
        document.getElementById('windowPrice').value = e.windowPrice;
        document.getElementById('acompte-checkbox').checked = !!e.showDownPayment;
        document.getElementById('acompte-pct-label').innerText = this.data.profile.acomptePct;
        this.setSurfaceMode(e.surfaceMode, true);
        this.renderRooms();
        this.renderItemsSelection();
        this.renderPhotoPreview();
        this.updateLive();
    },

    readForm() {
        const e = this.current;
        e.client = document.getElementById('clientName').value.trim();
        e.phone = document.getElementById('clientPhone').value.trim();
        e.address = document.getElementById('clientAddress').value.trim();
        e.surface = document.getElementById('surfaceGlobal').value;
        e.height = parseFloat(document.getElementById('height').value) || 0;
        e.windows = Math.max(0, parseInt(document.getElementById('windows').value) || 0);
        e.windowPrice = parseFloat(document.getElementById('windowPrice').value) || 0;
        e.showDownPayment = document.getElementById('acompte-checkbox').checked;
    },

    setSurfaceMode(mode, silent = false) {
        this.current.surfaceMode = mode;
        document.getElementById('seg-global').classList.toggle('active', mode === 'global');
        document.getElementById('seg-rooms').classList.toggle('active', mode === 'rooms');
        document.getElementById('surface-global').classList.toggle('hidden', mode !== 'global');
        document.getElementById('surface-rooms').classList.toggle('hidden', mode !== 'rooms');
        if(!silent) this.onSurfaceInput();
    },

    renderRooms() {
        const list = document.getElementById('rooms-list');
        list.innerHTML = this.current.rooms.map((r, i) => `
            <div class="room-row">
                <input type="text" value="${esc(r.name)}" placeholder="Pièce ${i + 1}" oninput="app.updateRoom(${i}, 'name', this.value)">
                <div class="suffix-input"><input type="number" inputmode="decimal" value="${esc(r.surface)}" placeholder="0" oninput="app.updateRoom(${i}, 'surface', this.value)"><span>m²</span></div>
                <button onclick="app.removeRoom(${i})" class="btn-icon danger" aria-label="Supprimer"><i class="fas fa-xmark"></i></button>
            </div>
        `).join('');
    },

    addRoom() {
        this.current.rooms.push({ name: "", surface: "" });
        this.renderRooms();
        const inputs = document.querySelectorAll('#rooms-list .room-row:last-child input');
        if(inputs[0]) inputs[0].focus();
    },

    updateRoom(i, field, value) {
        this.current.rooms[i][field] = value;
        if(field === 'surface') this.updateLive();
    },

    removeRoom(i) {
        this.current.rooms.splice(i, 1);
        this.renderRooms();
        this.updateLive();
    },

    stepHeight(delta) {
        const el = document.getElementById('height');
        el.value = Math.max(0, Math.round(((parseFloat(el.value) || 0) + delta) * 10) / 10);
        this.onSurfaceInput();
    },

    stepWindows(delta) {
        const el = document.getElementById('windows');
        el.value = Math.max(0, (parseInt(el.value) || 0) + delta);
        this.onSurfaceInput();
    },

    onSurfaceInput() {
        this.readForm();
        this.updateLive();
    },

    renderItemsSelection() {
        const container = document.getElementById('items-selection');
        const selected = new Set(this.current.items.map(i => i.id));
        const grouped = {};
        this.data.catalog.forEach(item => {
            const cat = item.category || "Divers";
            (grouped[cat] = grouped[cat] || []).push(item);
        });
        const order = (c) => { const i = CATEGORIES.indexOf(c); return i === -1 ? 999 : i; };
        container.innerHTML = Object.keys(grouped).sort((a, b) => order(a) - order(b)).map(cat => `
            <div class="cat-header">${esc(cat)}</div>
            <div class="item-chips">
                ${grouped[cat].map(item => `
                    <button class="item-chip ${selected.has(item.id) ? 'active' : ''}" onclick="app.toggleItem(${item.id})">
                        <i class="fas ${selected.has(item.id) ? 'fa-check' : 'fa-plus'}"></i>
                        <span>${esc(item.name)}</span>
                        <small class="pro-only">${num(item.price, 2)} €/m²</small>
                    </button>
                `).join('')}
            </div>
        `).join('');
    },

    toggleItem(id) {
        const idx = this.current.items.findIndex(i => i.id === id);
        if(idx !== -1) this.current.items.splice(idx, 1);
        else {
            const cat = this.data.catalog.find(i => i.id === id);
            if(cat) this.current.items.push({ id: cat.id, name: cat.name, price: cat.price });
        }
        this.renderItemsSelection();
        this.updateLive();
    },

    updateLive() {
        const c = this.computeEstimate(this.current);
        document.getElementById('sp-value').innerText = num(c.sp, 1);
        const sticky = document.getElementById('sticky-prices');
        if(c.sp > 0 && this.current.items.length) {
            sticky.innerHTML = `<small>de</small> ${euro(c.prices.bon)} <small>à</small> ${euro(c.prices.mauvais)}`;
        } else {
            sticky.innerHTML = `<small>Saisissez une surface</small>`;
        }
    },

    // --- PHOTOS ---
    compressImage(file, callback) {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const scale = Math.min(1, 800 / img.width);
                canvas.width = img.width * scale;
                canvas.height = img.height * scale;
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                callback(canvas.toDataURL('image/jpeg', 0.6));
            };
        };
    },

    handlePhotoUpload(input) {
        if (input.files && input.files[0]) {
            this.compressImage(input.files[0], (base64Img) => {
                this.current.photos.push(base64Img);
                this.renderPhotoPreview();
                input.value = "";
            });
        }
    },

    removePhoto(index) {
        this.current.photos.splice(index, 1);
        this.renderPhotoPreview();
    },

    renderPhotoPreview() {
        document.getElementById('photos-preview').innerHTML = this.current.photos.map((img, i) => `
            <div class="photo-thumb" style="background-image:url('${img}')">
                <button onclick="app.removePhoto(${i})" class="btn-remove-photo" aria-label="Retirer"><i class="fas fa-xmark"></i></button>
            </div>
        `).join('');
    },

    // --- RÉSULTAT ---
    showResult(fromForm = true) {
        if(fromForm) {
            this.readForm();
            const c = this.computeEstimate(this.current);
            if(c.sp <= 0) return this.toast("Indiquez une surface au sol.", "info");
            if(this.current.items.length === 0) return this.toast("Sélectionnez au moins une prestation.", "info");
            if(!this.saveCurrent()) return;
        }
        this.renderResult();
        this.nav('result');
    },

    saveCurrent() {
        const e = this.current;
        if(!e.id) { e.id = Date.now(); e.createdAt = new Date().toISOString(); }
        if(!e.client) e.client = "";
        const idx = this.data.estimates.findIndex(x => x.id === e.id);
        const copy = JSON.parse(JSON.stringify(e));
        if(idx !== -1) this.data.estimates[idx] = copy;
        else this.data.estimates.unshift(copy);
        return this.persist(KEYS.estimates, this.data.estimates);
    },

    renderResult() {
        const e = this.current;
        const c = this.computeEstimate(e);
        const p = this.data.profile;
        document.getElementById('result-client').innerText = e.client || "Estimation";
        document.getElementById('result-intro').innerHTML = `
            <div><i class="fas fa-house"></i> ${num(c.floor, 0)} m² au sol</div>
            <div><i class="fas fa-paint-roller"></i> ${num(c.sp, 0)} m² à peindre</div>
            ${e.windows ? `<div><i class="fas fa-window-maximize"></i> ${e.windows} fenêtre${e.windows > 1 ? 's' : ''}</div>` : ''}
        `;

        document.getElementById('price-cards').innerHTML = LEVELS.map(l => {
            const price = c.prices[l.key];
            const acompte = price * (parseFloat(p.acomptePct) || 0) / 100;
            const chosen = e.chosenLevel === l.key;
            return `
            <button class="price-card level-${l.key} ${chosen ? 'chosen' : ''}" onclick="app.chooseLevel('${l.key}')">
                <div class="price-level"><span class="dot dot-${l.key}"></span>${l.label}</div>
                <div class="price-value">${euro(price)}</div>
                ${e.showDownPayment ? `<div class="price-acompte">Acompte ${p.acomptePct} % : <strong>${euro(acompte)}</strong></div>` : ''}
                <div class="price-chosen pro-only"><i class="fas fa-circle-check"></i> Retenu</div>
            </button>`;
        }).join('');

        const rows = c.items.map(it => `
            <div class="detail-row"><span>${esc(it.name)} <small>${num(it.price, 2)} €/m² × ${num(c.sp, 1)} m²</small></span><strong>${euro(it.total)}</strong></div>
        `).join('');
        const roomsInfo = e.surfaceMode === 'rooms'
            ? `<div class="detail-sub">${e.rooms.filter(r => parseFloat(r.surface)).map(r => `${esc(r.name || 'Pièce')} ${num(parseFloat(r.surface), 1)} m²`).join(' · ')}</div>`
            : '';
        document.getElementById('result-details').innerHTML = `
            <div class="detail-row"><span>Surface au sol</span><strong>${num(c.floor, 1)} m²</strong></div>
            ${roomsInfo}
            <div class="detail-row"><span>Hauteur</span><strong>${num(e.height, 2)} m</strong></div>
            <div class="detail-row hl"><span>Surface à peindre Sp</span><strong>${num(c.sp, 1)} m²</strong></div>
            <div class="detail-sep"></div>
            ${rows}
            <div class="detail-row hl"><span>Base prestations <small>${num(c.pricePerM2, 2)} €/m²</small></span><strong>${euro(c.base)}</strong></div>
            <div class="detail-row"><span>Coefficients <small>${LEVELS.map(l => `×${num(p.coeffs[l.key], 2)}`).join(' / ')}</small></span><strong></strong></div>
            <div class="detail-row"><span>Fenêtres <small>${e.windows} × ${euro(e.windowPrice)}</small></span><strong>+ ${euro(c.windowsTotal)}</strong></div>
        `;
        this.renderStatus();
    },

    chooseLevel(level) {
        if(document.body.classList.contains('client-mode')) return;
        this.current.chosenLevel = level;
        this.saveCurrent();
        this.renderResult();
    },

    setStatus(status) {
        this.current.status = status;
        this.saveCurrent();
        this.renderStatus();
        this.toast(`Statut : ${STATUS_LABELS[status]}`, "success");
    },

    renderStatus() {
        const status = this.current.status || 'pending';
        document.querySelectorAll('#status-seg button').forEach(b => b.classList.toggle('active', b.dataset.status === status));
    },

    backFromResult() {
        document.getElementById('estimate-title').innerText = this.current.client || "Estimation";
        this.nav('estimate');
    },

    // --- MODE CLIENT ---
    toggleClientMode() {
        this.setClientMode(!document.body.classList.contains('client-mode'));
    },

    setClientMode(on) {
        document.body.classList.toggle('client-mode', on);
        const btn = document.getElementById('btn-client-mode');
        if(btn) btn.innerHTML = on ? `<i class="fas fa-eye-slash"></i> <span>Quitter</span>` : `<i class="fas fa-eye"></i> <span>Mode client</span>`;
    },

    duplicateEstimate(id) {
        const original = this.data.estimates.find(e => e.id === id);
        if(!original) return;
        const copy = JSON.parse(JSON.stringify(original));
        copy.id = Date.now();
        copy.createdAt = new Date().toISOString();
        copy.client = `${original.client} (copie)`;
        copy.status = 'pending';
        this.data.estimates.unshift(copy);
        this.persist(KEYS.estimates, this.data.estimates);
        this.renderHistory();
        this.renderDashboard();
        this.toast("Estimation dupliquée", "success");
    },

    deleteEstimate(id) {
        if(!confirm("Supprimer cette estimation ?")) return;
        this.data.estimates = this.data.estimates.filter(e => e.id !== id);
        this.persist(KEYS.estimates, this.data.estimates);
        this.renderHistory();
        this.renderDashboard();
        this.toast("Estimation supprimée", "success");
    },

    // --- CATALOGUE ---
    saveCatalog() { this.persist(KEYS.catalog, this.data.catalog); },

    renderCatalogList() {
        const div = document.getElementById('catalog-list');
        const sel = document.getElementById('new-item-cat');
        if(sel) sel.innerHTML = CATEGORIES.map(c => `<option>${c}</option>`).join('');
        if(!div) return;
        div.innerHTML = this.data.catalog.map(item => {
            if (this.editingCatalogId === item.id) {
                return `
                <div class="list-item editing">
                    <div class="edit-row">
                        <input type="text" id="edit-name-${item.id}" value="${esc(item.name)}" placeholder="Nom">
                        <div class="suffix-input"><input type="number" inputmode="decimal" id="edit-price-${item.id}" value="${item.price}"><span>€/m²</span></div>
                        <select id="edit-cat-${item.id}">${CATEGORIES.map(c => `<option ${c === item.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
                        <label class="check-inline"><input type="checkbox" id="edit-pre-${item.id}" ${item.preselected ? 'checked' : ''}> Cochée par défaut</label>
                    </div>
                    <div class="item-actions">
                        <button onclick="app.saveCatalogItem(${item.id})" class="btn-icon success" aria-label="Valider"><i class="fas fa-check"></i></button>
                        <button onclick="app.cancelEditCatalogItem()" class="btn-icon danger" aria-label="Annuler"><i class="fas fa-xmark"></i></button>
                    </div>
                </div>`;
            }
            return `
            <div class="list-item">
                <div class="item-content">
                    <strong>${esc(item.name)}</strong>
                    <small>${esc(item.category || 'Divers')} · ${num(item.price, 2)} €/m²${item.preselected ? ' · par défaut' : ''}</small>
                </div>
                <div class="item-actions">
                    <button onclick="app.enableEditCatalogItem(${item.id})" class="btn-icon" aria-label="Modifier"><i class="fas fa-pen"></i></button>
                    <button onclick="app.deleteCatalogItem(${item.id})" class="btn-icon danger" aria-label="Supprimer"><i class="fas fa-trash"></i></button>
                </div>
            </div>`;
        }).join('');
    },
    enableEditCatalogItem(id) { this.editingCatalogId = id; this.renderCatalogList(); },
    cancelEditCatalogItem() { this.editingCatalogId = null; this.renderCatalogList(); },
    saveCatalogItem(id) {
        const name = document.getElementById(`edit-name-${id}`).value.trim();
        const price = parseFloat(document.getElementById(`edit-price-${id}`).value);
        if (!name || isNaN(price) || price < 0) return this.toast("Valeurs invalides", "info");
        const item = this.data.catalog.find(i => i.id === id);
        if (!item) return;
        item.name = name;
        item.price = price;
        item.category = document.getElementById(`edit-cat-${id}`).value;
        item.preselected = document.getElementById(`edit-pre-${id}`).checked;
        this.saveCatalog();
        this.editingCatalogId = null;
        this.renderCatalogList();
    },
    addCatalogItem() {
        const name = document.getElementById('new-item-name').value.trim();
        const price = parseFloat(document.getElementById('new-item-price').value);
        if(!name || isNaN(price) || price < 0) return this.toast("Nom et prix obligatoires.", "info");
        this.data.catalog.push({ id: Date.now(), name, price, category: document.getElementById('new-item-cat').value });
        this.saveCatalog();
        this.renderCatalogList();
        document.getElementById('new-item-name').value = "";
        document.getElementById('new-item-price').value = "";
        this.toast("Prestation ajoutée", "success");
    },
    deleteCatalogItem(id) {
        if(!confirm("Supprimer cette prestation ?")) return;
        this.data.catalog = this.data.catalog.filter(i => i.id !== id);
        this.saveCatalog();
        this.renderCatalogList();
    },

    // --- RÉGLAGES ---
    loadProfile() {
        const p = this.data.profile;
        document.getElementById('companyName').value = p.name || "";
        document.getElementById('monthlyGoal').value = p.monthlyGoal;
        document.getElementById('coef-bon').value = p.coeffs.bon;
        document.getElementById('coef-moyen').value = p.coeffs.moyen;
        document.getElementById('coef-mauvais').value = p.coeffs.mauvais;
        document.getElementById('defaultWindowPrice').value = p.windowPrice;
        document.getElementById('acomptePct').value = p.acomptePct;
        document.getElementById('roundPrices').checked = !!p.roundPrices;
    },

    saveProfile() {
        const val = (id, fallback) => { const v = parseFloat(document.getElementById(id).value); return isNaN(v) ? fallback : v; };
        this.data.profile = {
            name: document.getElementById('companyName').value.trim(),
            monthlyGoal: val('monthlyGoal', 5000),
            coeffs: { bon: val('coef-bon', 1), moyen: val('coef-moyen', 1.2), mauvais: val('coef-mauvais', 1.5) },
            windowPrice: val('defaultWindowPrice', 60),
            acomptePct: val('acomptePct', 30),
            roundPrices: document.getElementById('roundPrices').checked
        };
        if(this.persist(KEYS.profile, this.data.profile)) this.toast("Réglages enregistrés", "success");
        this.renderDashboard();
    },

    toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem(KEYS.theme, document.body.classList.contains('dark-mode') ? 'dark' : 'light');
        this.updateDarkModeLabel();
    },

    updateDarkModeLabel() {
        const lbl = document.getElementById('lbl-dark-mode');
        if(lbl) lbl.innerText = document.body.classList.contains('dark-mode') ? "Mode sombre" : "Mode clair";
    },

    exportData() {
        const blob = new Blob([JSON.stringify({ version: 2, ...this.data }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `devis-pro-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },

    importData(input) {
        const file = input.files && input.files[0];
        if(!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const d = JSON.parse(reader.result);
                if(!Array.isArray(d.estimates) || !Array.isArray(d.catalog)) throw new Error();
                if(!confirm("Remplacer toutes les données actuelles par cette sauvegarde ?")) return;
                this.data.estimates = d.estimates;
                this.data.catalog = d.catalog;
                this.data.profile = { ...defaultProfile, ...d.profile, coeffs: { ...defaultProfile.coeffs, ...(d.profile || {}).coeffs } };
                this.persist(KEYS.estimates, this.data.estimates);
                this.persist(KEYS.catalog, this.data.catalog);
                this.persist(KEYS.profile, this.data.profile);
                this.loadProfile();
                this.renderCatalogList();
                this.renderDashboard();
                this.renderHistory();
                this.toast("Données restaurées", "success");
            } catch(e) {
                this.toast("Fichier de sauvegarde invalide", "error");
            }
            input.value = "";
        };
        reader.readAsText(file);
    }
};

document.addEventListener('DOMContentLoaded', () => app.init());
