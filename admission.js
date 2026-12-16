// MAKE SURE THIS MATCHES YOUR LIVE DEPLOYMENT URL!
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwQtEdZ-Y-NIgFFoWCmqQap-hCdfHk6lTFjSqswH-bOS75MkPr4PFz31S-TuFea9KE/exec';
let photoBase64 = '';
let signatureBase64 = '';
let isAdmissionOpen = true;
window.isAdmissionOpen = true;

function escHtml(v) {
    return String(v === undefined || v === null ? '' : v)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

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

function showProgressModal(message = 'Processing Application...') {
    let modal = document.getElementById('progressModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'progressModal';
        modal.innerHTML = `
            <div style="position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:99999;">
                <div style="background:#fff;padding:24px;border-radius:12px;width:360px;max-width:90%;box-shadow:0 10px 30px rgba(0,0,0,.25);text-align:center;">
                    <h3 style="margin:0 0 12px;color:#1e3a8a;">Online Admission Portal</h3>
                    <div style="height:10px;background:#e5e7eb;border-radius:10px;overflow:hidden;">
                        <div id="progressBarInner" style="height:100%;width:15%;background:#2563eb;transition:width .4s ease;"></div>
                    </div>
                    <p id="progressText" style="margin-top:14px;font-size:14px;">${message}</p>
                </div>
            </div>`;
        document.body.appendChild(modal);
    }
}

function updateProgress(percent, message) {
    const bar = document.getElementById('progressBarInner');
    const text = document.getElementById('progressText');
    if (bar) bar.style.width = percent + '%';
    if (text) text.textContent = message;
}

function hideProgressModal() {
    const modal = document.getElementById('progressModal');
    if (modal) modal.remove();
}

function showSuccessModal(applicationId, studentName = '', admissionClass = '', receiptToken = '') {
    let modal = document.getElementById('successModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'successModal';
    const safeAppId = escHtml(applicationId);
    const safeName = escHtml(studentName);
    const safeClass = escHtml(admissionClass);
    modal.innerHTML = `
        <div style="position:fixed;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;z-index:100000;padding:15px;backdrop-filter:blur(4px);">
            <div style="background:#fff;padding:32px 25px;border-radius:18px;width:480px;max-width:95%;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,.3);border-top:5px solid #10b981;">
                <div style="font-size:52px;line-height:1;margin-bottom:10px;">🎉</div>
                <h2 style="margin:0 0 6px 0;color:#059669;font-size:1.5rem;">ऑनलाइन नामांकन फॉर्म जमा हुआ!</h2>
                <p style="color:#64748b;font-size:0.9rem;margin:0 0 20px 0;">Application Submitted Successfully</p>

                <div style="background:#f0fdf4;border:2px dashed #34d399;border-radius:12px;padding:16px;margin-bottom:20px;">
                    <div style="font-size:0.8rem;color:#047857;font-weight:700;text-transform:uppercase;letter-spacing:1px;">Application ID</div>
                    <div style="font-size:1.8rem;font-weight:800;color:#065f46;margin-top:4px;letter-spacing:1px;">${safeAppId}</div>
                    <div id="admCopyIdWrap"></div>
                    <div style="font-size:0.95rem;color:#1e293b;font-weight:600;margin-top:8px;">${safeName} (Class ${safeClass})</div>
                </div>

                <div style="padding:14px;background:#fef3c7;border:1px solid #fde047;border-radius:10px;font-size:0.9rem;line-height:1.6;color:#92400e;text-align:left;margin-bottom:22px;">
                    <strong>📢 महत्वपूर्ण निर्देश:</strong><br>
                    1. कृपया अपनी <strong>Application ID (${safeAppId})</strong> नोट करके रखें।<br>
                    2. नीचे दिए गए बटन पर क्लिक करके अपना <strong>नामांकन रसीद (PDF)</strong> डाउनलोड / प्रिंट करें।<br>
                    3. प्रिंट की गई रसीद पर हस्ताक्षर करके अपने विद्यालय में <strong>नामांकन प्रभारी (शिक्षक)</strong> को जमा करें।
                </div>

                <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
                    <button id="printReceiptBtn" style="background:#059669;color:#fff;border:none;padding:12px 22px;border-radius:8px;cursor:pointer;font-weight:700;font-size:0.95rem;box-shadow:0 4px 12px rgba(5,150,105,0.3);">
                        🖨️ नामांकन रसीद डाउनलोड / प्रिंट करें
                    </button>
                    <button id="closeSuccessModalBtn" style="background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;padding:12px 20px;border-radius:8px;cursor:pointer;font-weight:600;font-size:0.9rem;">
                        समाप्त करें (Done)
                    </button>
                </div>
            </div>
        </div>`;
    document.body.appendChild(modal);

    const copyWrap = document.getElementById('admCopyIdWrap');
    if (copyWrap && window.UhsFormUX) {
        window.UhsFormUX.attachCopyIdButton(copyWrap, applicationId);
    }

    const printBtn = document.getElementById('printReceiptBtn');
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            openAdmissionReceipt(applicationId, receiptToken);
        });
    }

    const closeBtn = document.getElementById('closeSuccessModalBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => { modal.remove(); });
    }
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
    onReady: (b64) => {
        photoBase64 = b64;
        updateAdmissionProgress();
    },
    onClear: () => {
        photoBase64 = '';
        updateAdmissionProgress();
    }
}) : null;

