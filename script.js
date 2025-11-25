// --- 1. DONNÉES PAR DÉFAUT (Tarifs 2025 avec Catégories) ---
const defaultCatalog = [
    { id: 1, name: "Protection & Bachâge", price: 30, unit: "forfait", type: "unit", category: "Préparation" },
    { id: 2, name: "Lessivage / Égrenage", price: 6, unit: "m2", type: "mur", category: "Préparation" },
    { id: 9, name: "Dépose Ancien Sol", price: 12, unit: "m2", type: "sol", category: "Préparation" },
    { id: 12, name: "Déplacement Meubles", price: 40, unit: "forfait", type: "unit", category: "Préparation" },
    { id: 3, name: "Impression (Sous-couche)", price: 10, unit: "m2", type: "mur", category: "Peinture" },
    { id: 5, name: "Peinture Plafond (Mat)", price: 28, unit: "m2", type: "sol", category: "Peinture" },
    { id: 6, name: "Peinture Murs (Velours)", price: 22, unit: "m2", type: "mur", category: "Peinture" },
    { id: 4, name: "Ratissage (Enduit 2 passes)", price: 24, unit: "m2", type: "mur", category: "Enduits" },
    { id: 7, name: "Peinture Porte", price: 65, unit: "u", type: "unit", category: "Menuiseries" },
    { id: 8, name: "Peinture Radiateur", price: 45, unit: "u", type: "unit", category: "Menuiseries" },
    { id: 10, name: "Pose Parquet Flottant", price: 26, unit: "m2", type: "sol", category: "Sols" },
    { id: 11, name: "Pose Plinthes", price: 10, unit: "ml", type: "ml", category: "Sols" }
];

let tempRoomPhotos = []; // Variable temporaire pour les photos

