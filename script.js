// --- CONFIGURATION FIREBASE ---
const firebaseConfig = {
    apiKey: "AIzaSyAXLSZ5OqPEOnP0DUx3w75fU2xxiVkrWcE",
    authDomain: "koooralaghouat.firebaseapp.com",
    projectId: "koooralaghouat",
    storageBucket: "koooralaghouat.firebasestorage.app",
    messagingSenderId: "84750708348",
    appId: "1:84750708348:web:98376b204059d73a7e23f9",
    measurementId: "G-XG5B0N8SFN"
};

// تهيئة فايربيس
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let allFlights = [];
let allSchedules = [];
let currentPageAH = 1;
let currentPageSF = 1;
const rowsPerPage = 10;

// --- AUTHENTICATION ---
auth.onAuthStateChanged((user) => {
    if (user) {
        document.getElementById('loginOverlay').style.display = 'none';
        document.getElementById('appContainer').style.display = 'block';
        initApp();
    } else {
        document.getElementById('loginOverlay').style.display = 'flex';
        document.getElementById('appContainer').style.display = 'none';
    }
});

document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const oldText = btn.innerText;
    btn.disabled = true; btn.innerHTML = '<span class="loading-spinner"></span>';
    
    auth.signInWithEmailAndPassword(document.getElementById('loginEmail').value, document.getElementById('loginPass').value)
        .catch(err => {
            btn.disabled = false; btn.innerText = oldText;
            document.getElementById('loginError').innerText = "Email ou mot de passe incorrect.";
        });
});

window.doLogout = () => auth.signOut().then(() => location.reload());

// --- INITIALIZATION ---
function initApp() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('inpDate').value = today;
    document.getElementById('searchDate').value = ""; 

    const date = new Date();
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1).toISOString().split('T')[0];
    document.getElementById('filterFrom').value = firstDay;
    document.getElementById('filterTo').value = today;

    toggleMode();

    db.collection("flights").orderBy("date", "desc").onSnapshot((snapshot) => {
        allFlights = [];
        snapshot.forEach(doc => {
            const d = doc.data();
            d.id = doc.id;
            allFlights.push(d);
        });
        filterAndPaginate(); 
        generateReport(); 
    }, (error) => {
        console.error("Error getting documents: ", error);
        alert("حدث خطأ أثناء جلب البيانات.");
    });

    db.collection("schedules").orderBy("vol", "asc").onSnapshot((snapshot) => {
        allSchedules = [];
        const tbody = document.getElementById("dbTableBody");
        tbody.innerHTML = "";
        snapshot.forEach(doc => {
            const data = doc.data();
            data.id = doc.id;
            allSchedules.push(data);
            const daysMap = {0:'D',1:'L',2:'M',3:'M',4:'J',5:'V',6:'S'};
            const daysStr = (data.days || []).map(d => `<span class="badge bg-secondary me-1">${daysMap[d]}</span>`).join('');
            
            tbody.innerHTML += `
                <tr>
                    <td>${data.cie} ${data.vol}</td>
                    <td>${data.mouv}</td>
                    <td>${data.route}</td>
                    <td>${data.time}</td>
                    <td>${data.typeAc}</td>
                    <td>${daysStr}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-warning" onclick="editSchedule('${data.id}')"><i class="fas fa-pen"></i></button>
                        <button class="btn btn-sm btn-outline-danger" onclick="deleteSchedule('${data.id}')"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>`;
        });
    });
}

// --- LOGIC: SAISIE DES VOLS ---
window.toggleMode = () => {
    const mode = document.querySelector('input[name="modeFlight"]:checked').value;
    const btn = document.getElementById("btnAction");
    const card = document.getElementById("mainCard");
    
    if(mode === 'ARRIVEE') {
        card.style.borderTopColor = "#0f172a"; 
        document.getElementById("divOffre").classList.add("d-none");
        document.getElementById("divExcedent").classList.add("d-none");
        document.getElementById("lblExtra").innerHTML = '<i class="fas fa-user-tie me-2"></i> COMMANDANT DE BORD';
        if(!document.getElementById("editDocId").value) {
            btn.className = "btn btn-primary w-100 py-3 fw-bold shadow";
            btn.innerHTML = "<i class='fas fa-save me-2'></i> ENREGISTRER L'ARRIVÉE";
        }
    } else {
        card.style.borderTopColor = "#ef4444"; 
        document.getElementById("divOffre").classList.remove("d-none");
        document.getElementById("divExcedent").classList.remove("d-none");
        document.getElementById("lblExtra").innerHTML = '<i class="fas fa-comment me-2"></i> OBS / CDB';
        if(!document.getElementById("editDocId").value) {
            btn.className = "btn btn-danger w-100 py-3 fw-bold shadow";
            btn.innerHTML = "<i class='fas fa-save me-2'></i> ENREGISTRER LE DÉPART";
        }
    }
};

