const ADMIN_API_URL = 'https://script.google.com/macros/s/AKfycbwQtEdZ-Y-NIgFFoWCmqQap-hCdfHk6lTFjSqswH-bOS75MkPr4PFz31S-TuFea9KE/exec';

let photoBase64 = '';
let signatureBase64 = '';
let fetchedStudentData = null;
let currentSubjectsConfig = [];
let isRegistrationOpen = true;
let lastReceiptToken = '';

/**
 * Verhoeff Checksum Algorithm for Indian Aadhaar Number Validation
 * Rejects invalid prefixes (0, 1), repeated numbers (999999999999), and checksum mismatches.
 */
const Verhoeff = {
    d: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
        [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
        [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
        [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
        [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
        [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
        [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
        [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
        [9, 8, 7, 6, 5, 4, 3, 2, 1, 0]
    ],
    p: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
        [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
        [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
        [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
        [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
        [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
        [7, 0, 4, 6, 9, 1, 3, 2, 5, 8]
    ],
    validate: function (aadhaarNumber) {
        if (!aadhaarNumber || typeof aadhaarNumber !== 'string') return false;
        const clean = aadhaarNumber.replace(/\s+/g, '');
        if (!/^\d{12}$/.test(clean)) return false;
        if (clean[0] === '0' || clean[0] === '1') return false;
        if (/^(\d)\1{11}$/.test(clean)) return false;

        let c = 0;
        const invertedArray = clean.split('').map(Number).reverse();
        for (let i = 0; i < invertedArray.length; i++) {
            c = this.d[c][this.p[i % 8][invertedArray[i]]];
        }
        return c === 0;
    }
};

function showLoader(message = 'कृपया प्रतीक्षा करें...') {
    const loader = document.getElementById('loader');
    if (loader) {
        const p = loader.querySelector('p');
        if(p) p.textContent = message;
        loader.style.display = 'flex';
    }
}

function hideLoader() {
    const loader = document.getElementById('loader');
    if (loader) {
        loader.style.display = 'none';
    }
}

function updateProgressStep(step) {
    document.querySelectorAll('.progress-step').forEach((el, index) => {
        el.classList.remove('active', 'completed');
        if (index + 1 < step) el.classList.add('completed');
        else if (index + 1 === step) el.classList.add('active');
    });
    
    document.querySelectorAll('.progress-divider').forEach((el, index) => {
        el.classList.remove('active');
        if (index + 1 < step) el.classList.add('active');
    });
}

// Smart Photo & Signature Upload Studio (Any image size/format -> Interactive Crop + Auto JPEG)
const photoInput = document.getElementById('studentPhoto');
const photoPreview = document.getElementById('photoPreview');
const signInput = document.getElementById('studentSignature');
const signPreview = document.getElementById('signaturePreview');

const photoUploader = window.UhsFormUX ? window.UhsFormUX.setupSmartImageUpload({
    type: 'photo',
    fileInputId: 'studentPhoto',
    previewElId: 'photoPreview',
    onReady: (b64) => { photoBase64 = b64; },
    onClear: () => { photoBase64 = ''; }
}) : null;

const signUploader = window.UhsFormUX ? window.UhsFormUX.setupSmartImageUpload({
    type: 'signature',
    fileInputId: 'studentSignature',
    previewElId: 'signaturePreview',
    onReady: (b64) => { signatureBase64 = b64; },
    onClear: () => { signatureBase64 = ''; }
}) : null;

let regDraftCtrl = null;

function notifyRegError(el, msg) {
    if (window.UhsFormUX) {
        if (el) window.UhsFormUX.scrollToInvalidField(el, msg);
        else window.UhsFormUX.showToast(msg, 'error');
    } else {
        alert(msg);
        if (el && el.focus) el.focus();
    }
}

// Validation inputs
['mobile', 'pinCode', 'aadhaar', 'apaarId', 'bankAccount', 'regStudentCode', 'downloadAadhaar'].forEach(id => {
    const field = document.getElementById(id);
    if (field) {
        field.addEventListener('input', function () {
            this.value = this.value.replace(/\D/g, '');
        });
    }
});

// Live inline validation & IFSC Auto-Fill
if (window.UhsFormUX) {
    window.UhsFormUX.setupIfscLookup({
        ifscInputId: 'bankIFSC',
        bankNameInputId: 'bankName',
        uppercaseBankName: false
    });

    const regAadhaarValidator = (val, isBlur) => {
        if (val.length < 12) return isBlur ? { state: 'invalid', text: '❌ आधार 12 अंकों का होना चाहिए' } : { state: 'neutral', text: `${val.length}/12 अंक` };
        return Verhoeff.validate(val)
            ? { state: 'valid', text: '✅ वैध आधार संख्या' }
            : { state: 'invalid', text: '❌ अमान्य आधार संख्या (Checksum Failed)' };
    };
    window.UhsFormUX.attachInlineValidation('aadhaar', regAadhaarValidator);
    window.UhsFormUX.attachInlineValidation('downloadAadhaar', regAadhaarValidator);
    window.UhsFormUX.attachInlineValidation('mobile', (v, b) => v.length < 10 ? (b ? { state: 'invalid', text: '❌ मोबाइल नंबर 10 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/10 अंक` }) : { state: 'valid', text: '✅ सही मोबाइल नंबर' });
    window.UhsFormUX.attachInlineValidation('pinCode', (v, b) => v.length < 6 ? (b ? { state: 'invalid', text: '❌ पिन कोड 6 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/6 अंक` }) : { state: 'valid', text: '✅ सही पिन कोड' });
    window.UhsFormUX.attachInlineValidation('bankAccount', (v, b) => v.length < 9 ? (b ? { state: 'invalid', text: '❌ खाता संख्या कम से कम 9 अंकों की होनी चाहिए' } : { state: 'neutral', text: `${v.length} अंक` }) : { state: 'valid', text: '✅ मान्य खाता संख्या' });
    window.UhsFormUX.attachInlineValidation('apaarId', (v, b) => v.length < 12 ? (b ? { state: 'invalid', text: '❌ APAAR ID 12 अंकों की होनी चाहिए' } : { state: 'neutral', text: `${v.length}/12 अंक` }) : { state: 'valid', text: '✅ सही APAAR ID' });
}

const bankIFSC = document.getElementById('bankIFSC');
if (bankIFSC) {
    bankIFSC.addEventListener('input', function () {
        this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 11);
    });
}

['studentName', 'fatherName', 'motherName'].forEach(id => {
    const field = document.getElementById(id);
    if(field) {
        field.addEventListener('input', function() {
            this.value = this.value.replace(/[^a-zA-Z\u0900-\u097F .]/g, '');
        });
    }
});

const bankName = document.getElementById('bankName');
if(bankName) {
    bankName.addEventListener('input', function() {
        this.value = this.value.replace(/[^a-zA-Z ]/g, '');
    });
}

// Basic text for marks and addresses (no punctuation allowed)
['mark1', 'mark2', 'address', 'townCity', 'district'].forEach(id => {
    const field = document.getElementById(id);
    if(field) {
        field.addEventListener('input', function() {
            this.value = this.value.replace(/[^a-zA-Z0-9\u0900-\u097F\s]/g, '');
        });
    }
});

// Email strict input and non-blocking inline validation
const emailF = document.getElementById('email');
if(emailF) {
    emailF.addEventListener('input', function() {
        this.value = this.value.replace(/[^a-zA-Z0-9.@_-]/g, '');
    });
    if (window.UhsFormUX) {
        window.UhsFormUX.attachInlineValidation('email', (val, isBlur) => {
            if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) return { state: 'valid', text: '✅ सही ईमेल' };
            return isBlur ? { state: 'invalid', text: '❌ कृपया सही ईमेल पता दर्ज करें (उदा. name@gmail.com)' } : { state: 'neutral', text: '' };
        });
    }
}

// ── Uniform DD/MM/YYYY Date Formatter & Input Mask ──────────────────────────
function formatToDDMMYYYY(dobStr) {
    if (!dobStr) return '';
    let raw = String(dobStr).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        const parts = raw.split('-');
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    // If ISO string with T, parse in Indian Standard Time (UTC+05:30)
    if (raw.includes('T')) {
        const dt = new Date(raw);
        if (!isNaN(dt.getTime())) {
            const ist = new Date(dt.getTime() + (5.5 * 3600 * 1000));
            const day = String(ist.getUTCDate()).padStart(2, '0');
            const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
            const year = ist.getUTCFullYear();
            return `${day}/${month}/${year}`;
        }
    }
    const dateRegex = /([a-zA-Z]{3}) (\d{1,2}) (\d{4})/;
    const match = raw.match(dateRegex);
    if (match) {
        const months = {Jan:'01',Feb:'02',Mar:'03',Apr:'04',May:'05',Jun:'06',Jul:'07',Aug:'08',Sep:'09',Oct:'10',Nov:'11',Dec:'12'};
        return `${match[2].padStart(2, '0')}/${months[match[1]] || '01'}/${match[3]}`;
    }
    try {
        const d = new Date(raw);
        if (!isNaN(d.getTime())) {
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
        }
    } catch(e) {}
    return raw;
}

function attachDateMask(inputEl, hiddenPickerEl, btnCalendarEl) {
    if (!inputEl) return;

    inputEl.addEventListener('input', function(e) {
        if (e.inputType && e.inputType.startsWith('delete')) return;
        let v = this.value.replace(/\D/g, '');
        if (v.length > 8) v = v.substring(0, 8);
        if (v.length > 4) {
            this.value = v.substring(0, 2) + '/' + v.substring(2, 4) + '/' + v.substring(4);
        } else if (v.length > 2) {
            this.value = v.substring(0, 2) + '/' + v.substring(2);
        } else {
            this.value = v;
        }
    });

    if (hiddenPickerEl && btnCalendarEl) {
        btnCalendarEl.addEventListener('click', function() {
            const current = inputEl.value.trim();
            if (/^\d{2}\/\d{2}\/\d{4}$/.test(current)) {
                const parts = current.split('/');
                hiddenPickerEl.value = `${parts[2]}-${parts[1]}-${parts[0]}`;
            }
            if (typeof hiddenPickerEl.showPicker === 'function') {
                try {
                    hiddenPickerEl.showPicker();
                } catch(err) {
                    hiddenPickerEl.click();
                }
            } else {
                hiddenPickerEl.focus();
                hiddenPickerEl.click();
            }
        });

        hiddenPickerEl.addEventListener('change', function() {
            if (this.value) {
                const parts = this.value.split('-');
                if (parts.length === 3) {
                    inputEl.value = `${parts[2]}/${parts[1]}/${parts[0]}`;
                    inputEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        });
    }
}

// Initialize date masks for search DOB, form DOB, and receipt download DOB
attachDateMask(
    document.getElementById('searchDob'),
    document.getElementById('hiddenSearchDobPicker'),
    document.getElementById('btnSearchDobCalendar')
);
attachDateMask(
    document.getElementById('dob'),
    document.getElementById('hiddenDobPicker'),
    document.getElementById('btnDobCalendar')
);
attachDateMask(
    document.getElementById('downloadDob'),
    document.getElementById('hiddenDownloadDobPicker'),
    document.getElementById('btnDownloadDobCalendar')
);

// Search Mode Tab Buttons
let isCodeSearchMode = true;
const tabSearchByCode = document.getElementById('tabSearchByCode');
const tabSearchByRoll = document.getElementById('tabSearchByRoll');

function setSearchMode(mode) {
    isCodeSearchMode = (mode === 'code');
    if (tabSearchByCode) tabSearchByCode.classList.toggle('active', isCodeSearchMode);
    if (tabSearchByRoll) tabSearchByRoll.classList.toggle('active', !isCodeSearchMode);

    const codeGroup = document.getElementById('searchCodeGroup');
    const rollGroup = document.getElementById('searchRollGroup');
    const dobGroup = document.getElementById('searchDobGroup');

    if (codeGroup) codeGroup.style.display = isCodeSearchMode ? 'block' : 'none';
    if (rollGroup) rollGroup.style.display = isCodeSearchMode ? 'none' : 'block';
    if (dobGroup) dobGroup.style.display = 'block';

    if (isCodeSearchMode) {
        const rollInput = document.getElementById('searchRollNo');
        if (rollInput) rollInput.value = '';
    } else {
        const codeInput = document.getElementById('regStudentCode');
        if (codeInput) codeInput.value = '';
    }
}

if (tabSearchByCode) tabSearchByCode.addEventListener('click', () => setSearchMode('code'));
if (tabSearchByRoll) tabSearchByRoll.addEventListener('click', () => setSearchMode('roll_dob'));

let currentActiveAcademicSession = '';
let currentRegSessionLabel = '';

const applyPublicRegSettings = (settings) => {
    if (!settings) return;
    if (settings.active_session) {
        currentActiveAcademicSession = settings.active_session;
    }
    if (settings.registration_session) {
        currentRegSessionLabel = settings.registration_session;
        const sessionEl = document.getElementById('academicSession');
        if (sessionEl) sessionEl.textContent = currentRegSessionLabel;
        const closedEl = document.getElementById('closedRegSessionLabel');
        if (closedEl) closedEl.textContent = currentRegSessionLabel;
    }
    const isRegOpen = settings.registration_open === true || settings.registration_open === "ON" || settings.registration_open === "true";
    isRegistrationOpen = isRegOpen;
    const closedNotice = document.getElementById('portalClosedNotice');
    const searchSec = document.getElementById('searchSection');
    const progCont = document.getElementById('progressContainer');

    if (!isRegOpen) {
        if (closedNotice) closedNotice.style.display = 'block';
        if (searchSec) searchSec.style.display = 'none';
        if (progCont) progCont.style.display = 'none';

        const btnShowReceipt = document.getElementById('btnShowReceiptFinderOnly');
        if (btnShowReceipt) {
            btnShowReceipt.onclick = () => {
                if (searchSec) searchSec.style.display = 'block';
                const existingBox = document.getElementById('existingReceiptBox');
                if (existingBox) existingBox.style.display = 'block';
                closedNotice.style.display = 'none';
            };
        }
    } else {
        if (closedNotice) closedNotice.style.display = 'none';
        if (searchSec) searchSec.style.display = 'block';
        if (progCont) progCont.style.display = 'flex';
    }
};

// Check portal settings immediately with sessionStorage warm cache (eliminates open flash/delay)
async function checkPortalSettings() {
    try {
        const cachedRaw = sessionStorage.getItem('uhs_public_settings_v1');
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && cached.expiry && Date.now() < cached.expiry && cached.settings) {
                applyPublicRegSettings(cached.settings);
            }
        }
    } catch (_) {}

    try {
        const res = await fetch(`${ADMIN_API_URL}?action=public.settings.get`);
        const data = await res.json();
        if (data && data.success && data.settings) {
            try {
                sessionStorage.setItem('uhs_public_settings_v1', JSON.stringify({
                    expiry: Date.now() + 90 * 1000,
                    settings: data.settings
                }));
            } catch (_) {}
            applyPublicRegSettings(data.settings);
        }
    } catch (e) {
        console.warn("Settings check failed, defaulting to active:", e);
    }
}
void checkPortalSettings();

// Class change listener
const regClass = document.getElementById('regClass');
if(regClass) {
    regClass.addEventListener('change', function() {
        const streamBlock = document.getElementById('searchStreamBlock');
        if (this.value === '11') {
            streamBlock.style.display = 'block';
        } else {
            streamBlock.style.display = 'none';
            document.getElementById('searchStream').value = '';
        }
    });
}

// Fetch Student
document.getElementById('btnFetchStudent').addEventListener('click', async () => {
    const classNum = document.getElementById('regClass').value;
    const streamVal = document.getElementById('searchStream') ? document.getElementById('searchStream').value : "";
    const isCodeSearch = isCodeSearchMode;
    
    const studentCode = document.getElementById('regStudentCode') ? document.getElementById('regStudentCode').value.trim() : "";
    const rollNo = document.getElementById('searchRollNo') ? document.getElementById('searchRollNo').value.trim() : "";
    const searchDob = document.getElementById('searchDob') ? document.getElementById('searchDob').value.trim() : "";
    const fetchMsg = document.getElementById('fetchMessage');

    if (!classNum) {
        alert("कृपया कक्षा का चयन करें।");
        return;
    }

    if (classNum === '11' && !streamVal) {
        alert("कृपया संकाय (Stream) चुनें।");
        return;
    }

    if (!searchDob) {
        alert("सुरक्षा सत्यापन के लिए जन्म तिथि (Date of Birth) दर्ज करना अनिवार्य है।");
        return;
    }

    if (isCodeSearch && !studentCode) {
        alert("कृपया छात्र कोड दर्ज करें।");
        return;
    }

    if (!isCodeSearch && !rollNo) {
        alert("कृपया क्रमांक (Roll No.) दर्ज करें।");
        return;
    }

    showLoader("छात्र विवरण खोजा जा रहा है...");
    fetchMsg.textContent = "";

    try {
        let url = `${ADMIN_API_URL}?action=public.registration.getStudent&className=${classNum}`;
        if (currentActiveAcademicSession) {
            url += `&academicYear=${encodeURIComponent(currentActiveAcademicSession)}`;
        }
        if (classNum === '11' && streamVal) {
            url += `&stream=${encodeURIComponent(streamVal)}`;
        }
        url += `&dob=${encodeURIComponent(searchDob)}`;
        if (isCodeSearch) {
            url += `&studentCode=${encodeURIComponent(studentCode)}`;
        } else {
            url += `&rollNo=${encodeURIComponent(rollNo)}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        const arCard = document.getElementById('alreadyRegisteredCard');
        if (arCard) arCard.style.display = 'none';

        const isAlready = data.alreadyRegistered || (data.student && data.student.alreadyRegistered);

        if (isAlready) {
            document.getElementById('registrationDetails').style.display = 'none';
            fetchMsg.textContent = "";
            if (arCard) {
                arCard.style.display = 'block';
                const stObj = data.student?.student || data.student || {};
                const regId = data.regId || data.student?.regId || stObj.regId || '-';
                const stName = stObj.studentName || data.student?.studentName || '-';
                const roll = stObj.rollNo || data.student?.rollNo || '-';
                const stStatus = data.status || data.student?.status || 'Pending';
                const stStream = stObj.stream || data.student?.stream || (classNum === '11' ? streamVal : '');

                document.getElementById('arStudentName').textContent = stName;
                document.getElementById('arRegId').textContent = regId;
                document.getElementById('arClassRoll').textContent = `Class ${classNum}${stStream ? ' (' + stStream + ')' : ''}, Roll: ${roll}`;
                document.getElementById('arStatus').textContent = (stStatus.toLowerCase() === 'verified') ? '✓ Verified (सत्यापित)' : '⏳ Pending (सत्यापन लंबित)';
                
                const btnAr = document.getElementById('btnArDownloadReceipt');
                const arReceiptToken = data.receiptToken || data.student?.receiptToken || '';
                if (btnAr) {
                    btnAr.onclick = () => {
                        if (regId && regId !== '-') {
                            openRegistrationReceipt(regId, arReceiptToken);
                        }
                    };
                }
            }
            updateProgressStep(1);
            return;
        }

        if (data.success && data.student) {
            fetchedStudentData = data.student;
            if (classNum === '11') {
                fetchedStudentData.stream = streamVal;
            }
            populateForm(data.student);
            document.getElementById('registrationDetails').style.display = 'block';
            fetchMsg.textContent = "विद्यार्थी मिल गया! कृपया शेष विवरण भरें।";
            fetchMsg.style.color = "#10b981";
            updateProgressStep(2);

            // Auto-fill Bank Name if student record already has IFSC
            const ifscEl = document.getElementById('bankIFSC');
            const bankEl = document.getElementById('bankName');
            if (ifscEl && ifscEl.value.trim().length === 11 && bankEl && !bankEl.value.trim()) {
                ifscEl.dispatchEvent(new Event('blur'));
            }

            // Initialize per-student auto-save draft (fills only empty fields so SchoolDB data is preserved)
            if (window.UhsFormUX) {
                const stKey = (data.student.studentCode || `${data.student.className}_${data.student.rollNo}`).replace(/[^\w-]/g, '_');
                const oldBar = document.querySelector('.ux-draft-bar');
                if (oldBar) oldBar.remove();
                regDraftCtrl = window.UhsFormUX.setupAutoDraft({
                    storageKey: `uhs_reg_draft_v1_${stKey}`,
                    formSelector: '#registrationForm',
                    mountBeforeSelector: '#registrationDetails',
                    onlyFillEmpty: true,
                    fieldIds: [
                        'aadhaar', 'mobile', 'bankName', 'bankAccount', 'bankIFSC',
                        'apaarId', 'email', 'caste', 'religion', 'maritalStatus', 'medium',
                        'differentlyAbled', 'visuallyImpaired', 'mark1', 'mark2',
                        'address', 'townCity', 'district', 'pinCode'
                    ]
                });
                if (regDraftCtrl) regDraftCtrl.restore();
            }
        } else {
            document.getElementById('registrationDetails').style.display = 'none';
            fetchMsg.textContent = data.error || data.message || "आप फॉर्म भरने के योग्य नहीं हैं या विवरण सुलभ नहीं है। (You are not eligible or details not found.)";
            fetchMsg.style.color = "#ef4444";
        }
    } catch (err) {
        document.getElementById('registrationDetails').style.display = 'none';
        fetchMsg.textContent = "सर्वर त्रुटि। (Server error.)";
        fetchMsg.style.color = "#ef4444";
    } finally {
        hideLoader();
    }
});

function populateForm(student) {
    document.getElementById('studentName').value = student.studentName || '';
    document.getElementById('fatherName').value = student.fatherName || '';
    document.getElementById('motherName').value = student.motherName || '';
    
    // Format DOB to DD/MM/YYYY for uniform display across all devices
    document.getElementById('dob').value = formatToDDMMYYYY(student.dob);

    // Populate Gender from student record if available
    let g = String(student.gender || '').trim().toLowerCase();
    let gVal = '';
    if (g === 'm' || g === 'male' || g === 'पुरुष' || g === 'पु.') gVal = 'Male';
    else if (g === 'f' || g === 'female' || g === 'महिला' || g === 'म.') gVal = 'Female';
    else if (g === 'transgender' || g === 'other' || g === 'तृतीय लिंग') gVal = 'Transgender';
    else gVal = student.gender || '';
    if (document.getElementById('gender')) {
        document.getElementById('gender').value = gVal;
    }

    document.getElementById('aadhaar').value = student.aadhaar || '';
    document.getElementById('mobile').value = student.mobile || '';
    document.getElementById('bankAccount').value = student.bankAccount || '';
    document.getElementById('bankIFSC').value = student.bankIFSC || '';
    if (document.getElementById('religion')) {
        document.getElementById('religion').value = student.religion || '';
    }
    if (document.getElementById('medium')) {
        document.getElementById('medium').value = student.medium || 'Hindi';
    }
    
    // Always false as we collect via dropdowns even if they have old tags
    document.getElementById('hasExistingSubjects').value = "false";
    const existingMsg = document.getElementById('existingSubjectsMsg');
    
    if (student.subjects && student.subjects.length > 0) {
        existingMsg.style.display = 'block';
    } else {
        existingMsg.style.display = 'none';
    }

    const classNum = parseInt(student.className, 10);
    if (classNum === 11) {
        loadSubjectDropdowns(11, fetchedStudentData.stream);
    } else {
        loadSubjectDropdowns(9, "");
    }
}

async function loadSubjectDropdowns(classNum, stream) {
    if (classNum === 11 && !stream) {
        document.getElementById('subjectGrid').innerHTML = '';
        return;
    }
    
    showLoader("विषय लोड हो रहे हैं...");
    try {
        const url = `${ADMIN_API_URL}?action=public.subject.tag.getDropdowns&classNum=${classNum}&stream=${stream}&academicYear=${fetchedStudentData.academicYear}`;
        const response = await fetch(url);
        const data = await response.json();
        
        if (data.success && data.subjects) {
            currentSubjectsConfig = data.subjects;
            renderSubjectDropdowns(classNum);
            
            // Pre-select if they have existing tags
            if (fetchedStudentData.subjects && fetchedStudentData.subjects.length > 0) {
                const selects = Array.from(document.querySelectorAll('.subject-select'));
                for (let i = 0; i < selects.length; i++) {
                    if (fetchedStudentData.subjects[i]) {
                        const sel = selects[i];
                        const availableOpts = Array.from(sel.options).map(o => o.value);
                        if (availableOpts.includes(fetchedStudentData.subjects[i])) {
                            sel.value = fetchedStudentData.subjects[i];
                            updateSubjectDropdowns(); // Apply exclusions immediately for the next dropdowns
                        }
                    }
                }
            }
        }
    } catch(err) {
        console.error(err);
        alert("Failed to load subjects.");
    } finally {
        hideLoader();
    }
}

function renderSubjectDropdowns(classNum) {
    const grid = document.getElementById('subjectGrid');
    let html = '';
    
    if (classNum === 9) {
        html += `<div style="grid-column: 1 / -1; margin-bottom: 15px;">
            <p style="font-weight: 600; margin-bottom: 8px; color: #0f172a;">अनिवार्य विषय (Compulsory Subjects):</p>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <span style="background: #e2e8f0; padding: 6px 15px; border-radius: 6px; font-weight: 500;">Mathematics</span>
                <span style="background: #e2e8f0; padding: 6px 15px; border-radius: 6px; font-weight: 500;">Science</span>
                <span style="background: #e2e8f0; padding: 6px 15px; border-radius: 6px; font-weight: 500;">Social Science</span>
                <span style="background: #e2e8f0; padding: 6px 15px; border-radius: 6px; font-weight: 500;">English</span>
            </div>
        </div>`;
    }

    const l1Opts = currentSubjectsConfig.filter(s => s.group === "Language 1");
    const l2Opts = currentSubjectsConfig.filter(s => s.group === "Language 2");
    
    html += buildSelect("Language 1 (MIL)", "sub_l1", l1Opts, true);
    html += buildSelect("Language 2 (SIL)", "sub_l2", l2Opts, true);
    
    if (classNum === 11) {
        const elecOpts = currentSubjectsConfig.filter(s => s.group === "Elective");
        const addOpts = currentSubjectsConfig.filter(s => s.group === "Additional");
        
        html += buildSelect("Elective 1", "sub_e1", elecOpts, true);
        html += buildSelect("Elective 2", "sub_e2", elecOpts, true);
        html += buildSelect("Elective 3", "sub_e3", elecOpts, true);
        html += buildSelect("Additional Subject", "sub_add", addOpts, false, true);
    }
    
    grid.innerHTML = html;

    // Attach listeners for dynamic filtering
    document.querySelectorAll('.subject-select').forEach(sel => {
        sel.addEventListener('change', updateSubjectDropdowns);
    });
}

function buildSelect(label, id, options, required, isOptional = false) {
    let html = `<div class="input-group"><label>${label} ${required ? '<span style="color:red">*</span>' : ''}</label>`;
    html += `<select id="${id}" class="subject-select" data-group="${options[0]?.group || ''}" ${required ? 'required' : ''}>`;
    html += `<option value="">-- चुनें (Select) --</option>`;
    if (isOptional) {
        html += `<option value="NONE">None</option>`;
    }
    options.forEach(opt => {
        html += `<option value="${opt.name}">${opt.name}</option>`;
    });
    html += `</select></div>`;
    return html;
}

function updateSubjectDropdowns() {
    const classNum = parseInt(fetchedStudentData.className, 10);
    const selL1 = document.getElementById('sub_l1');
    const selL2 = document.getElementById('sub_l2');
    const selE1 = document.getElementById('sub_e1');
    const selE2 = document.getElementById('sub_e2');
    const selE3 = document.getElementById('sub_e3');
    const selAdd = document.getElementById('sub_add');
    
    const valL1 = selL1 ? selL1.value : '';
    const valL2 = selL2 ? selL2.value : '';
    const valE1 = selE1 ? selE1.value : '';
    const valE2 = selE2 ? selE2.value : '';
    const valE3 = selE3 ? selE3.value : '';
    const valAdd = selAdd ? selAdd.value : '';

    const selects = document.querySelectorAll('.subject-select');
    
    selects.forEach(sel => {
        const currentVal = sel.value;
        const group = sel.getAttribute('data-group');
        const isOptional = sel.querySelector('option[value="NONE"]') !== null || sel.id === 'sub_add';
        
        let filteredOptions = currentSubjectsConfig.filter(s => s.group === group);

        if (sel.id === 'sub_l1') {
            // No filtering
        } else if (sel.id === 'sub_l2') {
            filteredOptions = filteredOptions.filter(opt => {
                if (!valL1 || valL1 === "NONE") return true;
                if (opt.name === valL1) return false;
                if (classNum === 9 || classNum === 10) {
                    if (valL1.toLowerCase().includes("hindi") && (opt.name.toLowerCase().includes("hindi") || opt.name.toLowerCase().includes("nlh"))) {
                        return false;
                    }
                }
                return true;
            });
        } else if (sel.id === 'sub_e1') {
            filteredOptions = filteredOptions.filter(opt => opt.name !== valE2 && opt.name !== valE3);
        } else if (sel.id === 'sub_e2') {
            filteredOptions = filteredOptions.filter(opt => opt.name !== valE1 && opt.name !== valE3);
        } else if (sel.id === 'sub_e3') {
            filteredOptions = filteredOptions.filter(opt => opt.name !== valE1 && opt.name !== valE2);
        } else if (sel.id === 'sub_add') {
            const chosen = [valL1, valL2, valE1, valE2, valE3].filter(v => v && v !== "NONE");
            filteredOptions = filteredOptions.filter(opt => !chosen.includes(opt.name));
        }

        let newHtml = `<option value="">-- चुनें (Select) --</option>`;
        if(isOptional) newHtml += `<option value="NONE">None</option>`;
        
        let foundCurrent = false;
        if (currentVal === "NONE") foundCurrent = true;

        filteredOptions.forEach(opt => {
            const isSelected = (currentVal === opt.name);
            if (isSelected) foundCurrent = true;
            newHtml += `<option value="${opt.name}" ${isSelected ? 'selected' : ''}>${opt.name}</option>`;
        });
        
        sel.innerHTML = newHtml;
        if (!foundCurrent && currentVal && currentVal !== "NONE") {
            sel.value = "";
        } else {
            sel.value = currentVal;
        }
    });
}

function getSelectedSubjects() {
    const selects = document.querySelectorAll('.subject-select');
    const subs = [];
    selects.forEach(sel => {
        if (sel.value && sel.value !== "NONE") {
            subs.push(sel.value);
        }
    });
    
    if(fetchedStudentData) {
        const classNum = parseInt(fetchedStudentData.className, 10);
        if (classNum === 9) {
            subs.push("Mathematics", "Science", "Social Science", "English");
        }
    }
    
    return subs;
}

// Form submit -> Show Preview Modal
document.getElementById('registrationForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!isRegistrationOpen) {
        const sessTxt = currentRegSessionLabel || document.getElementById('academicSession')?.textContent || '';
        alert(`सत्र ${sessTxt} के लिए नया ऑनलाइन पंजीयन वर्तमान में बंद कर दिया गया है। (New online registration is closed.)`);
        return;
    }
    if (!fetchedStudentData) return;

    const aadhaarEl = document.getElementById('aadhaar');
    const aadhaarVal = aadhaarEl?.value?.trim();
    if (!aadhaarVal || !Verhoeff.validate(aadhaarVal)) {
        notifyRegError(aadhaarEl, "कृपया 12 अंकों का वैध आधार नंबर दर्ज करें (Invalid Aadhaar - Checksum Failed)।");
        return;
    }

    const mobileEl = document.getElementById('mobile');
    if (!/^\d{10}$/.test(mobileEl?.value?.trim() || '')) {
        notifyRegError(mobileEl, "कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।");
        return;
    }

    const ifscEl = document.getElementById('bankIFSC');
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test((ifscEl?.value?.trim() || '').toUpperCase())) {
        notifyRegError(ifscEl, "कृपया सही 11 अंकों का IFSC कोड दर्ज करें (उदा. SBIN0001234)।");
        return;
    }

    const reqCount = document.querySelectorAll('.subject-select[required]').length;
    const actualSelected = document.querySelectorAll('.subject-select');
    const selectedCount = Array.from(actualSelected).filter(s => s.hasAttribute('required') && s.value && s.value !== "NONE").length;
    if (selectedCount < reqCount) {
        notifyRegError(document.getElementById('subjectGrid'), "कृपया सभी अनिवार्य विषय चुनें।");
        return;
    }

    const subs = getSelectedSubjects();
    const uniqueSubs = new Set(subs);
    if (uniqueSubs.size !== subs.length) {
        notifyRegError(document.getElementById('subjectGrid'), "विषय दोहराए नहीं जा सकते। कृपया अलग-अलग विषय चुनें।");
        return;
    }

    if (!photoBase64) {
        if (photoUploader) photoUploader.focusContainer();
        notifyRegError(null, "कृपया छात्र का पासपोर्ट फोटो अपलोड करें।");
        return;
    }
    if (!signatureBase64) {
        if (signUploader) signUploader.focusContainer();
        notifyRegError(null, "कृपया छात्र का हस्ताक्षर अपलोड करें।");
        return;
    }

    buildPreviewModal(subs);
});

function buildPreviewModal(subs) {
    updateProgressStep(3);
    const body = document.getElementById('previewModalBody');
    
    const fields = {
        'Student Name': document.getElementById('studentName').value,
        'Father Name': document.getElementById('fatherName').value,
        'Mother Name': document.getElementById('motherName').value,
        'DOB': document.getElementById('dob').value,
        'Gender': document.getElementById('gender')?.value || '-',
        'Mobile': document.getElementById('mobile').value,
        'Aadhaar': document.getElementById('aadhaar').value,
        'Email': document.getElementById('email').value,
        'APAAR ID': document.getElementById('apaarId').value,
        'Bank Name': document.getElementById('bankName').value,
        'Bank A/C': document.getElementById('bankAccount').value,
        'IFSC': document.getElementById('bankIFSC').value,
        'Caste': document.getElementById('caste').value,
        'Religion': document.getElementById('religion')?.value || '-',
        'Medium': document.getElementById('medium')?.value || 'Hindi',
        'Marital Status': document.getElementById('maritalStatus').value,
        'Differently Abled': document.getElementById('differentlyAbled').value,
        'Visually Impaired': document.getElementById('visuallyImpaired').value,
        'Mark 1': document.getElementById('mark1').value,
        'Mark 2': document.getElementById('mark2').value,
        'Address': `${document.getElementById('address').value}, ${document.getElementById('townCity').value}, ${document.getElementById('district').value} - ${document.getElementById('pinCode').value}`,
        'Class': fetchedStudentData.className,
        'Stream': fetchedStudentData.stream || 'N/A'
    };

    let html = `<div class="preview-grid">`;
    for(const [key, val] of Object.entries(fields)) {
        html += `<div class="preview-item">
            <div class="preview-label">${key}</div>
            <div class="preview-value">${val || '-'}</div>
        </div>`;
    }
    
    html += `<div class="preview-item" style="grid-column: 1 / -1;">
        <div class="preview-label">Subjects</div>
        <div class="preview-value" style="display: flex; gap: 8px; flex-wrap: wrap; margin-top:5px;">`;
    subs.forEach(s => {
        html += `<span style="background: #e0f2fe; color: #0284c7; padding: 4px 10px; border-radius: 4px; font-size: 0.9rem;">${s}</span>`;
    });
    html += `</div></div>`;

    html += `</div>`;
    
    html += `<div style="display:flex; gap: 20px; justify-content: center; margin-top: 20px;">
        <div style="text-align:center;">
            <div style="margin-bottom:5px; font-weight:600; color:#64748b;">Photo</div>
            <img src="data:image/jpeg;base64,${photoBase64}" style="max-height: 120px; border: 1px solid #cbd5e1; border-radius: 4px;">
        </div>
        <div style="text-align:center;">
            <div style="margin-bottom:5px; font-weight:600; color:#64748b;">Signature</div>
            <img src="data:image/jpeg;base64,${signatureBase64}" style="max-height: 60px; border: 1px solid #cbd5e1; border-radius: 4px;">
        </div>
    </div>`;

    body.innerHTML = html;
    document.getElementById('previewModal').style.display = 'block';
}

document.getElementById('editBtn').addEventListener('click', () => {
    document.getElementById('previewModal').style.display = 'none';
    updateProgressStep(2);
});

document.getElementById('confirmSubmitBtn').addEventListener('click', async () => {
    document.getElementById('previewModal').style.display = 'none';
    showLoader("पंजीयन सबमिट किया जा रहा है... (Submitting...)");

    const subs = getSelectedSubjects();

    let dobSubmitVal = document.getElementById('dob').value.trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dobSubmitVal)) {
        const parts = dobSubmitVal.split('/');
        dobSubmitVal = `${parts[2]}-${parts[1]}-${parts[0]}`;
    }

    const payload = {
        studentCode: fetchedStudentData.studentCode || "",
        rollNo: fetchedStudentData.rollNo || "",
        className: fetchedStudentData.className || "",
        academicSession: currentRegSessionLabel || '',
        stream: fetchedStudentData.stream || (document.getElementById('regStream') ? document.getElementById('regStream').value : ""),
        studentName: document.getElementById('studentName').value,
        fatherName: document.getElementById('fatherName').value,
        motherName: document.getElementById('motherName').value,
        dob: dobSubmitVal,
        gender: document.getElementById('gender') ? document.getElementById('gender').value : "",
        aadhaar: document.getElementById('aadhaar').value,
        mobile: document.getElementById('mobile').value,
        bankName: document.getElementById('bankName').value,
        bankAccount: document.getElementById('bankAccount').value,
        bankIFSC: document.getElementById('bankIFSC').value,
        apaarId: document.getElementById('apaarId').value,
        email: document.getElementById('email').value,
        caste: document.getElementById('caste').value,
        religion: document.getElementById('religion') ? document.getElementById('religion').value : "",
        medium: document.getElementById('medium') ? document.getElementById('medium').value : 'Hindi',
        maritalStatus: document.getElementById('maritalStatus').value,
        differentlyAbled: document.getElementById('differentlyAbled').value,
        visuallyImpaired: document.getElementById('visuallyImpaired').value,
        mark1: document.getElementById('mark1').value,
        mark2: document.getElementById('mark2').value,
        address: document.getElementById('address').value,
        townCity: document.getElementById('townCity').value,
        district: document.getElementById('district').value,
        pinCode: document.getElementById('pinCode').value,
        subjects: subs,
        photoUrl: photoBase64,
        signatureUrl: signatureBase64
    };

    if (!isRegistrationOpen) {
        const sessTxt = currentRegSessionLabel || document.getElementById('academicSession')?.textContent || '';
        alert(`सत्र ${sessTxt} के लिए नया ऑनलाइन पंजीयन वर्तमान में बंद कर दिया गया है। (New online registration is closed.)`);
        return;
    }

    try {
        const response = await fetch(`${ADMIN_API_URL}?action=public.registration.submit`, {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        
        if (data.success) {
            const regId = data.regId || (payload.studentName.replace(/[^A-Za-z]/g, '').substring(0, 4).toUpperCase() + payload.rollNo);
            lastReceiptToken = data.receiptToken || '';
            document.getElementById('successRegId').textContent = regId;
            if (window.UhsFormUX) {
                window.UhsFormUX.attachCopyIdButton(document.getElementById('regCopyIdWrap'), regId);
            }
            if (regDraftCtrl) regDraftCtrl.clearDraft();
            document.getElementById('successModal').style.display = 'block';
            updateProgressStep(3);

            // Cache data in sessionStorage for instant receipt rendering
            const receiptData = {
                ...payload,
                regId: regId,
                photoPreview: photoPreview.querySelector('img')?.src || '',
                signaturePreview: signPreview.querySelector('img')?.src || ''
            };
            sessionStorage.setItem('lastRegistrationData', JSON.stringify(receiptData));
        } else {
            alert("त्रुटि: " + (data.error || data.message || "Failed to submit."));
        }
    } catch(err) {
        alert("Server error. कृपया पुनः प्रयास करें।");
    } finally {
        hideLoader();
    }
});

function openRegistrationReceipt(regId = '', receiptToken = '') {
    let url = regId ? `registration-receipt.html?id=${encodeURIComponent(regId)}` : 'registration-receipt.html';
    if (regId && receiptToken) {
        url += `&rt=${encodeURIComponent(receiptToken)}`;
    }
    const win = window.open(url, '_blank');
    if (!win) alert('कृपया पॉप-अप की अनुमति दें ताकि पंजीयन रसीद खुल सके।');
    return win;
}

// Success Modal Buttons
const btnPrintApp = document.getElementById('btnPrintApplication');
if (btnPrintApp) {
    btnPrintApp.addEventListener('click', () => {
        const regId = document.getElementById('successRegId')?.textContent?.trim() || '';
        openRegistrationReceipt(regId, lastReceiptToken);
    });
}

const btnDoneReg = document.getElementById('btnDoneRegistration');
if (btnDoneReg) {
    btnDoneReg.addEventListener('click', () => {
        window.location.reload();
    });
}

// Toggle Existing Receipt Download Box
const btnToggleDownloadReceipt = document.getElementById('btnToggleDownloadReceipt');
const existingReceiptBox = document.getElementById('existingReceiptBox');
if (btnToggleDownloadReceipt && existingReceiptBox) {
    btnToggleDownloadReceipt.addEventListener('click', () => {
        const isHidden = existingReceiptBox.style.display === 'none' || !existingReceiptBox.style.display;
        existingReceiptBox.style.display = isHidden ? 'block' : 'none';
        btnToggleDownloadReceipt.textContent = isHidden ? '❌ रसीद खोज बंद करें' : '📄 पूर्व में भरा पंजीयन फॉर्म डाउनलोड करें';
    });
}

// Search & Download Existing Registration Receipt
const btnDownloadExistingReceipt = document.getElementById('btnDownloadExistingReceipt');
if (btnDownloadExistingReceipt) {
    btnDownloadExistingReceipt.addEventListener('click', async () => {
        const downloadRegId = document.getElementById('downloadRegId')?.value?.trim().toUpperCase();
        const downloadAadhaar = document.getElementById('downloadAadhaar')?.value?.trim();
        const downloadDob = document.getElementById('downloadDob')?.value?.trim();

        if (!downloadRegId && !downloadAadhaar) {
            alert('कृपया रजिस्ट्रेशन आईडी (जैसे RAJE54) या 12 अंकों का आधार नंबर दर्ज करें।');
            return;
        }
        if (!downloadDob) {
            alert('सुरक्षा सत्यापन के लिए कृपया जन्म तिथि (DD/MM/YYYY) दर्ज करें।');
            document.getElementById('downloadDob')?.focus();
            return;
        }

        if (downloadAadhaar && !Verhoeff.validate(downloadAadhaar)) {
            alert('कृपया 12 अंकों का वैध आधार नंबर दर्ज करें (Invalid Aadhaar - Checksum Failed)।');
            return;
        }

        showLoader("पंजीयन रसीद खोजी जा रही है...");

        try {
            let query = '';
            if (downloadRegId) query = `regId=${encodeURIComponent(downloadRegId)}`;
            else if (downloadAadhaar) query = `aadhaar=${encodeURIComponent(downloadAadhaar)}`;
            query += `&dob=${encodeURIComponent(downloadDob)}`;

            const response = await fetch(`${ADMIN_API_URL}?action=public.registration.get&${query}`);
            const data = await response.json();
            hideLoader();

            if (data.success && data.record) {
                sessionStorage.setItem('lastRegistrationData', JSON.stringify(data.record));
                openRegistrationReceipt(data.record.regId || downloadRegId, data.receiptToken || '');
            } else {
                alert(data.message || 'पंजीयन रिकॉर्ड नहीं मिला। कृपया रजिस्ट्रेशन आईडी, आधार एवं जन्म तिथि की जाँच करें।');
            }
        } catch(err) {
            hideLoader();
            console.error(err);
            alert('Server Error. कृपया पुनः प्रयास करें।');
        }
    });
}