const signUploader = window.UhsFormUX ? window.UhsFormUX.setupSmartImageUpload({
    type: 'signature',
    fileInputId: 'studentSignature',
    previewElId: 'signaturePreview',
    onReady: (b64) => {
        signatureBase64 = b64;
        updateAdmissionProgress();
    },
    onClear: () => {
        signatureBase64 = '';
        updateAdmissionProgress();
    }
}) : null;

const UX_NOTIFY = (el, msg) => {
    if (window.UhsFormUX) {
        if (el) window.UhsFormUX.scrollToInvalidField(el, msg);
        else window.UhsFormUX.showToast(msg, 'error');
    } else {
        alert(msg);
        if (el && el.focus) el.focus();
    }
};

let pendingAdmissionPayload = null;

function validateAndBuildAdmissionPayload() {
    if (!isAdmissionOpen) {
        UX_NOTIFY(null, 'ऑनलाइन नामांकन वर्तमान में बंद है (Online Admission is currently closed)।');
        return null;
    }

    const clsEl = document.getElementById('admissionClass');
    const clsSelected = parseInt(clsEl?.value || '0', 10);
    if (!clsSelected) {
        UX_NOTIFY(clsEl, 'कृपया नामांकन के लिए कक्षा चुनें।');
        return null;
    }

    const streamEl = document.getElementById('stream');
    const stream = streamEl?.value || '';
    if ((clsSelected === 11 || clsSelected === 12) && !stream) {
        UX_NOTIFY(streamEl, 'कृपया कक्षा XI/XII के लिए संकाय (Arts/Science) चुनें।');
        return null;
    }

    const aadhaarEl = document.getElementById('studentAadhaar');
    const aadhaar = aadhaarEl?.value.trim() || '';
    if (clsSelected !== 1) {
        if (!aadhaar) {
            UX_NOTIFY(aadhaarEl, 'कृपया विद्यार्थी का 12 अंकों का आधार नंबर दर्ज करें।');
            return null;
        }
        if (!Verhoeff.validate(aadhaar)) {
            UX_NOTIFY(aadhaarEl, 'कृपया विद्यार्थी का 12 अंकों का वैध आधार नंबर दर्ज करें (Invalid Aadhaar - Checksum Failed)।');
            return null;
        }
    } else if (aadhaar && !Verhoeff.validate(aadhaar)) {
        UX_NOTIFY(aadhaarEl, 'यदि आधार संख्या दर्ज की गई है तो वह वैध 12 अंकों की होनी चाहिए (Invalid Aadhaar)।');
        return null;
    }

    const penEl = document.getElementById('penNumber');
    const pen = penEl?.value.trim() || '';
    if (pen && !/^\d{11}$/.test(pen)) {
        UX_NOTIFY(penEl, 'यदि PEN संख्या दर्ज की गई है तो वह 11 अंकों की होनी चाहिए।');
        return null;
    }

    const apaarEl = document.getElementById('apaarId');
    const apaarId = apaarEl?.value.trim() || '';
    if (apaarId && !/^\d{12}$/.test(apaarId)) {
        UX_NOTIFY(apaarEl, 'यदि APAAR ID दर्ज की गई है तो वह 12 अंकों की होनी चाहिए।');
        return null;
    }

    const eshikEl = document.getElementById('eshikshakoshId');
    const eshikshakoshId = eshikEl?.value.trim() || '';
    if (eshikshakoshId && !/^\d{15}$/.test(eshikshakoshId)) {
        UX_NOTIFY(eshikEl, 'यदि ई-शिक्षाकोष ID दर्ज की गई है तो वह 15 अंकों की होनी चाहिए।');
        return null;
    }

    const studentNameEl = document.getElementById('studentNameEnglish');
    const dobEl = document.getElementById('dob');
    const genderEl = document.getElementById('gender');
    const categoryEl = document.getElementById('category');
    const religionEl = document.getElementById('religion');

    if (!studentNameEl?.value.trim()) { UX_NOTIFY(studentNameEl, 'कृपया विद्यार्थी का नाम दर्ज करें।'); return null; }
    if (!dobEl?.value) { UX_NOTIFY(dobEl, 'कृपया जन्म तिथि चुनें।'); return null; }
    if (!genderEl?.value) { UX_NOTIFY(genderEl, 'कृपया लिंग चुनें।'); return null; }
    if (!categoryEl?.value) { UX_NOTIFY(categoryEl, 'कृपया सामाजिक श्रेणी चुनें।'); return null; }
    if (!religionEl?.value) { UX_NOTIFY(religionEl, 'कृपया धर्म चुनें।'); return null; }

    const motherEl = document.getElementById('motherName');
    const fatherEl = document.getElementById('fatherName');
    const parentAadhaarTypeEl = document.getElementById('parentAadhaarType');
    const parentAadhaarEl = document.getElementById('parentAadhaar');
    const mobileEl = document.getElementById('mobile');

    if (!motherEl?.value.trim()) { UX_NOTIFY(motherEl, 'कृपया माता का नाम दर्ज करें।'); return null; }
    if (!fatherEl?.value.trim()) { UX_NOTIFY(fatherEl, 'कृपया पिता का नाम दर्ज करें।'); return null; }

    const parentAadhaarType = parentAadhaarTypeEl?.value || '';
    if (!parentAadhaarType) { UX_NOTIFY(parentAadhaarTypeEl, 'कृपया चुनें कि आधार संख्या पिता या माता में से किसकी है।'); return null; }

    const parentAadhaar = parentAadhaarEl?.value.trim() || '';
    if (!parentAadhaar || !Verhoeff.validate(parentAadhaar)) {
        UX_NOTIFY(parentAadhaarEl, 'कृपया अभिभावक (माता/पिता) का 12 अंकों का वैध आधार नंबर दर्ज करें (Invalid Parent Aadhaar)।');
        return null;
    }

    const mobile = mobileEl?.value.trim() || '';
    if (!/^\d{10}$/.test(mobile)) {
        UX_NOTIFY(mobileEl, 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।');
        return null;
    }

    const addressEl = document.getElementById('address');
    const pinEl = document.getElementById('pinCode');
    const address = addressEl?.value.trim() || '';
    const pinCode = pinEl?.value.trim() || '';
    if (!address) { UX_NOTIFY(addressEl, 'स्थायी पता भरना अनिवार्य है।'); return null; }
    if (!/^\d{6}$/.test(pinCode)) { UX_NOTIFY(pinEl, 'कृपया 6 अंकों का सही PIN Code दर्ज करें।'); return null; }

    const distanceEl = document.getElementById('distance');
    const cwsnEl = document.getElementById('cwsn');
    const incomeEl = document.getElementById('income');
    const bloodEl = document.getElementById('bloodGroup');
    const heightEl = document.getElementById('height');
    const weightEl = document.getElementById('weight');

    const distance = distanceEl?.value;
    const cwsn = cwsnEl?.value;
    const income = incomeEl?.value;
    const bloodGroup = bloodEl?.value;
    const heightVal = heightEl?.value;
    const weightVal = weightEl?.value;

    if (!distance) { UX_NOTIFY(distanceEl, 'कृपया विद्यालय से दूरी चुनें।'); return null; }
    if (!cwsn) { UX_NOTIFY(cwsnEl, 'कृपया CWSN विकल्प चुनें।'); return null; }
    if (!income) { UX_NOTIFY(incomeEl, 'कृपया वार्षिक आय विकल्प चुनें।'); return null; }
    if (!bloodGroup) { UX_NOTIFY(bloodEl, 'कृपया रक्त समूह चुनें।'); return null; }

    const height = parseInt(heightVal, 10);
    const weight = parseInt(weightVal, 10);
    if (isNaN(height) || height < 50 || height > 220) { UX_NOTIFY(heightEl, 'लंबाई 50 से 220 CM के बीच होनी चाहिए।'); return null; }
    if (isNaN(weight) || weight < 5 || weight > 150) { UX_NOTIFY(weightEl, 'वजन 5 से 150 KG के बीच होना चाहिए।'); return null; }

    const udiseEl = document.getElementById('previousUdise');
    const previousUdise = udiseEl?.value.trim() || '';
    if (clsSelected !== 1 && !/^\d{11}$/.test(previousUdise)) {
        UX_NOTIFY(udiseEl, 'पूर्व विद्यालय का UDISE कोड 11 अंकों का होना अनिवार्य है।');
        return null;
    }
    if (clsSelected === 1 && previousUdise && !/^\d{11}$/.test(previousUdise)) {
        UX_NOTIFY(udiseEl, 'यदि UDISE कोड दर्ज किया गया है तो वह 11 अंकों का होना चाहिए।');
        return null;
    }

    const accEl = document.getElementById('accountNumber');
    const ifscEl = document.getElementById('ifsc');
    const bankEl = document.getElementById('bankName');
    const holderEl = document.getElementById('accountHolder');
    const relEl = document.getElementById('accountHolderRelation');

    const accountNumber = accEl?.value.trim() || '';
    const ifsc = ifscEl?.value.trim() || '';
    const bankName = bankEl?.value.trim() || '';
    const accountHolder = holderEl?.value.trim() || '';
    const relation = relEl?.value || '';

    if (!/^\d{9,18}$/.test(accountNumber)) {
        UX_NOTIFY(accEl, 'कृपया 9 से 18 अंकों का सही बैंक खाता संख्या दर्ज करें।');
        return null;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc.toUpperCase())) {
        UX_NOTIFY(ifscEl, 'कृपया सही IFSC कोड दर्ज करें। (उदाहरण: SBIN0001234)');
        return null;
    }
    if (!bankName) { UX_NOTIFY(bankEl, 'कृपया बैंक का नाम दर्ज करें।'); return null; }
    if (!accountHolder) { UX_NOTIFY(holderEl, 'कृपया खाताधारक का नाम दर्ज करें।'); return null; }
    if (clsSelected < 9 && !relation) {
        UX_NOTIFY(relEl, 'खाताधारक का विद्यार्थी से संबंध चुनना अनिवार्य है।');
        return null;
    }

    const declEl = document.getElementById('declaration');
    if (!declEl?.checked) {
        UX_NOTIFY(declEl, 'कृपया घोषणा पत्र स्वीकार करें।');
        return null;
    }

    if (clsSelected >= 9) {
        if (!photoBase64) {
            if (photoUploader) photoUploader.focusContainer();
            UX_NOTIFY(null, 'कृपया छात्र का पासपोर्ट फोटो अपलोड करें।');
            return null;
        }
        if (!signatureBase64) {
            if (signUploader) signUploader.focusContainer();
            UX_NOTIFY(null, 'कृपया छात्र का हस्ताक्षर अपलोड करें।');
            return null;
        }
    }

    return {
        status: "Pending",
        academicSession: (window.currentActiveAdmissionSession || '').trim(),
        admissionClass: clsSelected,
        stream: stream,
        penNumber: pen,
        apaarId: apaarId,
        studentAadhaar: aadhaar,
        eshikshakoshId: eshikshakoshId,
        studentNameEnglish: studentNameEl.value.trim(),
        dob: dobEl.value,
        gender: genderEl.value,
        fatherName: fatherEl.value.trim(),
        motherName: motherEl.value.trim(),
        parentAadhaarType: parentAadhaarType,
        parentAadhaar: parentAadhaar,
        mobile: mobile,
        category: categoryEl.value,
        religion: religionEl.value,
        address: address,
        pinCode: pinCode,
        distance: distance,
        cwsn: cwsn,
        income: income,
        bloodGroup: bloodGroup,
        height: height,
        weight: weight,
        previousUdise: previousUdise || (clsSelected === 1 ? 'Not Applicable' : ''),
        accountNumber: accountNumber,
        ifsc: ifsc.toUpperCase(),
        bankName: bankName,
        accountHolder: accountHolder,
        accountHolderRelation: relation,
        photo: clsSelected >= 9 ? photoBase64 : '',
        signature: clsSelected >= 9 ? signatureBase64 : ''
    };
}