document.getElementById("flightForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const mode = document.querySelector('input[name="modeFlight"]:checked').value;
    const prev = document.getElementById("inpTimePre").value;
    const reel = document.getElementById("inpTimeReel").value;
    const delayCodeVal = document.getElementById("inpDelayCode").value;
    
    const data = {
        type: mode,
        date: document.getElementById("inpDate").value,
        cie: document.getElementById("inpCie").value,
        vol: document.getElementById("inpVol").value,
        imm: document.getElementById("inpImm").value.toUpperCase(),
        typeAc: document.getElementById("inpType").value.toUpperCase(),
        route: document.getElementById("inpRoute").value.toUpperCase(),
        offre: parseInt(document.getElementById("inpOffre").value) || 0,
        timePre: prev,
        timeReel: reel,
        delayStr: document.getElementById("inpDelay").value,
        delayCode: delayCodeVal || "",
        paxFcAd: parseInt(document.getElementById("inpFcAd").value)||0,
        paxFcChd: parseInt(document.getElementById("inpFcChd").value)||0,
        paxFcInf: parseInt(document.getElementById("inpFcInf").value)||0,
        paxYcAd: parseInt(document.getElementById("inpYcAd").value)||0,
        paxYcChd: parseInt(document.getElementById("inpYcChd").value)||0,
        paxYcInf: parseInt(document.getElementById("inpYcInf").value)||0,
        bag: parseInt(document.getElementById("inpBag").value)||0,
        fret: parseInt(document.getElementById("inpFret").value)||0,
        mail: parseInt(document.getElementById("inpMail").value)||0,
        excedent: parseInt(document.getElementById("inpExcedent").value)||0,
        extra: document.getElementById("inpExtra").value,
        isCanceled: document.getElementById("inpCanceled").checked,
        createdAt: firebase.firestore.Timestamp.now()
    };

    const editId = document.getElementById("editDocId").value;
    if(editId) {
        db.collection("flights").doc(editId).update(data).then(() => resetForm());
    } else {
        db.collection("flights").add(data).then(() => resetForm());
    }
});

window.deleteFlight = (id) => { if(confirm("Supprimer ce vol ?")) db.collection("flights").doc(id).delete(); };

window.editFlight = (id) => {
    const f = allFlights.find(x => x.id === id); if(!f) return;
    
    if(f.type === 'ARRIVEE') document.getElementById('modeArr').checked = true; 
    else document.getElementById('modeDep').checked = true;
    
    document.getElementById("editDocId").value = id;
    document.getElementById("inpDate").value = f.date;
    document.getElementById("inpVol").value = f.vol;
    document.getElementById("inpCie").value = f.cie;
    document.getElementById("inpImm").value = f.imm;
    document.getElementById("inpType").value = f.typeAc;
    document.getElementById("inpRoute").value = f.route;
    document.getElementById("inpTimePre").value = f.timePre;
    document.getElementById("inpTimeReel").value = f.timeReel;
    
    const delayWrapper = document.getElementById("delayWrapper");
    document.getElementById("inpDelay").value = f.delayStr;
    const codeInput = document.getElementById("inpDelayCode");
    
    if(f.delayStr && f.delayStr !== "" && f.delayStr !== "00H00") {
        delayWrapper.classList.remove("d-none"); 
        codeInput.value = f.delayCode || "";
    } else {
        delayWrapper.classList.add("d-none");
        codeInput.value = "";
    }

    document.getElementById("inpFcAd").value = f.paxFcAd;
    document.getElementById("inpFcChd").value = f.paxFcChd;
    document.getElementById("inpFcInf").value = f.paxFcInf;
    document.getElementById("inpYcAd").value = f.paxYcAd;
    document.getElementById("inpYcChd").value = f.paxYcChd;
    document.getElementById("inpYcInf").value = f.paxYcInf;
    document.getElementById("inpBag").value = f.bag;
    document.getElementById("inpFret").value = f.fret;
    document.getElementById("inpMail").value = f.mail;
    document.getElementById("inpExcedent").value = f.excedent;
    document.getElementById("inpOffre").value = f.offre;
    document.getElementById("inpExtra").value = f.extra;
    document.getElementById("inpCanceled").checked = f.isCanceled;

    const btn = document.getElementById("btnAction");
    btn.innerHTML = '<i class="fas fa-sync me-2"></i> METTRE À JOUR';
    btn.className = "btn btn-warning w-100 py-3 fw-bold shadow";
    document.getElementById("btnCancelEdit").classList.remove("d-none");
    
    toggleMode();
    window.scrollTo(0,0);
};

