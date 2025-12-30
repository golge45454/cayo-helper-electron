// Core math logic ported from Python (FULL PARITY)

const LOOT_DATA = {
    "Gold": { "min": 328333, "max": 333333, "weight": 66.6666, "dividable": true },
    "Cocaine": { "min": 198000, "max": 202500, "weight": 50.0, "dividable": true },
    "Weed": { "min": 130500, "max": 135000, "weight": 37.5, "dividable": true },
    "Painting": { "min": 157500, "max": 180000, "weight": 50.0, "dividable": false },
    "Cash": { "min": 78750, "max": 83250, "weight": 25.0, "dividable": true }
};

const MAIN_TARGETS = {
    "Sinsimito Tequila": { "normal": 630000, "hard": 693000 },
    "Ruby Necklace": { "normal": 700000, "hard": 770000 },
    "Bearer Bonds": { "normal": 770000, "hard": 847000 },
    "Pink Diamond": { "normal": 1300000, "hard": 1430000 },
    "Madrazo Files": { "normal": 1100000, "hard": 1100000 },
    "Panther Statue": { "normal": 1900000, "hard": 2090000 }
};

function calculateLoot(inputs) {
    const {
        playerCount,
        mainTarget,
        mode,
        elite,
        officeSafe, // NEW: Office Safe toggle
        lootCounts,
        usePercent,
        highPrecision,
        cuts // Array of percentages [Host, P1, P2, P3]
    } = inputs;

    // 1. Calculate Main Target
    const isHard = mode === 'Hard';
    let mainVal = 0;
    if (MAIN_TARGETS[mainTarget]) {
        mainVal = isHard ? MAIN_TARGETS[mainTarget].hard : MAIN_TARGETS[mainTarget].normal;
    }

    // 2. Prepare Loot Options (Density Sort)
    let lootOptions = [];
    for (let [name, data] of Object.entries(LOOT_DATA)) {
        let count = lootCounts[name] || 0;
        if (count > 0) {
            let density = data.max / data.weight;
            lootOptions.push({
                name,
                density, // Optimize for MAX potential
                weight: data.weight,
                min_val: data.min,
                max_val: data.max,
                dividable: data.dividable,
                count: count
            });
        }
    }

    // Sort Descending by Density
    lootOptions.sort((a, b) => b.density - a.density);

    // 3. Sequential Bag Filling Simulation
    const playerNames = ["Host", "Player 1", "Player 2", "Player 3"];
    let secondaryMin = 0;
    let secondaryMax = 0;
    let log = [];

    // Separate and Sort
    let discreteOptions = [];
    let dividableOptions = [];
    for (let [name, data] of Object.entries(LOOT_DATA)) {
        let count = lootCounts[name] || 0;
        if (count > 0) {
            let density = data.max / data.weight;
            let item = {
                name,
                density,
                weight: data.weight,
                min_val: data.min,
                max_val: data.max,
                dividable: data.dividable,
                count: count
            };
            if (data.dividable) dividableOptions.push(item);
            else discreteOptions.push(item);
        }
    }
    dividableOptions.sort((a, b) => b.density - a.density);
    discreteOptions.sort((a, b) => b.density - a.density);

    let playerBags = Array(playerCount).fill(0).map(() => ({ fill: 0, log: [] }));

    // A. Priority: Discrete Items (Paintings)
    for (let item of discreteOptions) {
        let available = item.count;
        for (let pIdx = 0; pIdx < playerCount && available > 0; pIdx++) {
            let bag = playerBags[pIdx];
            while (available > 0 && bag.fill + item.weight <= 100.1) {
                secondaryMin += item.min_val;
                secondaryMax += item.max_val;
                bag.fill += item.weight;
                available--;
                bag.log.push(`${playerNames[pIdx]} collects 1 painting`);
                if (bag.fill >= 99.9) bag.log.push(`${playerNames[pIdx]} filled their bag`);
            }
        }
    }

    // B. Dividable Items (Gold, Cocaine, etc.)
    for (let item of dividableOptions) {
        let available = item.count;
        for (let pIdx = 0; pIdx < playerCount && available > 0.001; pIdx++) {
            let bag = playerBags[pIdx];
            let spaceLeft = 100.0 - bag.fill;
            if (spaceLeft <= 0.001) continue;

            let maxFitting = spaceLeft / item.weight;
            let amountTaken = Math.min(available, maxFitting);

            if (amountTaken > 0.001) {
                secondaryMin += amountTaken * item.min_val;
                secondaryMax += amountTaken * item.max_val;
                bag.fill += (amountTaken * item.weight);
                available -= amountTaken;

                if (amountTaken >= 0.999 && amountTaken <= 1.001) {
                    bag.log.push(`${playerNames[pIdx]} collects 1 batch of ${item.name}`);
                } else {
                    const precision = highPrecision ? 2 : 1;
                    const displayAmt = Math.round(amountTaken * Math.pow(10, precision)) / Math.pow(10, precision);
                    if (usePercent) {
                        bag.log.push(`${playerNames[pIdx]} collects ${(displayAmt * 100).toFixed(0)}% of 1 batch of ${item.name}`);
                    } else {
                        bag.log.push(`${playerNames[pIdx]} collects ${displayAmt.toFixed(precision)} batches of ${item.name}`);
                    }
                }

                if (bag.fill >= 99.9) bag.log.push(`${playerNames[pIdx]} filled their bag`);
            }
        }
    }

    // Combine player logs into final log
    playerBags.forEach(bag => log.push(...bag.log));

    // 4. Office Safe (adds fixed 100K to max only)
    let officeSafeAmount = officeSafe ? 100000 : 0;

    // 5. Totals (Office Safe only affects max)
    let grossMin = mainVal + secondaryMin;
    let grossMax = mainVal + secondaryMax + officeSafeAmount;

    // Fees (10% Fencing, 2% Pavel = 12%)
    let feesMin = grossMin * 0.12;
    let feesMax = grossMax * 0.12;

    let netMin = grossMin - feesMin;
    let netMax = grossMax - feesMax;

    // Elite Bonus
    let eliteBonus = 0;
    if (elite) {
        eliteBonus = isHard ? 100000 : 50000;
        netMin += eliteBonus;
        netMax += eliteBonus;
    }

    // Calculate Cuts
    let cutsBreakdown = [];
    if (cuts && cuts.length === 4) {
        for (let i = 0; i < playerCount; i++) {
            let pct = cuts[i] / 100.0;
            let shareMin = Math.floor(netMin * pct);
            let shareMax = Math.floor(netMax * pct);
            cutsBreakdown.push({
                name: playerNames[i],
                percent: cuts[i],
                min: shareMin,
                max: shareMax
            });
        }
    }

    return {
        mainVal,
        secondaryMin,
        secondaryMax,
        officeSafeAmount, // NEW
        grossMin,
        grossMax,
        feesMin,
        feesMax,
        netMin: Math.floor(netMin),
        netMax: Math.floor(netMax),
        eliteBonus,
        log,
        cutsBreakdown
    };
}

module.exports = { calculateLoot };