// --- 2. APPLICATION LOGIQUE ---
const app = {
    data: {
        catalog: JSON.parse(localStorage.getItem('painter_catalog')) || defaultCatalog,
        quotes: JSON.parse(localStorage.getItem('painter_history')) || [],
        profile: JSON.parse(localStorage.getItem('painter_profile')) || { name: "", phone: "", email: "", details: "", monthlyGoal: 5000 }
    },
    currentQuote: { id: null, client: "", clientPhone: "", address: "", tva: 10, rooms: [], discount: 0, showDownPayment: false, date: null, expenses: [] },
    editingRoomIndex: null,
    editingCatalogId: null,

    init() {
        this.renderHistory();
        this.renderCatalogList();
        this.loadProfile();
        
        // Mode sombre
        if(localStorage.getItem('painter_theme') === 'dark') {
            document.body.classList.add('dark-mode');
        }
        this.updateDarkModeLabel();

        // Dashboard
        this.renderDashboard();
    },

    toast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        if(!container) return;
        const div = document.createElement('div');
        div.className = `toast ${type}`;
        div.innerHTML = type === 'success' ? `<i class="fas fa-check-circle"></i> ${msg}` : `<i class="fas fa-info-circle"></i> ${msg}`;
        container.appendChild(div);
        setTimeout(() => {
            div.style.opacity = '0';
            div.style.transform = 'translateY(20px)';
            setTimeout(() => div.remove(), 300);
        }, 3000);
    },

    nav(viewId) {
        document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
        const target = document.getElementById(`view-${viewId}`);
        if(target) target.classList.add('active');
        document.querySelectorAll('.main-nav button').forEach(b => b.classList.remove('active'));
        const navBtn = document.getElementById(`btn-nav-${viewId}`);
        if(navBtn) navBtn.classList.add('active');
        window.scrollTo(0,0);
        
        if(viewId === 'dashboard') this.renderDashboard();
    },

    // --- NAVIGATION GPS ---
    openGPS() {
        const addr = document.getElementById('clientAddress').value;
        if(!addr) return this.toast("L'adresse est vide", "info");
        // Ouvre Google Maps avec l'adresse
        const encoded = encodeURIComponent(addr);
        window.open(`https://www.google.com/maps/search/?api=1&query=${encoded}`, '_blank');
    },

    // --- DASHBOARD CA ---
    renderDashboard() {
        const div = document.getElementById('dashboard-stats');
        if(!div) return;

        // Calcul du CA du mois en cours
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        let totalMonth = 0;
        this.data.quotes.forEach(q => {
            // On parse la date du devis (format JJ/MM/AAAA ou JJ/MM/YYYY)
            if(q.date) {
                const parts = q.date.split('/');
                if(parts.length === 3) {
                    const qDate = new Date(parts[2], parts[1]-1, parts[0]);
                    if(qDate.getMonth() === currentMonth && qDate.getFullYear() === currentYear) {
                        totalMonth += parseFloat(q.price) || 0;
                    }
                }
            }
        });

        const goal = parseFloat(this.data.profile.monthlyGoal) || 5000;
        const percent = Math.min(100, (totalMonth / goal) * 100);

        div.innerHTML = `
            <div class="card" style="background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%); color:white; border:none;">
                <div style="font-size:0.9rem; opacity:0.8; margin-bottom:5px;">CHIFFRE D'AFFAIRES DU MOIS</div>
                <div style="font-size:2.5rem; font-weight:800; margin-bottom:10px;">${totalMonth.toFixed(0)} €</div>
                
                <div style="background:rgba(255,255,255,0.2); height:10px; border-radius:10px; overflow:hidden;">
                    <div style="width:${percent}%; height:100%; background: #10B981; transition: width 1s;"></div>
                </div>
                <div style="display:flex; justify-content:space-between; margin-top:5px; font-size:0.8rem; opacity:0.9;">
                    <span>0 €</span>
                    <span>Objectif : ${goal} €</span>
                </div>
            </div>
        `;
    },

    // --- MODE SOMBRE ---
    toggleDarkMode() {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        localStorage.setItem('painter_theme', isDark ? 'dark' : 'light');
        this.updateDarkModeLabel();
    },

    updateDarkModeLabel() {
        const lbl = document.getElementById('lbl-dark-mode');
        if(lbl) {
            const isDark = document.body.classList.contains('dark-mode');
            lbl.innerText = isDark ? "Mode Sombre" : "Mode Clair";
        }
    },

    // --- FRAIS & MARGE ---
    addExpense() {
        const name = document.getElementById('expenseName').value;
        const cost = parseFloat(document.getElementById('expenseCost').value);
        if(!name || !cost) return this.toast("Remplir nom et prix", "info");

        if(!this.currentQuote.expenses) this.currentQuote.expenses = [];
        this.currentQuote.expenses.push({ name, cost });
        
        document.getElementById('expenseName').value = "";
        document.getElementById('expenseCost').value = "";
        
        this.renderExpenses();
    },

    deleteExpense(index) {
        if(this.currentQuote.expenses) {
            this.currentQuote.expenses.splice(index, 1);
            this.renderExpenses();
        }
    },

    renderExpenses() {
        const list = document.getElementById('expenses-list');
        const display = document.getElementById('margin-display');
        if(!list) return;

        const expenses = this.currentQuote.expenses || [];
        let totalExpenses = 0;

        list.innerHTML = expenses.map((ex, i) => {
            totalExpenses += ex.cost;
            return `
                <div style="display:flex; justify-content:space-between; padding:5px; border-bottom:1px dashed #eee; font-size:0.9rem;">
                    <span>${ex.name}</span>
                    <div style="display:flex; gap:10px; align-items:center;">
                        <span style="font-weight:bold; color:#F59E0B">-${ex.cost} €</span>
                        <i onclick="app.deleteExpense(${i})" class="fas fa-trash" style="color:#EF4444; cursor:pointer; font-size:0.8rem;"></i>
                    </div>
                </div>
            `;
        }).join('');

        if(expenses.length === 0) list.innerHTML = "<div style='color:#999; font-style:italic; font-size:0.8rem;'>Aucun frais ajouté</div>";

        // Calcul Marge
        const t = this.getTotals();
        const margin = t.finalHT - totalExpenses;
        display.innerText = `Marge estimée : ${margin.toFixed(2)} € (HT)`;
        
        if(margin < 0) display.style.color = "#EF4444";
        else display.style.color = "#10B981";
    },

    formatPhone(tel) {
        if(!tel) return "";
        const digits = tel.replace(/\D/g, '');
        return digits.match(/.{1,2}/g)?.join(' ') || tel;
    },

    loadProfile() {
        document.getElementById('companyName').value = this.data.profile.name || "";
        document.getElementById('companyPhone').value = this.data.profile.phone || "";
        document.getElementById('companyEmail').value = this.data.profile.email || "";
        document.getElementById('companyDetails').value = this.data.profile.details || "";
        document.getElementById('monthlyGoal').value = this.data.profile.monthlyGoal || 5000;
    },

    saveProfile() {
        this.data.profile = {
            name: document.getElementById('companyName').value,
            phone: document.getElementById('companyPhone').value,
            email: document.getElementById('companyEmail').value,
            details: document.getElementById('companyDetails').value,
            monthlyGoal: parseFloat(document.getElementById('monthlyGoal').value) || 5000
        };
        localStorage.setItem('painter_profile', JSON.stringify(this.data.profile));
        this.renderDashboard(); // Update objectif
        this.toast("Profil enregistré !", "success");
    },

    startNewQuote() {
        this.currentQuote = { id: null, client: "", clientPhone: "", address: "", tva: 10, rooms: [], discount: 0, showDownPayment: false, date: null, expenses: [] };
        document.getElementById('clientName').value = "";
        document.getElementById('clientPhone').value = "";
        document.getElementById('clientAddress').value = "";
        document.getElementById('rooms-list').innerHTML = "";
        document.getElementById('acompte-checkbox').checked = false;
        
        const tvaDefault = document.querySelector('input[name="tva"][value="10"]');
        if(tvaDefault) tvaDefault.checked = true;
        
        this.updateTotalPreview();
        this.nav('client');
    },

    loadQuote(id) {
        const quoteToLoad = this.data.quotes.find(q => q.id === id);
        if (!quoteToLoad) return;
        if (!quoteToLoad.rooms) { this.toast("Devis trop ancien.", "info"); return; }
        
        this.currentQuote = JSON.parse(JSON.stringify(quoteToLoad));
        if(!this.currentQuote.expenses) this.currentQuote.expenses = [];
        
        document.getElementById('clientName').value = this.currentQuote.client;
        document.getElementById('clientPhone').value = this.currentQuote.clientPhone || "";
        document.getElementById('clientAddress').value = this.currentQuote.address || "";
        
        const tvaVal = (this.currentQuote.tva !== undefined) ? this.currentQuote.tva : 10;
        const tvaRadio = document.querySelector(`input[name="tva"][value="${tvaVal}"]`);
        if(tvaRadio) tvaRadio.checked = true;

        this.renderRoomsList();
        this.updateTotalPreview();
        this.nav('client');
    },

    duplicateQuote(id) {
        const original = this.data.quotes.find(q => q.id === id);
        if(!original) return;
        if(confirm(`Dupliquer le devis ?`)) {
            const copy = JSON.parse(JSON.stringify(original));
            copy.id = Date.now();
            copy.date = new Date().toLocaleDateString();
            copy.client = `${original.client} (Copie)`;
            this.data.quotes.unshift(copy);
            localStorage.setItem('painter_history', JSON.stringify(this.data.quotes));
            this.renderHistory();
            this.renderDashboard(); // Update dashboard
            this.toast("Devis dupliqué !", "success");
        }
    },

    deleteQuote(id) {
        if(confirm("Supprimer ce devis ?")) {
            this.data.quotes = this.data.quotes.filter(q => q.id !== id);
            localStorage.setItem('painter_history', JSON.stringify(this.data.quotes));
            this.renderHistory();
            this.renderDashboard(); // Update dashboard
            this.toast("Devis supprimé !", "success");
        }
    },

    goToRooms() {
        const name = document.getElementById('clientName').value;
        if(!name) return this.toast("Le nom du client est obligatoire.", "info");
        
        this.currentQuote.client = name;
        this.currentQuote.clientPhone = document.getElementById('clientPhone').value;
        this.currentQuote.address = document.getElementById('clientAddress').value;
        
        const tvaRadio = document.querySelector('input[name="tva"]:checked');
        this.currentQuote.tva = tvaRadio ? parseFloat(tvaRadio.value) : 10;
        
        this.renderRoomsList();
        this.nav('rooms');
    },

    toggleAcompte(isChecked) {
        this.currentQuote.showDownPayment = isChecked;
    },

    getSurfaceTotals() {
        let totalWalls = 0;
        let totalCeiling = 0; 
        this.currentQuote.rooms.forEach(room => {
            const L = parseFloat(room.dims.L) || 0;
            const l = parseFloat(room.dims.l) || 0;
            const H = parseFloat(room.dims.H) || 0;
            totalCeiling += (L * l);
            totalWalls += ((L + l) * 2 * H);
        });
        return { walls: totalWalls, ceiling: totalCeiling };
    },

    renderSurfaceSummary() {
        const t = this.getSurfaceTotals();
        const container = document.getElementById('surface-stats-container');
        if(!container) return;
        const paintWalls = (t.walls / 12).toFixed(1);
        const paintCeiling = (t.ceiling / 12).toFixed(1);

        container.innerHTML = `
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; text-align:center;">
                <div style="background:white; padding:10px; border-radius:8px; border:1px solid #E2E8F0;">
                    <div style="font-size:0.7rem; color:#64748B; font-weight:bold;">PLAFOND / SOL</div>
                    <div style="font-size:1.2rem; color:#2563EB; font-weight:800;">${t.ceiling.toFixed(2)} m²</div>
                    <div style="font-size:0.7rem; color:#94A3B8; margin-top:4px;">~${paintCeiling} L peinture</div>
                </div>
                <div style="background:white; padding:10px; border-radius:8px; border:1px solid #E2E8F0;">
                    <div style="font-size:0.7rem; color:#C2410C; font-weight:bold;">MURS</div>
                    <div style="font-size:1.2rem; color:#EA580C; font-weight:800;">${t.walls.toFixed(2)} m²</div>
                    <div style="font-size:0.7rem; color:#94A3B8; margin-top:4px;">~${paintWalls} L peinture</div>
                </div>
            </div>
        `;
    },

    goToSummary() {
        if(this.currentQuote.rooms.length === 0) return this.toast("Ajoutez au moins une pièce.", "info");
        document.getElementById('globalDiscountInput').value = this.currentQuote.discount || "";
        document.getElementById('acompte-checkbox').checked = this.currentQuote.showDownPayment || false;

        this.renderSummaryList();
        this.updateSummaryTotals();
        this.renderSurfaceSummary(); 
        this.renderExpenses(); // Afficher les frais
        this.nav('summary');
    },

    renderSummaryList() {
        const container = document.getElementById('summary-list');
        let html = '';
        this.currentQuote.rooms.forEach((room, roomIdx) => {
            html += `<div style="margin-bottom:1.5rem;">
                <h3 style="background:#F1F5F9; padding:0.5rem 1rem; border-radius:8px; color:#334155; font-size:1rem; margin-bottom:0.5rem;">${room.name}</h3>`;
            room.items.forEach((item, itemIdx) => {
                if(typeof item.discountPercent === 'undefined') item.discountPercent = 0;
                const isGift = item.isGift;
                const finalPrice = isGift ? 0 : (item.price * (1 - item.discountPercent/100) * item.qty);
                html += `
                <div class="summary-item" style="background:white; border:1px solid #E2E8F0; padding:10px; border-radius:8px; margin-bottom:8px;">
                    <div style="font-weight:bold; margin-bottom:5px;">${item.name}</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:10px; align-items:center;">
                        <div>
                            <label style="font-size:0.7rem; color:#888;">PRIX U.</label>
                            <input type="number" value="${item.price}" onchange="app.updateItemLine(${roomIdx}, ${itemIdx}, 'price', this.value)" style="padding:5px; font-weight:bold;">
                        </div>
                        <div>
                            <label style="font-size:0.7rem; color:#888;">REMISE %</label>
                            <input type="number" value="${item.discountPercent}" onchange="app.updateItemLine(${roomIdx}, ${itemIdx}, 'discount', this.value)" placeholder="0" style="padding:5px; color:#C2410C;">
                        </div>
                        <div style="text-align:right;">
                            <label style="font-size:0.7rem; color:#888;">TOTAL</label>
                            <div style="font-weight:bold; color:var(--primary);">${finalPrice.toFixed(2)}€</div>
                        </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px; padding-top:5px; border-top:1px dashed #eee;">
                        <div style="font-size:0.8rem; color:#666;">Qté: ${item.qty} ${item.unit}</div>
                        <div style="display:flex; align-items:center; gap:5px;">
                            <input type="checkbox" id="gift-sum-${roomIdx}-${itemIdx}" ${isGift ? 'checked' : ''} onchange="app.updateItemLine(${roomIdx}, ${itemIdx}, 'gift', this.checked)" style="width:auto; margin:0;">
                            <label for="gift-sum-${roomIdx}-${itemIdx}" style="font-size:0.8rem; color:#10B981; font-weight:bold;">OFFERT</label>
                        </div>
                    </div>
                </div>`;
            });
            html += `</div>`;
        });
        container.innerHTML = html;
    },

    updateItemLine(roomIdx, itemIdx, field, value) {
        const item = this.currentQuote.rooms[roomIdx].items[itemIdx];
        if (field === 'price') item.price = parseFloat(value) || 0;
        if (field === 'discount') item.discountPercent = parseFloat(value) || 0;
        if (field === 'gift') item.isGift = value;
        if(item.isGift) item.total = 0;
        else item.total = item.price * (1 - (item.discountPercent || 0)/100) * item.qty;
        this.renderSummaryList();
        this.updateSummaryTotals();
        this.renderExpenses(); // Recalculer la marge
    },

    updateGlobalDiscount(val) {
        this.currentQuote.discount = parseFloat(val) || 0;
        this.updateSummaryTotals();
        this.renderExpenses();
    },

    updateSummaryTotals() {
        const t = this.getTotals();
        const el = document.getElementById('summary-total-preview');
        if(el) el.innerText = `${t.ttc.toFixed(2)} €`;
    },

    compressImage(file, callback) {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const maxWidth = 800; 
                const scale = maxWidth / img.width;
                const finalScale = (scale < 1) ? scale : 1;
                canvas.width = img.width * finalScale;
                canvas.height = img.height * finalScale;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                callback(canvas.toDataURL('image/jpeg', 0.6));
            };
        };
    },

    handlePhotoUpload(input) {
        if (input.files && input.files[0]) {
            this.compressImage(input.files[0], (base64Img) => {
                tempRoomPhotos.push(base64Img);
                this.renderPhotoPreview();
                input.value = "";
            });
        }
    },

    removePhoto(index) {
        tempRoomPhotos.splice(index, 1);
        this.renderPhotoPreview();
    },

    renderPhotoPreview() {
        const div = document.getElementById('room-photos-preview');
        div.innerHTML = tempRoomPhotos.map((img, i) => `
            <div class="photo-thumb" style="background-image:url('${img}')">
                <button onclick="app.removePhoto(${i})" class="btn-remove-photo"><i class="fas fa-times"></i></button>
            </div>
        `).join('');
    },

    openRoomModal(index = null) {
        this.editingRoomIndex = index;
        const modal = document.getElementById('modal-room');
        modal.classList.remove('hidden');
        document.getElementById('modal-title').innerText = (index === null) ? "Nouvelle Pièce" : "Modifier Pièce";
        document.getElementById('catalogSearch').value = "";
        this.renderCatalogInModal();
        tempRoomPhotos = []; 

        if (index === null) {
            document.getElementById('roomNameInput').value = "";
            ['dimL','diml'].forEach(id => document.getElementById(id).value = "");
            document.getElementById('dimH').value = "2.5";
            document.getElementById('qualityCoeff').value = "1";
            this.calcSurf();
        } else {
            const room = this.currentQuote.rooms[index];
            document.getElementById('roomNameInput').value = room.rawName || "";
            document.getElementById('dimL').value = room.dims.L;
            document.getElementById('diml').value = room.dims.l;
            document.getElementById('dimH').value = room.dims.H;
            document.getElementById('qualityCoeff').value = room.coeff;
            
            if(room.photos) tempRoomPhotos = [...room.photos];
            
            this.calcSurf();
            room.items.forEach(savedItem => {
                const card = document.getElementById(`card-${savedItem.id}`);
                if (card) {
                    this.toggleItem(savedItem.id, true);
                    document.getElementById(`price-${savedItem.id}`).value = savedItem.price;
                    this.updateQty(savedItem.id, savedItem.qty);
                    if(savedItem.isGift) document.getElementById(`gift-${savedItem.id}`).checked = true;
                }
            });
        }
        this.renderPhotoPreview();
    },

    closeRoomModal() { document.getElementById('modal-room').classList.add('hidden'); },

    calcSurf() {
        const L = parseFloat(document.getElementById('dimL').value) || 0;
        const l = parseFloat(document.getElementById('diml').value) || 0;
        const H = parseFloat(document.getElementById('dimH').value) || 0;
        document.getElementById('calc-sol').innerText = (L * l).toFixed(2);
        document.getElementById('calc-mur').innerText = ((L + l) * 2 * H).toFixed(2);
        document.querySelectorAll('.catalog-card.active').forEach(card => {
            const id = card.id.split('-')[1];
            this.autoFillQty(id);
        });
    },

    renderCatalogInModal() {
        const container = document.getElementById('catalog-selection');
        const searchInput = document.getElementById('catalogSearch');
        const filter = searchInput ? searchInput.value.toLowerCase() : "";
        const filteredItems = this.data.catalog.filter(item => item.name.toLowerCase().includes(filter));
        if(filteredItems.length === 0) {
            container.innerHTML = `<div style="text-align:center; color:#999; grid-column:1/-1; padding:20px;">Aucun résultat pour "${filter}"</div>`;
            return;
        }
        const grouped = {};
        filteredItems.forEach(item => {
            const cat = item.category || "Divers";
            if(!grouped[cat]) grouped[cat] = [];
            grouped[cat].push(item);
        });

        // ORDRE LOGIQUE
        const customOrder = ["Préparation", "Enduits", "Peinture", "Menuiseries", "Sols", "Divers"];

        let html = "";
        Object.keys(grouped).sort((a, b) => {
            let indexA = customOrder.indexOf(a);
            let indexB = customOrder.indexOf(b);
            if (indexA === -1) indexA = 999;
            if (indexB === -1) indexB = 999;
            return indexA - indexB;
        }).forEach(cat => {
            html += `<div class="cat-header">${cat}</div>`;
            html += grouped[cat].map(item => `
                <div id="card-${item.id}" class="catalog-card" onclick="app.handleCardClick(${item.id})">
                    <div class="catalog-header">
                        <div style="font-weight:bold">${item.name}</div>
                        <div style="font-size:0.8rem; color:#666">${item.price}€ / ${item.unit}</div>
                    </div>
                    <div class="catalog-controls" onclick="event.stopPropagation()">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                             <label style="font-size:0.7rem; font-weight:bold; color:#888;">PRIX UNIT.</label>
                             <input type="number" id="price-${item.id}" value="${item.price}" style="width:90px; padding:5px; text-align:right; border:1px solid #ddd; border-radius:4px;">
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center">
                             <label style="font-size:0.7rem; font-weight:bold; color:#888;">QTÉ (${item.unit})</label>
                             <div class="qty-control">
                                <button class="qty-btn" onclick="app.changeQty(${item.id}, -1)">-</button>
                                <span class="qty-val" id="qty-disp-${item.id}">0</span>
                                <button class="qty-btn" onclick="app.changeQty(${item.id}, 1)">+</button>
                             </div>
                             <input type="hidden" id="qty-${item.id}" value="0" data-type="${item.type || 'unit'}">
                        </div>
                        <div style="margin-top:8px; display:flex; align-items:center; gap:5px; border-top:1px dashed #eee; padding-top:5px;">
                            <input type="checkbox" id="gift-${item.id}" style="width:auto; margin:0;">
                            <label for="gift-${item.id}" style="font-size:0.8rem; color:#10B981; font-weight:bold; cursor:pointer">🎁 Offrir</label>
                        </div>
                    </div>
                </div>
            `).join('');
        });
        container.innerHTML = html;
        if(this.editingRoomIndex !== null) {
            const room = this.currentQuote.rooms[this.editingRoomIndex];
            room.items.forEach(savedItem => {
                const card = document.getElementById(`card-${savedItem.id}`);
                if (card) this.toggleItem(savedItem.id, true);
            });
        }
    },

    handleCardClick(id) {
        const card = document.getElementById(`card-${id}`);
        const isActive = card.classList.contains('active');
        this.toggleItem(id, !isActive);
    },

    toggleItem(id, state) {
        const card = document.getElementById(`card-${id}`);
        if(state) {
            card.classList.add('active');
            if(parseFloat(document.getElementById(`qty-${id}`).value) <= 0) this.autoFillQty(id);
        } else {
            card.classList.remove('active');
            this.updateQty(id, 0);
        }
    },

    changeQty(id, delta) {
        let val = parseFloat(document.getElementById(`qty-${id}`).value) || 0;
        val = Math.max(0, Math.round((val + delta) * 100) / 100);
        this.updateQty(id, val);
    },

    updateQty(id, val) {
        document.getElementById(`qty-${id}`).value = val;
        document.getElementById(`qty-disp-${id}`).innerText = val;
    },

    autoFillQty(id) {
        const inputQty = document.getElementById(`qty-${id}`);
        const type = inputQty.dataset.type;
        const surfMur = parseFloat(document.getElementById('calc-mur').innerText) || 0;
        const surfSol = parseFloat(document.getElementById('calc-sol').innerText) || 0;
        const L = parseFloat(document.getElementById('dimL').value) || 0;
        const l = parseFloat(document.getElementById('diml').value) || 0;
        const perim = (L + l) * 2;
        let val = 0;
        if(type === 'mur') val = surfMur;
        else if(type === 'sol') val = surfSol;
        else if(type === 'ml') val = perim;
        else val = 1;
        this.updateQty(id, val);
    },

    applyCoeffToInputs() {
        const coeff = parseFloat(document.getElementById('qualityCoeff').value);
        this.data.catalog.forEach(item => {
            const input = document.getElementById(`price-${item.id}`);
            if(input) input.value = (item.price * coeff).toFixed(2);
        });
    },

    saveRoomData() {
        const rawName = document.getElementById('roomNameInput').value.trim();
        const autoName = `Pièce ${this.currentQuote.rooms.length + 1}`;
        const finalName = rawName || autoName;
        const coeff = document.getElementById('qualityCoeff').value;
        const items = [];
        document.querySelectorAll('.catalog-card.active').forEach(card => {
            const id = card.id.split('-')[1];
            const catItem = this.data.catalog.find(i => i.id == id);
            const price = parseFloat(document.getElementById(`price-${id}`).value);
            const qty = parseFloat(document.getElementById(`qty-${id}`).value);
            const isGift = document.getElementById(`gift-${id}`).checked;
            if(qty > 0) {
                items.push({ 
                    id: parseInt(id), 
                    name: catItem ? catItem.name : "Prestation", 
                    price: price, 
                    unit: catItem ? catItem.unit : "u", 
                    qty: qty,
                    isGift: isGift, 
                    discountPercent: 0, 
                    total: isGift ? 0 : price * qty
                });
            }
        });
        if(items.length === 0) return this.toast("Sélectionnez au moins une prestation.", "info");
        const roomData = {
            name: finalName,
            rawName: rawName,
            dims: { L: document.getElementById('dimL').value, l: document.getElementById('diml').value, H: document.getElementById('dimH').value },
            coeff: coeff,
            items: items,
            photos: [...tempRoomPhotos] 
        };
        if(this.editingRoomIndex !== null) this.currentQuote.rooms[this.editingRoomIndex] = roomData;
        else this.currentQuote.rooms.push(roomData);
        this.closeRoomModal();
        this.renderRoomsList();
    },

    renderRoomsList() {
        const list = document.getElementById('rooms-list');
        list.innerHTML = this.currentQuote.rooms.map((room, i) => `
            <div class="card" style="padding:0; overflow:hidden">
                <div onclick="app.openRoomModal(${i})" style="padding:1rem; background:#F8FAFC; border-bottom:1px solid #eee; display:flex; justify-content:space-between; align-items:center; cursor:pointer">
                    <div style="font-weight:bold; color:#334155;">${i+1}. ${room.name}</div>
                    <i class="fas fa-pen" style="color:#2563EB;"></i>
                </div>
                <div style="padding:1rem">
                    <ul style="list-style:none; padding:0; margin:0; font-size:0.85rem; color:#475569;">
                        ${room.items.map(it => `
                            <li style="display:flex; justify-content:space-between; margin-bottom:6px; border-bottom:1px dashed #f1f5f9; padding-bottom:2px;">
                                <span>${it.name} ${it.isGift ? '<span style="color:#10B981; font-weight:bold; font-size:0.75rem; margin-left:5px">🎁 OFFERT</span>' : ''}</span> 
                                <span style="font-family:monospace; font-weight:bold">${it.total.toFixed(2)} €</span>
                            </li>
                        `).join('')}
                    </ul>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; padding-top:10px;">
                        <button onclick="event.stopPropagation(); app.deleteRoom(${i})" class="btn-sm btn-danger" style="background:none; color:#EF4444; border:none;">
                            <i class="fas fa-trash"></i>
                        </button>
                        <strong style="color:#1E40AF; font-size:1.1rem;">
                            ${room.items.reduce((a,b)=>a+b.total,0).toFixed(2)} €
                        </strong>
                    </div>
                </div>
            </div>
        `).join('');
        this.updateTotalPreview();
    },

    deleteRoom(i) {
        if(confirm("Supprimer cette pièce ?")) {
            this.currentQuote.rooms.splice(i, 1);
            this.renderRoomsList();
        }
    },

    getTotals() {
        let totalHT = 0;
        this.currentQuote.rooms.forEach(r => r.items.forEach(i => totalHT += i.total));
        
        const discountPercent = this.currentQuote.discount || 0;
        const discountAmount = totalHT * (discountPercent / 100);
        const finalHT = totalHT - discountAmount;
        const tvaAmount = finalHT * (this.currentQuote.tva / 100);
        return { totalHT, discountPercent, discountAmount, finalHT, tvaAmount, ttc: finalHT + tvaAmount };
    },

    updateTotalPreview() {
        const t = this.getTotals();
        const el = document.getElementById('total-preview');
        if(el) el.innerText = `${t.ttc.toFixed(2)} €`;
    },

    finalizeQuote() {
        if(this.currentQuote.rooms.length === 0) return this.toast("Ajoutez au moins une pièce.", "info");
        
        const t = this.getTotals();
        const quoteToSave = {
            id: this.currentQuote.id || Date.now(),
            client: this.currentQuote.client,
            clientPhone: this.currentQuote.clientPhone,
            address: this.currentQuote.address,
            tva: this.currentQuote.tva,
            rooms: this.currentQuote.rooms,
            discount: t.discountPercent,
            showDownPayment: this.currentQuote.showDownPayment,
            expenses: this.currentQuote.expenses,
            price: t.ttc.toFixed(2),
            date: this.currentQuote.date || new Date().toLocaleDateString()
        };

        const existingIndex = this.data.quotes.findIndex(q => q.id === quoteToSave.id);
        if (existingIndex !== -1) {
            this.data.quotes[existingIndex] = quoteToSave;
        } else {
            this.data.quotes.unshift(quoteToSave);
        }

        localStorage.setItem('painter_history', JSON.stringify(this.data.quotes));
        this.renderHistory();
        this.renderDashboard();
        this.currentQuote = quoteToSave;
        this.previewPDF();
    },

    createPDFDoc() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        
        let totalHT = 0;
        this.currentQuote.rooms.forEach(r => r.items.forEach(i => totalHT += i.total));
        const discountPercent = this.currentQuote.discount || 0;
        const discountAmount = totalHT * (discountPercent / 100);
        const finalHT = totalHT - discountAmount;
        const tvaAmount = finalHT * (this.currentQuote.tva / 100);
        const ttc = finalHT + tvaAmount;

        const p = this.data.profile;

        doc.setFillColor(37, 99, 235);
        doc.rect(0, 0, 210, 45, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(26); doc.text("DEVIS", 20, 25);
        doc.setFontSize(10); doc.text("Proposition Commerciale", 20, 32);

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14); doc.text(p.name || "VOTRE ENTREPRISE", 120, 20);
        doc.setFontSize(10); 
        doc.text(this.formatPhone(p.phone) || "", 120, 26); 
        doc.text(p.email || "", 120, 31);

        doc.setTextColor(0, 0, 0);
        doc.setFontSize(10); doc.text("CLIENT :", 20, 60);
        doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.text(this.currentQuote.client, 20, 66);
        doc.setFont("helvetica", "normal"); doc.setFontSize(10); 
        doc.text(this.currentQuote.address || "", 20, 72);
        
        if(this.currentQuote.clientPhone) {
            doc.text("Tél: " + this.formatPhone(this.currentQuote.clientPhone), 20, 78);
        }

        doc.text(`Date : ${this.currentQuote.date || new Date().toLocaleDateString()}`, 150, 60);
        doc.text(`Valable : 30 jours`, 150, 66);

        let y = 90;
        this.currentQuote.rooms.forEach(room => {
            if(y > 230) { doc.addPage(); y = 20; }
            doc.setFillColor(241, 245, 249); doc.rect(20, y-6, 170, 8, 'F');
            doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(30, 41, 59);
            doc.text(room.name.toUpperCase(), 22, y);
            y += 8;

            if(room.photos && room.photos.length > 0) {
                const imgW = 30; 
                const imgH = 20;
                let xPhoto = 22;
                if(y + imgH > 270) { doc.addPage(); y = 20; }

                room.photos.forEach(photoBase64 => {
                    if(xPhoto + imgW > 190) return; 
                    try {
                        doc.addImage(photoBase64, 'JPEG', xPhoto, y, imgW, imgH);
                        doc.setDrawColor(200); doc.rect(xPhoto, y, imgW, imgH); 
                        xPhoto += imgW + 2;
                    } catch(e) { console.error("Err img", e); }
                });
                y += imgH + 5;
            }

            doc.setFont("helvetica", "normal"); doc.setTextColor(0,0,0);
            room.items.forEach(item => {
                if(y > 270) { doc.addPage(); y = 20; }
                doc.text(item.name, 25, y+2);
                doc.setFontSize(10); 
                if(item.isGift) {
                    doc.setTextColor(16, 185, 129);
                    doc.text("OFFERT", 190, y+2, null, null, "right");
                } else {
                    doc.setTextColor(0, 0, 0);
                    doc.text(item.total.toFixed(2) + " E", 190, y+2, null, null, "right");
                    if(item.discountPercent > 0) {
                        doc.setFontSize(8); doc.setTextColor(200, 50, 50);
                        doc.text(`(Remise -${item.discountPercent}%)`, 160, y+2, null, null, "right");
                        doc.setFontSize(10); doc.setTextColor(0,0,0);
                    }
                }
                y += 6;
            });
            y += 4;
        });

        y += 10;
        if(y > 220) { doc.addPage(); y = 20; }
        doc.setDrawColor(200,200,200); doc.setLineWidth(0.5); doc.line(20, y, 190, y); y += 10;
        
        const printTotalLine = (l, v, b = false, c = [0,0,0]) => {
            doc.setTextColor(c[0], c[1], c[2]); doc.setFont("helvetica", b ? "bold" : "normal");
            doc.setFontSize(10);
            doc.text(l, 140, y, null, null, "right"); doc.text(v + " E", 190, y, null, null, "right"); y += 6;
        };
        
        printTotalLine("Total Brut HT", totalHT.toFixed(2));
        if (discountPercent > 0) printTotalLine(`Remise Globale (${discountPercent}%)`, `-${discountAmount.toFixed(2)}`, false, [220, 38, 38]);
        if(this.currentQuote.tva > 0) printTotalLine(`TVA (${this.currentQuote.tva}%)`, tvaAmount.toFixed(2));
        
        y += 4; doc.setFillColor(37, 99, 235); doc.rect(130, y-6, 60, 10, 'F');
        doc.setTextColor(255, 255, 255); doc.setFontSize(12); doc.setFont("helvetica", "bold");
        doc.text(`NET À PAYER : ${ttc.toFixed(2)} E`, 185, y+1, null, null, "right");

        if(this.currentQuote.showDownPayment) {
            y += 12;
            const acompte = ttc * 0.30;
            const reste = ttc - acompte;
            doc.setTextColor(0,0,0); doc.setFontSize(10); doc.setFont("helvetica", "normal");
            doc.text(`Acompte à la signature (30%) : ${acompte.toFixed(2)} E`, 190, y, null, null, "right");
            y += 5;
            doc.setFont("helvetica", "bold");
            doc.text(`Reste à payer fin de chantier : ${reste.toFixed(2)} E`, 190, y, null, null, "right");
        } else {
            if(this.currentQuote.tva === 0) {
                 doc.setTextColor(150, 150, 150); doc.setFontSize(8); doc.setFont("helvetica", "normal");
                 doc.text("TVA non applicable, art. 293 B du CGI", 190, y+8, null, null, "right");
            }
        }
        
        doc.setTextColor(150, 150, 150); doc.setFontSize(8); doc.setFont("helvetica", "normal");
        const footerText = p.details ? p.details.replace(/\n/g, " - ") : "Merci de votre confiance.";
        doc.text(footerText, 105, 285, null, null, "center");
        
        return doc;
    },

    previewPDF() {
        const doc = this.createPDFDoc();
        const pdfData = doc.output('bloburl'); 
        document.getElementById('pdf-preview-frame').src = pdfData;
        this.nav('pdf');
    },

    downloadPDF() {
        const doc = this.createPDFDoc();
        doc.save(`Devis_${this.currentQuote.client.replace(/[^a-z0-9]/gi, '_')}.pdf`);
    },

    renderCatalogList() {
        const div = document.getElementById('settings-catalog-list');
        if(!div) return;
        div.innerHTML = this.data.catalog.map(item => {
            if (this.editingCatalogId === item.id) {
                return `<div class="list-item" style="background:#EFF6FF; border-color:var(--primary);"><div class="edit-row"><input type="text" id="edit-name-${item.id}" value="${item.name}" placeholder="Nom"><input type="number" id="edit-price-${item.id}" value="${item.price}" style="width:80px"></div><div style="display:flex; gap:5px; margin-left:10px"><button onclick="app.saveCatalogItem(${item.id})" class="btn-icon" style="color:var(--success)"><i class="fas fa-check"></i></button><button onclick="app.cancelEditCatalogItem()" class="btn-icon" style="color:var(--danger)"><i class="fas fa-times"></i></button></div></div>`;
            }
            return `<div class="list-item"><div class="item-content"><strong>${item.name}</strong><small>${item.price} € / ${item.unit}</small></div><div style="display:flex; gap:5px;"><button onclick="app.enableEditCatalogItem(${item.id})" class="btn-icon" style="color:var(--primary)"><i class="fas fa-pen"></i></button><button onclick="app.deleteCatalogItem(${item.id})" class="btn-icon" style="color:var(--danger)"><i class="fas fa-trash"></i></button></div></div>`;
        }).join('');
    },
    enableEditCatalogItem(id) { this.editingCatalogId = id; this.renderCatalogList(); },
    cancelEditCatalogItem() { this.editingCatalogId = null; this.renderCatalogList(); },
    saveCatalogItem(id) {
        const newName = document.getElementById(`edit-name-${id}`).value;
        const newPrice = parseFloat(document.getElementById(`edit-price-${id}`).value);
        if (newName && newPrice) {
            const index = this.data.catalog.findIndex(i => i.id === id);
            if (index !== -1) { this.data.catalog[index].name = newName; this.data.catalog[index].price = newPrice; localStorage.setItem('painter_catalog', JSON.stringify(this.data.catalog)); this.editingCatalogId = null; this.renderCatalogList(); }
        } else { this.toast("Valeurs invalides", "info"); }
    },
    addNewCatalogItem() {
        const name = document.getElementById('new-item-name').value;
        const price = parseFloat(document.getElementById('new-item-price').value);
        if(name && price) { this.data.catalog.push({ id: Date.now(), name, price, unit: 'u', type: 'unit', category: 'Divers' }); localStorage.setItem('painter_catalog', JSON.stringify(this.data.catalog)); this.renderCatalogList(); document.getElementById('new-item-name').value = ""; document.getElementById('new-item-price').value = ""; } else { this.toast("Nom et Prix obligatoires.", "info"); }
    },
    deleteCatalogItem(id) { if(confirm("Supprimer cette prestation ?")) { this.data.catalog = this.data.catalog.filter(i => i.id !== id); localStorage.setItem('painter_catalog', JSON.stringify(this.data.catalog)); this.renderCatalogList(); } },
    renderHistory() {
        const div = document.getElementById('history-list');
        if(!div) return;
        if(this.data.quotes.length === 0) { div.innerHTML = "<div style='text-align:center; color:#999; padding:20px;'>Aucun devis récent</div>"; } else {
            div.innerHTML = this.data.quotes.slice(0,10).map(q => `<div class="list-item"><div class="item-content"><strong>${q.client}</strong><small>${q.date}</small></div><div style="display:flex; gap:10px; align-items:center;"><div style="font-weight:bold; color:var(--primary); font-size:1.1rem;">${q.price} €</div><button onclick="app.duplicateQuote(${q.id})" class="btn-icon" style="color:#F59E0B" title="Dupliquer"><i class="fas fa-copy"></i></button><button onclick="app.loadQuote(${q.id})" class="btn-icon" style="color:var(--primary)" title="Modifier"><i class="fas fa-edit"></i></button><button onclick="app.deleteQuote(${q.id})" class="btn-icon" style="color:var(--danger)" title="Supprimer"><i class="fas fa-trash"></i></button></div></div>`).join('');
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
    ['dimL', 'diml', 'dimH'].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.addEventListener('input', () => app.calcSurf());
    });
});