window.resetForm = () => {
    document.getElementById("flightForm").reset();
    document.getElementById('inpDate').valueAsDate = new Date();
    document.getElementById("editDocId").value = "";
    document.getElementById("btnCancelEdit").classList.add("d-none");
    document.getElementById("autoFillBadge").classList.add("d-none");
    document.getElementById("delayWrapper").classList.add("d-none");
    toggleMode();
};

window.checkSchedule = () => {
    const vol = document.getElementById("inpVol").value;
    const cie = document.getElementById("inpCie").value;
    const s = allSchedules.find(x => x.vol == vol && x.cie == cie);
    if(s) {
        document.getElementById("inpRoute").value = s.route;
        document.getElementById("inpTimePre").value = s.time;
        document.getElementById("inpType").value = s.typeAc;
        if(s.mouv === 'ARRIVEE') document.getElementById('modeArr').checked = true;
        else document.getElementById('modeDep').checked = true;
        
        document.getElementById("autoFillBadge").classList.remove("d-none");
        toggleMode();
    } else {
        document.getElementById("autoFillBadge").classList.add("d-none");
    }
};

window.formatTimeInput = (i) => { let v=i.value.replace(/[^0-9]/g,''); if(v.length>2) v=v.substring(0,2)+'H'+v.substring(2,4); i.value=v; };
window.calcDelay = () => {
    const p = document.getElementById("inpTimePre").value.replace('H',':');
    const r = document.getElementById("inpTimeReel").value.replace('H',':');
    const delayInput = document.getElementById("inpDelay");
    const codeInput = document.getElementById("inpDelayCode");
    const delayWrapper = document.getElementById("delayWrapper");

    if(p && r) {
        const d1 = new Date("2000-01-01T"+p);
        const d2 = new Date("2000-01-01T"+r);
        const diff = (d2 - d1) / 60000;
        
        if(diff > 0) {
            const h = Math.floor(diff/60);
            const m = diff % 60;
            delayInput.value = `${h<10?'0'+h:h}H${m<10?'0'+m:m}`;
            delayWrapper.classList.remove("d-none");
        } else {
            delayInput.value = "";
            codeInput.value = "";
            delayWrapper.classList.add("d-none");
        }
    }
};

// --- DB LOGIC ---
window.saveSchedule = () => {
    const id = document.getElementById("editDbId").value;
    const data = {
        cie: document.getElementById("dbCie").value,
        vol: document.getElementById("dbVol").value,
        mouv: document.getElementById("dbMouv").value,
        route: document.getElementById("dbRoute").value.toUpperCase(),
        time: document.getElementById("dbTime").value,
        typeAc: document.getElementById("dbType").value.toUpperCase(),
        days: Array.from(document.querySelectorAll('.day-check:checked')).map(c => c.value)
    };
    if(id) {
        db.collection("schedules").doc(id).update(data).then(() => resetDbForm());
    } else {
        db.collection("schedules").add(data).then(() => resetDbForm());
    }
};