function openInlineAdmissionPreview(payload) {
    const modal = document.getElementById('admissionPreviewModal');
    const body = document.getElementById('admissionPreviewBody');
    if (!modal || !body) return false;

    const previewFields = {
        'कक्षा (Class)': `Class ${payload.admissionClass}${payload.stream ? ' (' + payload.stream + ')' : ''}`,
        'विद्यार्थी का नाम': payload.studentNameEnglish,
        'जन्म तिथि (DOB)': payload.dob,
        'लिंग / श्रेणी / धर्म': `${payload.gender} / ${payload.category} / ${payload.religion}`,
        'माता का नाम': payload.motherName,
        'पिता का नाम': payload.fatherName,
        'विद्यार्थी आधार': payload.studentAadhaar || 'N/A',
        'अभिभावक आधार': `${payload.parentAadhaar} (${payload.parentAadhaarType})`,
        'मोबाइल संख्या': payload.mobile,
        'पता एवं पिन कोड': `${payload.address}, PIN: ${payload.pinCode}`,
        'बैंक खाता संख्या': payload.accountNumber,
        'IFSC / बैंक': `${payload.ifsc} • ${payload.bankName}`,
        'खाताधारक': payload.accountHolder,
        'पूर्व विद्यालय UDISE': payload.previousUdise
    };

    let html = `<div class="ux-preview-grid">`;
    for (const [label, val] of Object.entries(previewFields)) {
        html += `<div class="ux-preview-item"><div class="ux-preview-label">${escHtml(label)}</div><div class="ux-preview-value">${escHtml(val || '-')}</div></div>`;
    }
    html += `</div>`;

    if (payload.admissionClass >= 9) {
        const photoSrc = photoPreview?.querySelector('img')?.src || `data:image/jpeg;base64,${photoBase64}`;
        const signSrc = signPreview?.querySelector('img')?.src || `data:image/jpeg;base64,${signatureBase64}`;
        html += `
            <div style="display:flex;gap:24px;justify-content:center;align-items:flex-end;flex-wrap:wrap;margin-top:18px;">
                <div style="text-align:center;">
                    <div style="font-size:0.8rem;font-weight:700;color:#64748b;margin-bottom:6px;">फोटो (Photo)</div>
                    <img src="${photoSrc}" style="height:115px;border:1px solid #cbd5e1;border-radius:6px;">
                </div>
                <div style="text-align:center;">
                    <div style="font-size:0.8rem;font-weight:700;color:#64748b;margin-bottom:6px;">हस्ताक्षर (Signature)</div>
                    <img src="${signSrc}" style="height:52px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:4px;">
                </div>
            </div>`;
    }

    body.innerHTML = html;
    modal.style.display = 'block';
    return true;
}

