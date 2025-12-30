const { calculateLoot } = require('./calc');

// --- Elements ---
const playerSlider = document.getElementById('playerSlider');
const playerValue = document.getElementById('playerValue');
const modeCheck = document.getElementById('modeCheck');
const eliteCheck = document.getElementById('eliteCheck');
const safeCheck = document.getElementById('safeCheck'); // NEW
const notationToggle = document.getElementById('notationToggle');
const precisionToggle = document.getElementById('precisionToggle');
const totalTake = document.getElementById('totalTake');
const breakdown = document.getElementById('breakdown');
const cutsContainer = document.getElementById('cuts-container');
const cutsDisplay = document.getElementById('cuts-display');
const guideList = document.getElementById('guide-list');
const goldCard = document.getElementById('card-Gold');
const totalCutLabel = document.getElementById('total-cut-label');

// --- State ---
let state = {
    playerCount: 1,
    mainTarget: "Sinsimito Tequila",
    mode: "Normal",
    elite: false,
    officeSafe: false, // NEW
    lootCounts: {
        "Gold": 0,
        "Painting": 0,
        "Cocaine": 0,
        "Weed": 0,
        "Cash": 0
    },
    cuts: [100, 0, 0, 0], // Host, P1, P2, P3
    usePercent: false,
    highPrecision: false
};

const PLAYER_NAMES = ["Host", "Player 1", "Player 2", "Player 3"];

// --- Init ---
function init() {
    loadState();
    // Listeners
    playerSlider.addEventListener('input', (e) => {
        state.playerCount = parseInt(e.target.value);
        playerValue.innerText = state.playerCount + (state.playerCount > 1 ? " Players" : " Player");

        // Reset Cuts on player change to defaults
        resetCuts();
        renderCutsSliders();

        saveState();
        updateUI();
    });

    // Custom Dropdown Logic
    const dropdownTrigger = document.getElementById('mainTargetTrigger');
    const dropdownOptions = document.getElementById('mainTargetOptions');
    const selectedText = document.getElementById('selectedMainTarget');

    dropdownTrigger.addEventListener('click', () => {
        dropdownOptions.classList.toggle('show');
    });

    document.querySelectorAll('.select-option').forEach(option => {
        option.addEventListener('click', () => {
            const val = option.dataset.value;
            state.mainTarget = val;
            selectedText.innerText = val;
            dropdownOptions.classList.remove('show');

            // Update selection styling
            document.querySelectorAll('.select-option').forEach(opt => opt.classList.remove('selected'));
            option.classList.add('selected');

            saveState();
            updateUI();
        });
    });

    // Close dropdown when clicking outside
    window.addEventListener('click', (e) => {
        if (!dropdownTrigger.contains(e.target)) {
            dropdownOptions.classList.remove('show');
        }
    });

    modeCheck.addEventListener('change', (e) => {
        state.mode = e.target.checked ? "Hard" : "Normal";
        saveState();
        updateUI();
    });

    eliteCheck.addEventListener('change', (e) => {
        state.elite = e.target.checked;
        saveState();
        updateUI();
    });

    safeCheck.addEventListener('change', (e) => {
        state.officeSafe = e.target.checked;
        saveState();
        updateUI();
    });

    notationToggle.addEventListener('change', (e) => {
        state.usePercent = e.target.checked;
        saveState();
        updateUI();
    });

    precisionToggle.addEventListener('change', (e) => {
        state.highPrecision = e.target.checked;
        saveState();
        updateUI();
    });

    // Tab Logic
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

            btn.classList.add('active');
            document.getElementById(btn.dataset.tab).classList.add('active');
        });
    });

    resetCuts();
    renderCutsSliders();
    updateUI();
}

function resetCuts() {
    // Defaults logic from Python
    const defaults = {
        1: [100, 0, 0, 0],
        2: [85, 15, 0, 0],
        3: [70, 15, 15, 0],
        4: [55, 15, 15, 15]
    };
    state.cuts = [...defaults[state.playerCount]];
}

function renderCutsSliders() {
    cutsContainer.innerHTML = '';

    if (state.playerCount === 1) {
        document.getElementById('cuts-section').style.display = 'none';
        return;
    }
    document.getElementById('cuts-section').style.display = 'block';

    for (let i = 0; i < state.playerCount; i++) {
        let div = document.createElement('div');
        div.className = 'cut-control';
        div.innerHTML = `
            <label>${PLAYER_NAMES[i]}</label>
            <input type="range" class="cut-slider" min="15" max="100" step="5" value="${state.cuts[i]}" data-idx="${i}">
            <span class="cut-val">${state.cuts[i]}%</span>
        `;
        cutsContainer.appendChild(div);

        // Listener
        const slider = div.querySelector('input');
        slider.addEventListener('input', (e) => handleCutChange(i, parseInt(e.target.value)));
    }
    updateTotalCutLabel();
}