window.editSchedule = (id) => {
    const s = allSchedules.find(x => x.id === id);
    document.getElementById("editDbId").value = id;
    document.getElementById("dbVol").value = s.vol;
    document.getElementById("dbCie").value = s.cie;
    document.getElementById("dbMouv").value = s.mouv;
    document.getElementById("dbRoute").value = s.route;
    document.getElementById("dbTime").value = s.time;
    document.getElementById("dbType").value = s.typeAc;
    document.querySelectorAll('.day-check').forEach(c => c.checked = false);
    if(s.days) s.days.forEach(d => { const box = document.querySelector(`.day-check[value="${d}"]`); if(box) box.checked = true; });
    
    const btn = document.getElementById("btnDbAdd");
    btn.innerHTML = '<i class="fas fa-save"></i>';
    btn.className = "btn btn-warning btn-sm w-100";
    document.getElementById("btnDbCancel").style.display = 'inline-block';
};

window.resetDbForm = () => {
    document.getElementById("editDbId").value = "";
    document.getElementById("dbVol").value = "";
    document.getElementById("dbRoute").value = "";
    document.getElementById("dbTime").value = "";
    document.getElementById("dbType").value = "";
    document.querySelectorAll('.day-check').forEach(c => c.checked = false);
    const btn = document.getElementById("btnDbAdd");
    btn.innerHTML = 'AJOUTER';
    btn.className = "btn btn-success btn-sm w-100";
    document.getElementById("btnDbCancel").style.display = 'none';
};

window.deleteSchedule = (id) => { if(confirm("Supprimer ?")) db.collection("schedules").doc(id).delete(); };

window.generateScheduleFromDB = () => {
    if(!confirm("Générer le planning ?")) return;
    const start = new Date(document.getElementById("genStart").value);
    const end = new Date(document.getElementById("genEnd").value);
    const batch = db.batch();
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const day = d.getDay().toString();
        const dateStr = d.toISOString().split('T')[0];
        
        allSchedules.filter(s => s.days && s.days.includes(day)).forEach(s => {
            const ref = db.collection("flights").doc();
            batch.set(ref, {
                date: dateStr, cie: s.cie, vol: s.vol, mouv: s.mouv,
                route: s.route, type: s.mouv, typeAc: s.typeAc,
                timePre: s.time, timeReel: "", imm: "",
                createdAt: firebase.firestore.Timestamp.now(),
                paxFcAd:0, paxFcChd:0, paxFcInf:0, paxYcAd:0, paxYcChd:0, paxYcInf:0,
                bag:0, fret:0, mail:0, excedent:0, offre:0, delayStr:"", delayCode:"", extra:"", isCanceled:false
            });
        });
    }
    batch.commit().then(() => alert("Génération terminée !"));
};