function submitAdmissionFinal(payload) {
    const submitBtn = document.getElementById('submitBtn');
    const confirmBtn = document.getElementById('admConfirmSubmitBtn');
    if (submitBtn) submitBtn.disabled = true;
    if (confirmBtn) confirmBtn.disabled = true;

    showProgressModal('Validating form...');
    updateProgress(20, 'Validating form...');
    updateProgress(payload.admissionClass >= 9 ? 60 : 40, payload.admissionClass >= 9 ? 'Uploading photo, signature and saving application...' : 'Saving application...');

    fetch(WEB_APP_URL + '?action=public.admission.submit', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            updateProgress(100, 'Application submitted successfully. Preparing admission receipt...');
            hideProgressModal();
            if (admissionDraftCtrl) admissionDraftCtrl.clearDraft();
            try {
                sessionStorage.setItem('lastAdmissionData', JSON.stringify({
                    ...payload,
                    applicationId: data.applicationId,
                    photoPreview: payload.admissionClass >= 9 ? (photoPreview?.querySelector('img')?.src || '') : '',
                    signaturePreview: payload.admissionClass >= 9 ? (signPreview?.querySelector('img')?.src || '') : ''
                }));
            } catch (_) {}
            showSuccessModal(data.applicationId, payload.studentNameEnglish, payload.admissionClass, data.receiptToken || '');

            if (form) form.reset();
            if (photoUploader) photoUploader.reset();
            if (signUploader) signUploader.reset();
            photoBase64 = ''; signatureBase64 = '';
            pendingAdmissionPayload = null;
            updateAccountHolderRules();
            updateAdmissionProgress();
        } else {
            hideProgressModal();
            if (data.duplicate) {
                let msg = data.message || 'Admission already exists.';
                if (data.applicationId) msg += `\n\nExisting Application ID: ${data.applicationId}`;
                msg += '\n\nPlease use Download Existing Application.';
                alert(msg);
            } else {
                UX_NOTIFY(null, data.message || 'डेटा जमा नहीं हुआ।');
            }
        }
    })
    .catch(err => {
        console.error(err);
        hideProgressModal();
        UX_NOTIFY(null, 'Server Error. कृपया पुनः प्रयास करें।');
    })
    .finally(() => {
        if (submitBtn) submitBtn.disabled = false;
        if (confirmBtn) confirmBtn.disabled = false;
    });
}