function handleCutChange(idx, newVal) {
    // Constraint Logic
    let currentTotal = 0;
    state.cuts.forEach((val, i) => {
        if (i !== idx) currentTotal += val;
    });

    let maxAllowed = 100 - currentTotal;

    if (newVal > maxAllowed) {
        newVal = maxAllowed;
        // Snap UI back
        const inputs = document.querySelectorAll('.cut-slider');
        inputs[idx].value = newVal;
    }

    state.cuts[idx] = newVal;

    // Update label
    const spans = document.querySelectorAll('.cut-val');
    spans[idx].innerText = newVal + "%";

    updateTotalCutLabel();
    updateUI();
}

function updateTotalCutLabel() {
    let total = state.cuts.slice(0, state.playerCount).reduce((a, b) => a + b, 0);
    totalCutLabel.innerText = `Total: ${total}%`;
    totalCutLabel.style.color = total === 100 ? 'var(--primary)' : 'var(--danger)';
}

// --- Helpers ---
window.adjust = function (lootType, delta) {
    const input = document.getElementById(`inp-${lootType}`);
    let val = parseInt(input.value) || 0;

    // Prevent negative
    val = Math.max(0, val + delta);
    val = Math.min(10, val);

    state.lootCounts[lootType] = val;
    input.value = val;
    updateUI();
};

function formatRange(min, max) {
    if (min === max) return "$" + min.toLocaleString();
    return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
}

function updateUI() {
    // 1. Gold Logic
    if (state.playerCount === 1) {
        state.lootCounts["Gold"] = 0;
        document.getElementById('inp-Gold').value = 0;
        goldCard.classList.add('disabled');
    } else {
        goldCard.classList.remove('disabled');
    }

    // 2. Calc
    const results = calculateLoot(state);

    // 3. Render Totals
    totalTake.innerText = formatRange(results.netMin, results.netMax);

    breakdown.innerHTML = `
        Main Target: $${results.mainVal.toLocaleString()}<br>
        Secondary Loot: ${formatRange(results.secondaryMin, results.secondaryMax)}<br>
        ${results.officeSafeAmount ? `<span style="color:#fff">Office Safe: +$${results.officeSafeAmount.toLocaleString()}</span><br>` : ''}
        Fees: -${formatRange(Math.floor(results.feesMin), Math.floor(results.feesMax))} <br>
        ${results.eliteBonus ? `<span style="color:#fff">Elite Bonus: +$${results.eliteBonus.toLocaleString()}</span>` : ''}
    `;

    // 4. Render Cut Payouts
    if (state.playerCount > 1) {
        let html = '<div style="margin-top:15px; border-top:1px solid rgba(255,255,255,0.2); padding-top:10px">';
        results.cutsBreakdown.forEach(p => {
            html += `<div style="display:flex; justify-content:space-between; font-size:14px; margin-bottom:5px;">
                <span>${p.name} (${p.percent}%)</span>
                <span>${formatRange(p.min, p.max)}</span>
            </div>`;
        });
        html += '</div>';
        cutsDisplay.innerHTML = html;
        cutsDisplay.style.display = 'block';
    } else {
        cutsDisplay.style.display = 'none';
        cutsDisplay.innerHTML = '';
    }

    // 5. Update Guide
    guideList.innerHTML = '';
    if (results.log && results.log.length > 0) {
        results.log.forEach(msg => {
            const div = document.createElement('div');
            div.className = 'guide-step';
            if (msg.includes('filled their bag')) {
                div.classList.add('filled');
            }
            div.innerText = msg;
            guideList.appendChild(div);
        });
    } else {
        guideList.innerHTML = '<p style="opacity: 0.5; padding: 10px;">No loot collected. Add items to see the guide!</p>';
    }
}

function saveState() {
    localStorage.setItem('cayo-state', JSON.stringify(state));
}

function loadState() {
    const saved = localStorage.getItem('cayo-state');
    if (saved) {
        const parsed = JSON.parse(saved);
        state = { ...state, ...parsed };

        // Apply to UI
        playerSlider.value = state.playerCount;
        playerValue.innerText = state.playerCount + (state.playerCount > 1 ? " Players" : " Player");
        modeCheck.checked = state.mode === "Hard";
        eliteCheck.checked = state.elite;
        safeCheck.checked = state.officeSafe;
        notationToggle.checked = state.usePercent;
        precisionToggle.checked = state.highPrecision;

        // Custom Dropdown UI Update
        const selectedText = document.getElementById('selectedMainTarget');
        if (selectedText) selectedText.innerText = state.mainTarget;
        document.querySelectorAll('.select-option').forEach(option => {
            if (option.dataset.value === state.mainTarget) {
                option.classList.add('selected');
            } else {
                option.classList.remove('selected');
            }
        });

        renderCutsSliders();
    }
}

// Start
init();