// --- MODAL VIEW LOGIC ---
window.viewFlight = (id) => {
    const f = allFlights.find(x => x.id === id); if(!f) return;
    
    const isDep = f.type === 'DEPARTS';
    const header = document.getElementById('mdlHeader');
    header.className = isDep ? "modal-header text-white justify-content-center bg-danger" : "modal-header text-white justify-content-center bg-primary";
    
    document.getElementById('mdlTitle').innerText = isDep ? `DÉPART - VOL ${f.vol}` : `ARRIVÉE - VOL ${f.vol}`;
    document.getElementById('mdlDate').innerText = formatDate(f.date);
    document.getElementById('mdlVol').innerText = f.vol; 
    document.getElementById('mdlImm').innerText = f.imm;
    document.getElementById('mdlRoute').innerText = f.route; 
    document.getElementById('mdlType').innerText = f.typeAc;
    document.getElementById('mdlTimePre').innerText = f.timePre || '--'; 
    document.getElementById('mdlTimeReel').innerText = f.timeReel || '--';

    const hasDelay = f.delayStr && f.delayStr.trim() !== "" && f.delayStr !== "00H00";
    if(hasDelay) {
        document.getElementById('boxDelay').classList.remove('d-none'); 
        document.getElementById('boxOnTime').classList.add('d-none');
        document.getElementById('mdlDelay').innerText = f.delayStr;
        document.getElementById('mdlDelayCodeBadge').innerText = f.delayCode ? `CODE: ${f.delayCode}` : "CODE: --";
    } else {
        document.getElementById('boxDelay').classList.add('d-none'); 
        document.getElementById('boxOnTime').classList.remove('d-none');
    }

    const fa = parseInt(f.paxFcAd)||0, fc = parseInt(f.paxFcChd)||0, fi = parseInt(f.paxFcInf)||0;
    const ya = parseInt(f.paxYcAd)||0, yc = parseInt(f.paxYcChd)||0, yi = parseInt(f.paxYcInf)||0;
    document.getElementById('mdlFcAd').innerText = fa; document.getElementById('mdlFcChd').innerText = fc; document.getElementById('mdlFcInf').innerText = fi;
    document.getElementById('mdlFcTotal').innerText = (fa+fc); 
    
    document.getElementById('mdlYcAd').innerText = ya; document.getElementById('mdlYcChd').innerText = yc; document.getElementById('mdlYcInf').innerText = yi;
    document.getElementById('mdlYcTotal').innerText = (ya+yc); 

    document.getElementById('mdlBag').innerText = (f.bag||0)+" Kg"; 
    document.getElementById('mdlFret').innerText = (f.fret||0)+" Kg";
    document.getElementById('mdlMail').innerText = (f.mail||0)+" Kg"; 
    document.getElementById('mdlExc').innerText = (f.excedent||0)+" DA";
    
    document.getElementById('mdlExtra').innerText = f.extra || "R.A.S";
    
    if(f.isCanceled) document.getElementById('mdlCanceled').classList.remove('d-none'); 
    else document.getElementById('mdlCanceled').classList.add('d-none');

    new bootstrap.Modal(document.getElementById('modalFinalV5')).show();
};

// --- TABLES & FILTER ---
window.filterAndPaginate = () => {
    const d = document.getElementById("searchDate").value;
    const filtered = d ? allFlights.filter(f => f.date === d) : allFlights;
    renderTable(filtered.filter(f => f.cie !== 'SF'), 'AH', currentPageAH);
    renderTable(filtered.filter(f => f.cie === 'SF'), 'SF', currentPageSF);
};

function renderTable(data, type, page) {
    const tbody = document.getElementById(`tableBody${type}`); 
    tbody.innerHTML = "";
    const pages = Math.ceil(data.length / rowsPerPage) || 1;
    if(page > pages) page = pages;
    
    const start = (page - 1) * rowsPerPage;
    const subset = data.slice(start, start + rowsPerPage);

    subset.forEach(f => {
        const row = document.createElement("tr");
        const btns = `
            <button class="btn btn-sm btn-link text-primary" onclick="viewFlight('${f.id}')"><i class="fas fa-eye fa-lg"></i></button>
            <button class="btn btn-sm btn-link text-secondary" onclick="editFlight('${f.id}')"><i class="fas fa-pen fa-lg"></i></button>
            <button class="btn btn-sm btn-link text-danger" onclick="deleteFlight('${f.id}')"><i class="fas fa-trash fa-lg"></i></button>
        `;
        
        if(f.isCanceled) {
            row.className = "table-danger";
            row.innerHTML = `<td>${formatDate(f.date)}</td><td><b>${f.vol}</b></td><td>${f.imm}</td><td>${f.route}</td><td class="fw-bold">ANNULÉ</td><td>-</td><td>${btns}</td>`;
        } else {
            const badge = f.type === 'ARRIVEE' ? '<span class="badge bg-primary">ARR</span>' : '<span class="badge bg-danger">DEP</span>';
            
            let timeDisplay = f.timeReel || f.timePre; 
            if(f.delayStr && f.delayStr !== "00H00") {
                timeDisplay += `<br><span class="badge bg-danger">${f.delayStr} (DL:${f.delayCode || '--'})</span>`;
            }
            
            row.innerHTML = `<td>${formatDate(f.date)}</td><td>${badge} <b class="fs-6">${f.vol}</b></td><td>${f.imm} <small class="text-muted">(${f.typeAc})</small></td><td>${f.route}</td><td class="fw-bold fs-6">${timeDisplay}</td><td>${f.bag||0}</td><td>${btns}</td>`;
        }
        tbody.appendChild(row);
    });

    const pag = document.getElementById(`pagination${type}`); 
    pag.innerHTML = "";
    for(let i=1; i<=pages; i++) {
        pag.innerHTML += `<button class="page-btn ${i===page?'active':''}" onclick="changePage('${type}',${i})">${i}</button>`;
    }
}