// Form Submit -> Open Inline Preview & Confirm Modal
const form = document.getElementById('admissionForm');
if (form) {
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        const payload = validateAndBuildAdmissionPayload();
        if (!payload) return;
        pendingAdmissionPayload = payload;
        if (!openInlineAdmissionPreview(payload)) {
            submitAdmissionFinal(payload);
        }
    });
}

const admEditBtn = document.getElementById('admEditBtn');
if (admEditBtn) {
    admEditBtn.addEventListener('click', () => {
        const m = document.getElementById('admissionPreviewModal');
        if (m) m.style.display = 'none';
    });
}

const admConfirmSubmitBtn = document.getElementById('admConfirmSubmitBtn');
if (admConfirmSubmitBtn) {
    admConfirmSubmitBtn.addEventListener('click', () => {
        const m = document.getElementById('admissionPreviewModal');
        if (m) m.style.display = 'none';
        if (pendingAdmissionPayload) {
            submitAdmissionFinal(pendingAdmissionPayload);
        }
    });
}

const resetFormBtn = document.getElementById('resetFormBtn');
if (resetFormBtn && form) {
    resetFormBtn.addEventListener('click', () => {
        if (!confirm('क्या आप वाकई फॉर्म की सभी भरी हुई जानकारी हटाना चाहते हैं? (Are you sure you want to clear all entered data?)')) {
            return;
        }
        form.reset();
        if (photoUploader) photoUploader.reset();
        if (signUploader) signUploader.reset();
        if (admissionDraftCtrl) admissionDraftCtrl.clearDraft();
        photoBase64 = ''; signatureBase64 = '';
        pendingAdmissionPayload = null;
        document.querySelectorAll('.ux-input-valid, .ux-input-invalid').forEach(el => el.classList.remove('ux-input-valid', 'ux-input-invalid'));
        document.querySelectorAll('.ux-field-hint, .ux-ifsc-badge').forEach(el => { el.textContent = ''; });
        updateAccountHolderRules();
        updateAdmissionProgress();
    });
}

function openAdmissionReceipt(applicationId = '', receiptToken = '') {
    let url = applicationId ? `admission-receipt.html?id=${encodeURIComponent(applicationId)}` : 'admission-receipt.html';
    if (applicationId && receiptToken) {
        url += `&rt=${encodeURIComponent(receiptToken)}`;
    }
    const win = window.open(url, '_blank');
    if (!win) alert('Please allow pop-ups to open the admission receipt.');
    return win;
}

const previewBtn = document.getElementById('previewBtn');
if (previewBtn) {
    previewBtn.addEventListener('click', function () {
        const aadhaar = document.getElementById('studentAadhaar')?.value?.trim() || '';
        const pen = document.getElementById('penNumber')?.value?.trim() || '';
        const clsSelected = parseInt(document.getElementById('admissionClass')?.value || '0', 10);

        if (clsSelected !== 1) {
            if (!aadhaar) {
                alert('कृपया विद्यार्थी का 12 अंकों का आधार नंबर दर्ज करें।'); return;
            }
            if (!Verhoeff.validate(aadhaar)) {
                alert('कृपया विद्यार्थी का वैध आधार नंबर दर्ज करें (Invalid Aadhaar - Checksum Failed)।'); return;
            }
        }

        const previewData = {
            admissionClass: document.getElementById('admissionClass')?.value || '',
            stream: document.getElementById('stream')?.value || '',
            penNumber: pen || 'Yet to be Generated',
            apaarId: document.getElementById('apaarId')?.value || '',
            studentAadhaar: aadhaar || (clsSelected === 1 ? 'Not Available' : ''),
            studentNameEnglish: document.getElementById('studentNameEnglish')?.value || '',
            dob: document.getElementById('dob')?.value || '',
            gender: document.getElementById('gender')?.value || '',
            fatherName: document.getElementById('fatherName')?.value || '',
            motherName: document.getElementById('motherName')?.value || '',
            parentAadhaarType: document.getElementById('parentAadhaarType')?.value || '',
            parentAadhaar: document.getElementById('parentAadhaar')?.value || '',
            mobile: document.getElementById('mobile')?.value || '',
            category: document.getElementById('category')?.value || '',
            religion: document.getElementById('religion')?.value || '',
            address: document.getElementById('address')?.value || '',
            pinCode: document.getElementById('pinCode')?.value || '',
            distance: document.getElementById('distance')?.value || '',
            cwsn: document.getElementById('cwsn')?.value || '',
            income: document.getElementById('income')?.value || '',
            bloodGroup: document.getElementById('bloodGroup')?.value || '',
            height: document.getElementById('height')?.value || '',
            weight: document.getElementById('weight')?.value || '',
            previousUdise: document.getElementById('previousUdise')?.value || (clsSelected === 1 ? 'Not Applicable' : ''),
            accountNumber: document.getElementById('accountNumber')?.value || '',
            ifsc: document.getElementById('ifsc')?.value || '',
            bankName: document.getElementById('bankName')?.value || '',
            accountHolder: document.getElementById('accountHolder')?.value || '',
            accountHolderRelation: document.getElementById('accountHolderRelation')?.value || '',
            photoPreview: clsSelected >= 9 ? (photoPreview.querySelector('img')?.src || '') : '',
            signaturePreview: clsSelected >= 9 ? (signPreview.querySelector('img')?.src || '') : '',
            applicationId: 'PREVIEW'
        };

        sessionStorage.setItem('previewAdmissionData', JSON.stringify(previewData));
        openAdmissionReceipt('PREVIEW');
    });
}

