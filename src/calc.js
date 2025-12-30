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

    let playerIdx = 0;
    let currentBagFill = 0.0; // 0 to 100

    // Iterate through our sorted optimization pile
    for (let item of lootOptions) {
        if (playerIdx >= playerCount) break;

        let availableCount = item.count;

        while (availableCount > 0.001 && playerIdx < playerCount) {
            let spaceLeft = 100.0 - currentBagFill;

            // Check if bag full (bounds check)
            if (spaceLeft <= 0.001) {
                log.push(`--- ${playerNames[playerIdx].toUpperCase()} FILLED THEIR BAG ---`);
                playerIdx++;
                currentBagFill = 0.0;
                spaceLeft = 100.0;
                if (playerIdx >= playerCount) break;
            }

            let amountTaken = 0.0;

            if (item.dividable) {
                let maxFitting = spaceLeft / item.weight;
                amountTaken = Math.min(availableCount, maxFitting);
            } else {
                // Discrete (Painting)
                if (spaceLeft >= (item.weight - 0.01)) {
                    amountTaken = 1.0;
                } else {
                    // Won't fit. Close bag early.
                    log.push(`--- ${playerNames[playerIdx].toUpperCase()} FILLED THEIR BAG ---`);
                    playerIdx++;
                    currentBagFill = 0.0;
                    spaceLeft = 100.0;
                    if (playerIdx >= playerCount) break;

                    // Try again in new bag
                    if (spaceLeft >= (item.weight - 0.01)) {
                        amountTaken = 1.0;
                    } else {
                        amountTaken = 0.0;
                    }
                }
            }

            if (amountTaken > 0) {
                secondaryMin += amountTaken * item.min_val;
                secondaryMax += amountTaken * item.max_val;

                availableCount -= amountTaken;
                currentBagFill += (amountTaken * item.weight);

                // Log entry
                if (item.dividable) {
                    log.push(`${item.name}: ${amountTaken.toFixed(2)} batches`);
                } else {
                    log.push(`${item.name}: ${Math.round(amountTaken)} painting`);
                }
            } else {
                // Cannot fit discrete item, end of this item pile for this strategy
                break;
            }
        }
    }

    // Log final filled message if applicable
    if (currentBagFill >= 99.9 && playerIdx < playerCount) {
        log.push(`--- ${playerNames[playerIdx].toUpperCase()} FILLED THEIR BAG ---`);
    }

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