window.changePage = (t,p) => { 
    if(t==='AH') currentPageAH=p; else currentPageSF=p; 
    filterAndPaginate(); 
};
window.clearSearch = () => { document.getElementById("searchDate").value = ""; filterAndPaginate(); };

function formatDate(d) { if(!d) return ""; const [y,m,x] = d.split("-"); return `${x}/${m}/${y}`; }

// --- REPORT STATISTICS ---
window.generateReport = () => {
    const from = document.getElementById("filterFrom").value;
    const to = document.getElementById("filterTo").value;
    const type = document.getElementById("statFilterType").value;
    const cie = document.getElementById("statFilterCie").value;
    
    // العناصر التي سيتم تحديثها
    const tbody = document.getElementById("statsBody");
    const tfoot = document.getElementById("statsFooter");
    const thead = document.getElementById("statsHeader");
    const printCie = document.getElementById("printCie");
    const printMouv = document.getElementById("printMouv");
    const printPeriod = document.getElementById("printPeriod");

    // تنظيف الجدول
    tbody.innerHTML = "";
    tfoot.innerHTML = "";
    thead.innerHTML = "";

    if(!from || !to) { return; }

    // تحديث ترويسة الطباعة
    printCie.innerText = cie === 'ALL' ? 'TOUTES COMPAGNIES' : `COMPAGNIE : ${cie}`;
    printMouv.innerText = type === 'ARRIVEE' ? 'MOUVEMENT : ARRIVÉE' : 'MOUVEMENT : DÉPART';
    printMouv.className = type === 'ARRIVEE' ? 'badge bg-primary text-white p-2' : 'badge bg-danger text-white p-2';
    printPeriod.innerText = `PÉRIODE : DU ${formatDate(from)} AU ${formatDate(to)}`;

    // بناء ترويسة الجدول ديناميكياً
    let headerHTML = "";
    if(type === 'ARRIVEE') {
        // حذف Offre في الوصول وإضافة CNL
        headerHTML = `<tr><th>DEST</th><th>VOLS (OK)</th><th>CNL</th><th>PAX F</th><th>PAX Y</th><th>BAG</th><th>FRET</th><th>POSTE</th><th>EXC</th></tr>`;
    } else {
        // إظهار Offre في الإقلاع وإضافة CNL
        headerHTML = `<tr><th>OFFRE</th><th>DEST</th><th>VOLS (OK)</th><th>CNL</th><th>PAX F</th><th>PAX Y</th><th>BAG</th><th>FRET</th><th>POSTE</th><th>EXC</th></tr>`;
    }
    thead.innerHTML = headerHTML;

    // فلترة البيانات
    const subset = allFlights.filter(f => {
        return f.date >= from && f.date <= to && f.type === type && (cie === 'ALL' || f.cie === cie);
    });

    if(subset.length === 0) {
        const colSpan = type === 'ARRIVEE' ? 9 : 10;
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="text-muted py-3">Aucune donnée trouvée pour cette période.</td></tr>`;
        return;
    }

    // تجميع الإحصائيات
    const stats = {};
    subset.forEach(f => {
        const key = f.route || "INCONNU";
        if(!stats[key]) {
            stats[key] = { count:0, cnl:0, offre:0, paxF:0, paxY:0, bag:0, fret:0, mail:0, exc:0 };
        }
        
        if(f.isCanceled) {
            stats[key].cnl++;
        } else {
            const pf = (parseInt(f.paxFcAd)||0) + (parseInt(f.paxFcChd)||0);
            const py = (parseInt(f.paxYcAd)||0) + (parseInt(f.paxYcChd)||0);
            
            stats[key].count++; // Only OK flights
            stats[key].offre += parseInt(f.offre)||0;
            stats[key].paxF += pf;
            stats[key].paxY += py;
            stats[key].bag += parseInt(f.bag)||0;
            stats[key].fret += parseInt(f.fret)||0;
            stats[key].mail += parseInt(f.mail)||0;
            stats[key].exc += parseInt(f.excedent)||0;
        }
    });

    let tOffre=0, tVol=0, tCnl=0, tF=0, tY=0, tBag=0, tFret=0, tMail=0, tExc=0;

    for(const [route, d] of Object.entries(stats)) {
        tOffre += d.offre;
        tVol += d.count;
        tCnl += d.cnl;
        tF += d.paxF;
        tY += d.paxY;
        tBag += d.bag;
        tFret += d.fret;
        tMail += d.mail;
        tExc += d.exc;

        let rowHTML = "";
        if(type === 'ARRIVEE') {
            // بدون Offre
            rowHTML = `
                <tr>
                    <td class="fw-bold text-primary">${route}</td>
                    <td class="fw-bold">${d.count}</td>
                    <td class="fw-bold text-danger">${d.cnl > 0 ? d.cnl : '-'}</td>
                    <td>${d.paxF}</td>
                    <td>${d.paxY}</td>
                    <td>${d.bag}</td>
                    <td>${d.fret}</td>
                    <td>${d.mail}</td>
                    <td>${d.exc}</td>
                </tr>
            `;
        } else {
            // مع Offre
            rowHTML = `
                <tr>
                    <td>${d.offre}</td>
                    <td class="fw-bold text-primary">${route}</td>
                    <td class="fw-bold">${d.count}</td>
                    <td class="fw-bold text-danger">${d.cnl > 0 ? d.cnl : '-'}</td>
                    <td>${d.paxF}</td>
                    <td>${d.paxY}</td>
                    <td>${d.bag}</td>
                    <td>${d.fret}</td>
                    <td>${d.mail}</td>
                    <td>${d.exc}</td>
                </tr>
            `;
        }
        tbody.innerHTML += rowHTML;
    }

    let footerHTML = "";
    if(type === 'ARRIVEE') {
        footerHTML = `
            <tr class="table-dark">
                <td>TOTAL</td>
                <td>${tVol}</td>
                <td class="${tCnl > 0 ? 'text-danger' : ''}">${tCnl}</td>
                <td>${tF}</td>
                <td>${tY}</td>
                <td>${tBag}</td>
                <td>${tFret}</td>
                <td>${tMail}</td>
                <td>${tExc}</td>
            </tr>
        `;
    } else {
        footerHTML = `
            <tr class="table-dark">
                <td>${tOffre}</td>
                <td>TOTAL</td>
                <td>${tVol}</td>
                <td class="${tCnl > 0 ? 'text-danger' : ''}">${tCnl}</td>
                <td>${tF}</td>
                <td>${tY}</td>
                <td>${tBag}</td>
                <td>${tFret}</td>
                <td>${tMail}</td>
                <td>${tExc}</td>
            </tr>
        `;
    }
    tfoot.innerHTML = footerHTML;
};

// --- EXCEL EXPORT ---
window.exportToExcel = () => {
    if (!allFlights || allFlights.length === 0) {
        alert("Aucune donnée à exporter.");
        return;
    }
    const dataToExport = allFlights.map(f => {
        return {
            "Date": f.date,
            "Vol": f.cie + " " + f.vol,
            "Imm": f.imm,
            "Route": f.route,
            "Mouv": f.type,
            "STD": f.timePre,
            "ATA": f.timeReel,
            "DLY Durée": f.delayStr || "",
            "DLY Code": f.delayCode || "",
            "Type": f.typeAc,
            "Pax F/C": (f.paxFcAd || 0) + (f.paxFcChd || 0),
            "Pax Y/C": (f.paxYcAd || 0) + (f.paxYcChd || 0),
            "Total Pax": ((f.paxFcAd||0)+(f.paxFcChd||0)+(f.paxYcAd||0)+(f.paxYcChd||0)),
            "Bag": f.bag || 0,
            "Fret": f.fret || 0,
            "Poste": f.mail || 0,
            "Exc": f.excedent || 0,
            "Obs": f.extra || ""
        };
    });
    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Vols");
    XLSX.writeFile(wb, `Export_LOO_${new Date().toISOString().slice(0,10)}.xlsx`);
};