const admissionClassField = document.getElementById('admissionClass');
const accountHolderField = document.getElementById('accountHolder');
const relationFieldBlock = document.getElementById('relationBlock');
const studentNameField = document.getElementById('studentNameEnglish');
const streamBlock = document.getElementById('streamBlock');
const streamField = document.getElementById('stream');
const uploadSection = document.getElementById('uploadSection');
const photoField = document.getElementById('studentPhoto');
const signatureField = document.getElementById('studentSignature');

function updateAccountHolderRules() {
    const cls = parseInt(admissionClassField?.value || '0', 10);
    if (cls >= 9) {
        if (uploadSection) uploadSection.style.display = 'block';
    } else {
        if (uploadSection) uploadSection.style.display = 'none';
    }
    if (cls === 11 || cls === 12) {
        if (streamBlock) streamBlock.style.display = 'block';
        if (streamField) streamField.required = true;
    } else {
        if (streamBlock) streamBlock.style.display = 'none';
        if (streamField) { streamField.required = false; streamField.value = ''; }
    }
    if (cls >= 9) {
        if (studentNameField && accountHolderField) accountHolderField.value = studentNameField.value || '';
        if (accountHolderField) accountHolderField.readOnly = true;
        if (relationFieldBlock) relationFieldBlock.style.display = 'none';
    } else if (cls >= 1) {
        if (accountHolderField) accountHolderField.readOnly = false;
        if (relationFieldBlock) relationFieldBlock.style.display = 'block';
    }
}

if (admissionClassField) admissionClassField.addEventListener('change', updateAccountHolderRules);
if (studentNameField) {
    studentNameField.addEventListener('input', () => {
        const cls = parseInt(admissionClassField?.value || '0', 10);
        if (cls >= 9 && accountHolderField) accountHolderField.value = studentNameField.value || '';
    });
}
updateAccountHolderRules();

// Forces inputs to be NUMBERS only
['searchAadhaar', 'searchPen', 'penNumber', 'studentAadhaar', 'parentAadhaar', 'mobile', 'pinCode', 'apaarId', 'eshikshakoshId', 'previousUdise', 'accountNumber'].forEach(id => {
    const field = document.getElementById(id);
    if (field) {
        field.addEventListener('input', function () {
            this.value = this.value.replace(/\D/g, '');
        });
    }
});

// Sticky Progress Bar, Live Inline Validations, IFSC Auto-Fill, & Auto-Save Draft
function updateAdmissionProgress() {
    const bar = document.getElementById('admissionProgressBar');
    const pctEl = document.getElementById('admissionProgressPct');
    const fillEl = document.getElementById('admissionProgressFill');
    if (!bar || !pctEl || !fillEl) return;

    const cls = parseInt(admissionClassField?.value || '0', 10);
    if (!cls || window.isAdmissionOpen === false) {
        bar.style.display = 'none';
        return;
    }
    bar.style.display = 'block';

    const checkIds = [
        'studentNameEnglish', 'dob', 'gender', 'category', 'religion',
        'motherName', 'fatherName', 'parentAadhaarType', 'parentAadhaar', 'mobile',
        'address', 'pinCode', 'distance', 'cwsn', 'income', 'bloodGroup', 'height', 'weight',
        'accountNumber', 'ifsc', 'bankName', 'accountHolder'
    ];
    if (cls !== 1) checkIds.push('studentAadhaar', 'previousUdise');
    if (cls === 11 || cls === 12) checkIds.push('stream');
    if (cls < 9) checkIds.push('accountHolderRelation');

    let total = checkIds.length + 1 + (cls >= 9 ? 2 : 0); // +declaration + (photo,sign if >=9)
    let done = 0;
    checkIds.forEach(id => {
        const el = document.getElementById(id);
        if (el && String(el.value || '').trim() !== '') done++;
    });
    if (document.getElementById('declaration')?.checked) done++;
    if (cls >= 9) {
        if (photoBase64) done++;
        if (signatureBase64) done++;
    }
    const pct = Math.min(100, Math.round((done / total) * 100));
    pctEl.textContent = `${pct}% (${done}/${total})`;
    fillEl.style.width = `${pct}%`;
}

if (form) {
    form.addEventListener('input', updateAdmissionProgress);
    form.addEventListener('change', updateAdmissionProgress);
}

let admissionDraftCtrl = null;
if (window.UhsFormUX) {
    window.UhsFormUX.setupIfscLookup({
        ifscInputId: 'ifsc',
        bankNameInputId: 'bankName',
        uppercaseBankName: true
    });

    const aadhaarValidator = (val, isBlur) => {
        if (val.length < 12) return isBlur ? { state: 'invalid', text: '❌ आधार 12 अंकों का होना चाहिए' } : { state: 'neutral', text: `${val.length}/12 अंक` };
        return Verhoeff.validate(val)
            ? { state: 'valid', text: '✅ वैध आधार संख्या' }
            : { state: 'invalid', text: '❌ अमान्य आधार संख्या (Checksum Failed)' };
    };
    window.UhsFormUX.attachInlineValidation('studentAadhaar', aadhaarValidator);
    window.UhsFormUX.attachInlineValidation('parentAadhaar', aadhaarValidator);
    window.UhsFormUX.attachInlineValidation('searchAadhaar', aadhaarValidator);
    window.UhsFormUX.attachInlineValidation('mobile', (v, b) => v.length < 10 ? (b ? { state: 'invalid', text: '❌ मोबाइल नंबर 10 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/10 अंक` }) : { state: 'valid', text: '✅ सही मोबाइल नंबर' });
    window.UhsFormUX.attachInlineValidation('pinCode', (v, b) => v.length < 6 ? (b ? { state: 'invalid', text: '❌ पिन कोड 6 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/6 अंक` }) : { state: 'valid', text: '✅ सही पिन कोड' });
    window.UhsFormUX.attachInlineValidation('accountNumber', (v, b) => v.length < 9 ? (b ? { state: 'invalid', text: '❌ खाता संख्या 9 से 18 अंकों की होनी चाहिए' } : { state: 'neutral', text: `${v.length} अंक` }) : { state: 'valid', text: '✅ मान्य खाता संख्या' });
    window.UhsFormUX.attachInlineValidation('previousUdise', (v, b) => v.length < 11 ? (b ? { state: 'invalid', text: '❌ UDISE कोड 11 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/11 अंक` }) : { state: 'valid', text: '✅ सही UDISE कोड' });
    window.UhsFormUX.attachInlineValidation('penNumber', (v, b) => v.length < 11 ? (b ? { state: 'invalid', text: '❌ PEN 11 अंकों का होना चाहिए' } : { state: 'neutral', text: `${v.length}/11 अंक` }) : { state: 'valid', text: '✅ सही PEN' });
    window.UhsFormUX.attachInlineValidation('apaarId', (v, b) => v.length < 12 ? (b ? { state: 'invalid', text: '❌ APAAR ID 12 अंकों की होनी चाहिए' } : { state: 'neutral', text: `${v.length}/12 अंक` }) : { state: 'valid', text: '✅ सही APAAR ID' });
    window.UhsFormUX.attachInlineValidation('eshikshakoshId', (v, b) => v.length < 15 ? (b ? { state: 'invalid', text: '❌ E-Shikshakosh ID 15 अंकों की होनी चाहिए' } : { state: 'neutral', text: `${v.length}/15 अंक` }) : { state: 'valid', text: '✅ सही E-Shikshakosh ID' });

    admissionDraftCtrl = window.UhsFormUX.setupAutoDraft({
        storageKey: 'uhs_admission_draft_v1',
        formSelector: '#admissionForm',
        mountBeforeSelector: '#admissionForm',
        fieldIds: [
            'admissionClass', 'stream', 'studentAadhaar', 'penNumber', 'apaarId', 'eshikshakoshId',
            'studentNameEnglish', 'dob', 'gender', 'category', 'religion',
            'motherName', 'fatherName', 'parentAadhaarType', 'parentAadhaar', 'mobile',
            'address', 'pinCode', 'distance', 'cwsn', 'income', 'bloodGroup', 'height', 'weight',
            'previousUdise', 'accountNumber', 'ifsc', 'bankName', 'accountHolder', 'accountHolderRelation'
        ],
        onRestore: () => {
            if (admissionClassField) admissionClassField.dispatchEvent(new Event('change'));
            updateAccountHolderRules();
            updateAdmissionProgress();
            const ifscEl = document.getElementById('ifsc');
            if (ifscEl && ifscEl.value.trim().length === 11) {
                ifscEl.dispatchEvent(new Event('blur'));
            }
        }
    });
    if (admissionDraftCtrl) admissionDraftCtrl.restore();
}

updateAdmissionProgress();

// Forces Height and Weight to be NUMBERS only and restricts to maximum 3 digits
['height', 'weight'].forEach(id => {
    const field = document.getElementById(id);
    if (field) {
        field.addEventListener('input', function () {
            let val = this.value.replace(/\D/g, '');
            if (val.length > 3) {
                val = val.substring(0, 3);
            }
            this.value = val;
        });
    }
});

// Forces inputs to be ALPHABET ONLY and UPPERCASE (Fixed to include Bank Name and Account Holder)
['studentNameEnglish', 'fatherName', 'motherName', 'bankName', 'accountHolder'].forEach(id => {
    const field = document.getElementById(id);
    if (field) {
        field.addEventListener('input', function () {
            this.value = this.value.replace(/[^A-Za-z\s]/g, '').toUpperCase();
        });
    }
});

// IFSC Code: uppercase alphanumeric only, max 11 chars
const ifscField = document.getElementById('ifsc');
if (ifscField) {
    ifscField.addEventListener('input', function () {
        this.value = this.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .substring(0, 11);
    });
}

const downloadExistingBtn = document.getElementById('downloadExistingBtn');
if (downloadExistingBtn) {
    downloadExistingBtn.addEventListener('click', async () => {
        const searchClass = parseInt(document.getElementById('searchClass')?.value || '0', 10);
        const searchType = document.getElementById('searchType')?.value || (searchClass === 1 ? 'appId' : 'aadhaar');
        const enteredAadhaar = document.getElementById('searchAadhaar')?.value?.trim() || '';
        const enteredPen = document.getElementById('searchPen')?.value?.trim() || '';
        const applicationId = document.getElementById('searchApplicationId')?.value?.trim() || '';
        const searchDob = document.getElementById('searchDob')?.value?.trim() || '';

        if (!searchClass) {
            alert('कृपया कक्षा चुनें।'); return;
        }
        if (!searchDob) {
            alert('सुरक्षा सत्यापन के लिए कृपया विद्यार्थी की जन्म तिथि (DOB) दर्ज करें।');
            document.getElementById('searchDob')?.focus();
            return;
        }

        let requestUrl = '';
        if (searchType === 'appId') {
            if (!applicationId) { alert('कृपया Application ID दर्ज करें।'); return; }
            requestUrl = `${WEB_APP_URL}?action=public.admission.get&applicationId=${encodeURIComponent(applicationId)}&dob=${encodeURIComponent(searchDob)}`;
        } else if (searchType === 'pen') {
            if (!enteredPen) { alert('कृपया PEN Number दर्ज करें।'); return; }
            requestUrl = `${WEB_APP_URL}?action=public.admission.get&pen=${encodeURIComponent(enteredPen)}&dob=${encodeURIComponent(searchDob)}`;
        } else {
            // Default: Aadhaar Search (Primary Key)
            if (!enteredAadhaar) { alert('कृपया विद्यार्थी का 12 अंकों का आधार नंबर दर्ज करें।'); return; }
            if (!Verhoeff.validate(enteredAadhaar)) {
                alert('कृपया विद्यार्थी का 12 अंकों का वैध आधार नंबर दर्ज करें (Invalid Aadhaar - Checksum Failed)।');
                document.getElementById('searchAadhaar')?.focus();
                return;
            }
            requestUrl = `${WEB_APP_URL}?action=public.admission.get&aadhaar=${encodeURIComponent(enteredAadhaar)}&dob=${encodeURIComponent(searchDob)}`;
        }

        showProgressModal('Searching for application record...');

        try {
            const response = await fetch(requestUrl);
            const data = await response.json();
            hideProgressModal();

            if (!data.success) {
                alert(data.message || 'रिकॉर्ड नहीं मिला। कृपया आधार नंबर / Application ID एवं जन्म तिथि की जाँच करें।'); return;
            }

            try {
                if (data.record) sessionStorage.setItem('lastAdmissionData', JSON.stringify(data.record));
            } catch (_) {}
            openAdmissionReceipt(data.record.applicationId || '', data.receiptToken || '');

        } catch (error) {
            console.error(error);
            hideProgressModal();
            alert('Server Error. कृपया पुनः प्रयास करें।');
        }
    });
}

const applyPublicAdmSettings = (settings) => {
    if (!settings) return;
    if (settings.active_session) {
        window.currentActiveAdmissionSession = settings.active_session;
        const sessionEl = document.getElementById('academicSession');
        if (sessionEl) sessionEl.textContent = settings.active_session;
    }
    const isOpen = settings.admission_open === true || settings.admission_open === "ON" || settings.admission_open === "true";
    isAdmissionOpen = isOpen;
    window.isAdmissionOpen = isOpen;

    const newAdmissionContainer = document.getElementById('newAdmissionContainer');
    const closedNotice = document.getElementById('portalClosedNotice');

    if (!isOpen) {
        if (newAdmissionContainer) newAdmissionContainer.style.display = 'none';
        if (closedNotice) closedNotice.style.display = 'block';

        const btnScroll = document.getElementById('btnScrollToReceipt');
        if (btnScroll) {
            btnScroll.onclick = () => {
                const receiptSec = document.getElementById('searchReceiptSection');
                if (receiptSec) receiptSec.scrollIntoView({ behavior: 'smooth' });
            };
        }
    } else {
        if (newAdmissionContainer) newAdmissionContainer.style.display = 'block';
        if (closedNotice) closedNotice.style.display = 'none';
    }
};

// Check portal admission settings on load (instant sessionStorage paint + background revalidate)
async function checkAdmissionSettings() {
    try {
        const cachedRaw = sessionStorage.getItem('uhs_public_settings_v1');
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && cached.expiry && Date.now() < cached.expiry && cached.settings) {
                applyPublicAdmSettings(cached.settings);
            }
        }
    } catch (_) {}

    try {
        const res = await fetch(`${WEB_APP_URL}?action=public.settings.get`);
        const data = await res.json();
        if (data && data.success && data.settings) {
            try {
                sessionStorage.setItem('uhs_public_settings_v1', JSON.stringify({
                    expiry: Date.now() + 90 * 1000,
                    settings: data.settings
                }));
            } catch (_) {}
            applyPublicAdmSettings(data.settings);
        }
    } catch (e) {
        console.warn("Admission settings check failed:", e);
    }
}
void checkAdmissionSettings();