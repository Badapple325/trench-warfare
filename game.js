// --- Utility Functions ---
// --- Utility Functions ---
function isInTrench(troop) {
    for (const t of window.constructedTrenches) {
        if (pointLineDist(troop.x, troop.y, t.x1, t.y1, t.x2, t.y2) < 18) return true;
    }
    return false;
}
function isInCrater(troop) {
    for (const c of window.craters) {
        if (Phaser.Math.Distance.Between(troop.x, troop.y, c.x, c.y) < c.r) return true;
    }
    return false;
}
function isInBarbedWire(troop) {
    for (const w of window.barbedWire) {
        if (pointLineDist(troop.x, troop.y, w.x1, w.y1, w.x2, w.y2) < 12) return true;
    }
    return false;
}
function pointLineDist(px, py, x1, y1, x2, y2) {
    const A = px - x1;
    const B = py - y1;
    const C = x2 - x1;
    const D = y2 - y1;
    const dot = A * C + B * D;
    const len_sq = C * C + D * D;
    let param = -1;
    if (len_sq !== 0) param = dot / len_sq;
    let xx, yy;
    if (param < 0) { xx = x1; yy = y1; }
    else if (param > 1) { xx = x2; yy = y2; }
    else { xx = x1 + param * C; yy = y1 + param * D; }
    return Phaser.Math.Distance.Between(px, py, xx, yy);
}
function getHitChance(order, side = 'player', troop = null) {
    let base = 0;
    if (order === 'skirmish') base = 0.05;
    if (order === 'attack') base = 0.45;
    base += 0.05 * upgrades[side].guns;
    if (troop && isInBarbedWire(troop)) base -= 0.1;
    if (side === 'player' && playerSupply < 20) base -= 0.1;
    return base;
}
function getMeleeHitChance(side = 'player') {
    return 0.4 + 0.05 * upgrades[side].melee;
}
function getLivingEnemyTroops() {
    return enemyUnits.filter(u => u.active);
}
function getLivingPlayerTroops() {
    return playerUnits.filter(u => u.active);
}

// --- Game State ---
let playerBattalions = [];
let enemyCompanies = [];
let enemyBattalions = [];
let playerCompanyOrders = Array(10).fill('defend');
let playerBattalionOrders = Array(1).fill('defend');
let upgrades = { player: { guns: 0, melee: 0 }, enemy: { guns: 0, melee: 0 } };
let playerSupply = 100;
let enemySupply = 100;
let artilleryStance = 'harass';
let constructionMode = null;
let constructionStart = null;
let constructionGraphics = null;
let lastFireTime = Date.now();
let FIRE_INTERVAL = 1500;
let artilleryTimers = [Date.now(), Date.now()];
let ARTILLERY_INTERVALS = { harass: 5000, bombard: 7000, 'anti-supply': 9000, 'counter-battery': 12000, 'hold fire': 999999 };
let enemyArtilleryEffectiveness = 1;
let playerUnits = [];
let enemyUnits = [];
let playerCompanies = [];
let BATTLEFIELD_WIDTH = 5000;
let BATTLEFIELD_HEIGHT = 10000;
window.trench1Points = [
    {x: 400, y: 300}, {x: 1200, y: 350}, {x: 2000, y: 320}, {x: 2800, y: 340}, {x: 3600, y: 310}, {x: 4400, y: 330}
];
window.trench2Points = [
    {x: 400, y: 700}, {x: 1200, y: 750}, {x: 2000, y: 720}, {x: 2800, y: 740}, {x: 3600, y: 710}, {x: 4400, y: 730}
];
window.constructedTrenches = [];
window.constructedRoads = [];
window.barbedWire = [];
window.craters = [];
window.playerResources = { ammo: 100, food: 100, medical: 50 };
window.enemyAIState = { lastAttackTime: Date.now(), attackInterval: 5000, activeAttacks: [] };
window.phaserSceneRef = null;

// --- Core Functions ---
function issueOrder(type, idx, order) {
    if (type === 'company') {
        playerCompanyOrders[idx] = order;
    } else if (type === 'battalion') {
        playerBattalionOrders[idx] = order;
        playerBattalions[idx].companies.forEach(c => playerCompanyOrders[c.id] = order);
    }
}
function spawnReinforcementCompany(x, y) {
    let companyIdx = playerCompanies.length;
    let battalionIdx = Math.floor(companyIdx / 10);
    let company = { troops: [], id: companyIdx, battalion: battalionIdx };
    playerCompanies.push(company);
    if (!playerBattalions[battalionIdx]) {
        playerBattalions[battalionIdx] = { companies: [], id: battalionIdx };
    }
    playerBattalions[battalionIdx].companies.push(company);
    for (let i = 0; i < 30; i++) {
        let tx = x + (Math.random() - 0.5) * 40;
        let ty = y + (Math.random() - 0.5) * 40;
        let unit = window.phaserSceneRef.add.rectangle(tx, ty, 5, 5, 0x00ff00);
        unit.setData('type', 'player');
        unit.setData('company', companyIdx);
        unit.setData('battalion', battalionIdx);
        unit.setInteractive();
        playerUnits.push(unit);
        company.troops.push(unit);
    }
}
function spawnInitialUnits(scene) {
    for (let b = 0; b < 3; b++) {
        let companyList = [];
        for (let c = 0; c < 3; c++) {
            let company = { troops: [], id: b*3+c, battalion: b };
            for (let i = 0; i < 10; i++) {
                let p = window.trench1Points[Math.floor(Math.random() * window.trench1Points.length)];
                let tx = p.x + (Math.random() - 0.5) * 40;
                let ty = p.y + (Math.random() - 0.5) * 20;
                let unit = scene.add.rectangle(tx, ty, 8, 8, 0x00ff00);
                unit.setData('type', 'player');
                unit.setData('company', company.id);
                unit.setData('battalion', b);
                unit.setInteractive();
                playerUnits.push(unit);
                company.troops.push(unit);
            }
            companyList.push(company);
        }
        playerCompanies.push(...companyList);
        playerBattalions.push({ companies: companyList, id: b });
    }
    for (let b = 0; b < 3; b++) {
        let companyList = [];
        for (let c = 0; c < 3; c++) {
            let company = { troops: [], id: b*3+c, battalion: b };
            for (let i = 0; i < 10; i++) {
                let p = window.trench2Points[Math.floor(Math.random() * window.trench2Points.length)];
                let tx = p.x + (Math.random() - 0.5) * 40;
                let ty = p.y + (Math.random() - 0.5) * 20;
                let unit = scene.add.rectangle(tx, ty, 8, 8, 0xffa500);
                unit.setData('type', 'enemy');
                unit.setData('company', company.id);
                unit.setData('battalion', b);
                unit.setInteractive();
                enemyUnits.push(unit);
                company.troops.push(unit);
            }
            companyList.push(company);
        }
        enemyCompanies.push(...companyList);
        enemyBattalions.push({ companies: companyList, id: b });
    }
}

// --- Phaser Scene Functions ---
function preload() {
    this.load.audio('gunfire', 'audio/gunfire.mp3');
    this.load.audio('explosion', 'audio/explosion.mp3');
    this.load.audio('ambient', 'audio/ambient.mp3');
    this.load.image('farmhouse', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Farmhouse_icon.png/64px-Farmhouse_icon.png');
}
function create() {
    let trenchGraphics = this.add.graphics();
    trenchGraphics.lineStyle(8, 0x4444aa, 0.7);
    for (let i = 0; i < trench1Points.length - 1; i++) {
        trenchGraphics.strokeLineShape(new Phaser.Geom.Line(trench1Points[i].x, trench1Points[i].y, trench1Points[i+1].x, trench1Points[i+1].y));
    }
    trenchGraphics.lineStyle(8, 0xaa4444, 0.7);
    for (let i = 0; i < trench2Points.length - 1; i++) {
        trenchGraphics.strokeLineShape(new Phaser.Geom.Line(trench2Points[i].x, trench2Points[i].y, trench2Points[i+1].x, trench2Points[i+1].y));
    }
    spawnInitialUnits(this);
    setSidebarEventListeners();
    this.ambientSound = this.sound.add('ambient', { loop: true, volume: 0.2 });
    const startButton = document.createElement('button');
    startButton.textContent = 'Start Game';
    startButton.style.position = 'absolute';
    startButton.style.left = '50%';
    startButton.style.top = '50%';
    startButton.style.transform = 'translate(-50%, -50%)';
    startButton.style.fontSize = '2em';
    startButton.style.padding = '1em 2em';
    startButton.style.zIndex = 1000;
    document.body.appendChild(startButton);

    // --- Phaser Camera Drag and Zoom ---
    const cam = this.cameras.main;
    let drag = false;
    let dragX = 0, dragY = 0;
    this.input.on('pointerdown', function (pointer) {
        if (pointer.button === 0 && pointer.y > 0) {
            drag = true;
            dragX = pointer.x;
            dragY = pointer.y;
        }
    });
    this.input.on('pointerup', function () {
        drag = false;
    });
    this.input.on('pointermove', function (pointer) {
        if (drag) {
            cam.scrollX -= (pointer.x - dragX) / cam.zoom;
            cam.scrollY -= (pointer.y - dragY) / cam.zoom;
            dragX = pointer.x;
            dragY = pointer.y;
        }
    });
    this.input.manager.canvas.addEventListener('wheel', function (event) {
        event.preventDefault();
        let newZoom = cam.zoom;
        if (event.deltaY < 0) {
            newZoom = Math.min(cam.zoom + 0.1, 2.5);
        } else {
            newZoom = Math.max(cam.zoom - 0.1, 0.5);
        }
        cam.setZoom(newZoom);
    }, { passive: false });
    enableUnitSelectionAndPan(this);
    enableConstruction(this);
    enableArtillery(this);
}
function update() {
    const now = Date.now();
    for (const unit of playerUnits.concat(enemyUnits)) {
        let suppression = unit.getData('suppression') || 0;
        suppression = Math.max(0, suppression - 0.002);
        unit.setData('suppression', suppression);
        let morale = unit.getData('morale') || 1.0;
        if (suppression > 0.5) morale -= 0.002;
        if (unit.getData('type') === 'player' && playerSupply < 20) morale -= 0.001;
        if (unit.getData('type') === 'enemy' && enemySupply < 20) morale -= 0.001;
        morale = Math.max(0, Math.min(1, morale));
        unit.setData('morale', morale);
        if (morale < 0.25 && !unit.getData('panicked')) {
            unit.setData('panicked', true);
            unit.setFillStyle(0x888888);
        }
        if (morale > 0.35 && unit.getData('panicked')) {
            unit.setData('panicked', false);
            if (unit.getData('type') === 'player') unit.setFillStyle(0x00ff00);
            else unit.setFillStyle(0xffa500);
        }
        if (unit.getData('panicked')) {
            if (unit.getData('type') === 'player') unit.y += 0.7;
            else unit.y -= 0.7;
        }
    }
    // Enemy AI logic
    if (now - window.enemyAIState.lastAttackTime > window.enemyAIState.attackInterval) {
        window.enemyAIState.lastAttackTime = now;
        let idleCompanies = enemyCompanies.filter((c, idx) => !window.enemyAIState.activeAttacks.some(a => a.companyIdx === idx));
        if (idleCompanies.length > 0) {
            let cIdx = enemyCompanies.indexOf(idleCompanies[Math.floor(Math.random() * idleCompanies.length)]);
            let t = window.trench1Points[Math.floor(Math.random() * window.trench1Points.length)];
            window.enemyAIState.activeAttacks.push({ companyIdx: cIdx, targetX: t.x, targetY: t.y });
        }
    }
    for (let i = window.enemyAIState.activeAttacks.length - 1; i >= 0; i--) {
        let attack = window.enemyAIState.activeAttacks[i];
        let company = enemyCompanies[attack.companyIdx];
        let allArrived = true;
        for (let troop of company.troops) {
            let dx = attack.targetX - troop.x;
            let dy = attack.targetY - troop.y;
            let dist = Math.sqrt(dx * dx + dy * dy);
            let speed = 0.7;
            if (dist > 5) {
                troop.x += (dx / dist) * speed;
                troop.y += (dy / dist) * speed;
                allArrived = false;
            }
        }
        if (allArrived) window.enemyAIState.activeAttacks.splice(i, 1);
    }
    // Combat logic: fire every 1.5s
    if (now - lastFireTime > FIRE_INTERVAL) {
        playerCompanies.forEach((company, idx) => {
            let order = playerCompanyOrders[idx];
            let defenseBonus = getDefenseBonus(order);
            let hitChance = getHitChance(order);
            if (order === 'skirmish' || order === 'attack') {
                company.troops.forEach(troop => {
                    if (!troop.active) return;
                    let enemies = getLivingEnemyTroops();
                    if (enemies.length === 0) return;
                    let target = enemies[Math.floor(Math.random() * enemies.length)];
                    let chance = hitChance * (1 - getDefenseBonus('defend'));
                    if (order === 'skirmish') chance = hitChance * (1 - getDefenseBonus('skirmish'));
                    if (Math.random() < chance) {
                        target.active = false;
                        target.visible = false;
                    }
                });
            }
        });
        enemyCompanies.forEach((company, idx) => {
            let hitChance = 0.05;
            let defenseBonus = 0.15;
            company.troops.forEach(troop => {
                if (!troop.active) return;
                let players = getLivingPlayerTroops();
                if (players.length === 0) return;
                let target = players[Math.floor(Math.random() * players.length)];
                let playerOrder = playerCompanyOrders[target.getData('company')];
                let playerDef = getDefenseBonus(playerOrder);
                let chance = hitChance * (1 - playerDef);
                if (Math.random() < chance) {
                    target.active = false;
                    target.visible = false;
                }
            });
        });
        lastFireTime = now;
    }
    // Troop movement logic
    playerCompanies.forEach((company, idx) => {
        if (company.troops.length === 0) return;
        let cx = company.troops.reduce((sum, u) => sum + u.x, 0) / company.troops.length;
        let cy = company.troops.reduce((sum, u) => sum + u.y, 0) / company.troops.length;
        let order = playerCompanyOrders[idx];
        company.troops.forEach(unit => {
            if (order === 'defend' || order === 'skirmish') {
                let dx = cx - unit.x;
                let dy = cy - unit.y;
                let dist = Math.sqrt(dx*dx + dy*dy);
                if (dist > 20) {
                    unit.x += dx * 0.01;
                    unit.y += dy * 0.01;
                }
            }
            if (order === 'attack') {
                let enemies = getLivingEnemyTroops();
                if (enemies.length === 0) return;
                let target = enemies[Math.floor(Math.random() * enemies.length)];
                let dx = target.x - unit.x;
                let dy = target.y - unit.y;
                let dist = Math.sqrt(dx*dx + dy*dy);
                if (dist > 30) {
                    unit.x += dx * 0.01;
                    unit.y += dy * 0.01;
                }
            }
        });
    });
    enemyCompanies.forEach((company, idx) => {
        if (company.troops.length === 0) return;
        let cx = company.troops.reduce((sum, u) => sum + u.x, 0) / company.troops.length;
        let cy = company.troops.reduce((sum, u) => sum + u.y, 0) / company.troops.length;
        company.troops.forEach(unit => {
            let dx = cx - unit.x;
            let dy = cy - unit.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 20) {
                unit.x += dx * 0.01;
                unit.y += dy * 0.01;
            }
        });
    });
    selectedUnits.forEach(u => {
        if (u.getData('order') === 'move' && u.targetX !== undefined && u.targetY !== undefined) {
            let dx = u.targetX - u.x;
            let dy = u.targetY - u.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 2) {
                u.x += dx * 0.02;
                u.y += dy * 0.02;
            } else {
                u.setData('order', null);
                u.targetX = undefined;
                u.targetY = undefined;
            }
        }
    });
    if (checkVictoryDefeat()) return;
    updateResourceBar();
}

// --- Phaser Config ---
const config = {
    type: Phaser.AUTO,
    backgroundColor: '#333',
    parent: 'game-container',
    scene: { preload, create, update },
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH }
};

// --- Menu and Sidebar Logic ---
function setSidebarEventListeners() {
    document.getElementById('tp-frontline').onclick = () => {
        let cam = window.phaserSceneRef.cameras.main;
        cam.scrollX = 1200;
        cam.scrollY = 300;
    };
    document.getElementById('tp-farmhouse').onclick = () => {
        let cam = window.phaserSceneRef.cameras.main;
        cam.scrollX = 2500;
        cam.scrollY = 9900;
    };
    document.getElementById('show-units').onclick = () => {
        renderUnitsMenu();
    };
    document.getElementById('show-artillery').onclick = () => {
        renderArtilleryMenu();
    };
    document.getElementById('show-construction').onclick = () => {
        renderConstructionMenu();
    };
    document.getElementById('show-map').onclick = () => {
        renderMapOverlay();
    };
}
function renderUnitsMenu() {
    unitMenu.innerHTML = '<b>Units menu coming soon!</b>';
    ordersMenu.innerHTML = '';
}
let constructionActive = false;
function renderConstructionMenu() {
    unitMenu.innerHTML = '<b>Construction Mode:</b> Click to place trench segments.';
    ordersMenu.innerHTML = '';
    constructionActive = true;
}
function renderArtilleryMenu() {
    unitMenu.innerHTML = '<b>Artillery Mode:</b> Click battlefield to target. (Cost: 20 ammo, 10 food, cooldown: 8s)';
    ordersMenu.innerHTML = '';
    artilleryActive = true;
}
let artilleryActive = false;
let lastArtilleryTime = 0;
function enableArtillery(scene) {
    scene.input.on('pointerdown', function(pointer) {
        if (artilleryActive && pointer.button === 0) {
            const now = Date.now();
            if (now - lastArtilleryTime < 8000) {
                alert('Artillery on cooldown!');
                return;
            }
            if (window.playerResources.ammo < 20 || window.playerResources.food < 10) {
                alert('Not enough resources for artillery!');
                return;
            }
            window.playerResources.ammo -= 20;
            window.playerResources.food -= 10;
            updateResourceBar();
            lastArtilleryTime = now;
            // Artillery effect: create crater and damage nearby units
            let crater = { x: pointer.x, y: pointer.y, r: 40 };
            window.craters.push(crater);
            let g = scene.add.graphics();
            g.fillStyle(0x444444, 0.7);
            g.fillCircle(crater.x, crater.y, crater.r);
            enemyUnits.forEach(u => {
                if (u.active && Phaser.Math.Distance.Between(u.x, u.y, crater.x, crater.y) < crater.r) {
                    u.active = false;
                    u.visible = false;
                }
            });
            alert('Artillery strike!');
            artilleryActive = false;
        }
    });
}
function enableConstruction(scene) {
    scene.input.on('pointerdown', function(pointer) {
        if (constructionActive && pointer.button === 0) {
            // Place trench segment at pointer
            let trench = { x1: pointer.x - 30, y1: pointer.y, x2: pointer.x + 30, y2: pointer.y };
            window.constructedTrenches.push(trench);
            let g = scene.add.graphics();
            g.lineStyle(8, 0x4444aa, 0.7);
            g.strokeLineShape(new Phaser.Geom.Line(trench.x1, trench.y1, trench.x2, trench.y2));
        }
    });
}
function renderUpgradesMenu() {
    unitMenu.innerHTML = '<b>Upgrades:</b>';
    ordersMenu.innerHTML = '';
    ['guns', 'melee'].forEach(upg => {
        let btn = document.createElement('button');
        btn.textContent = 'Upgrade ' + upg.charAt(0).toUpperCase() + upg.slice(1);
        btn.style.margin = '4px';
        btn.onclick = function() {
            upgrades.player[upg]++;
            alert(upg.charAt(0).toUpperCase() + upg.slice(1) + ' upgraded!');
        };
        unitMenu.appendChild(btn);
    });
}
// Add upgrades button to sidebar
window.addEventListener('DOMContentLoaded', function() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        const btn = document.createElement('button');
        btn.textContent = 'Upgrades';
        btn.style.width = '110px';
        btn.style.height = '28px';
        btn.style.fontSize = '13px';
        btn.style.marginBottom = '6px';
        btn.onclick = renderUpgradesMenu;
        sidebar.appendChild(btn);
    }
});
function renderOrdersMenu(type, idx) {
    ordersMenu.innerHTML = '';
    let title = document.createElement('div');
    title.textContent = 'Orders:';
    ordersMenu.appendChild(title);
    if (type === 'unit' && selectedUnits.length > 0) {
        ['move', 'attack', 'defend'].forEach(order => {
            let btn = document.createElement('button');
            btn.textContent = order.charAt(0).toUpperCase() + order.slice(1);
            btn.style.width = '90px';
            btn.style.margin = '4px 0';
            btn.onclick = () => issueOrderToSelected(order);
            ordersMenu.appendChild(btn);
        });
        let info = document.createElement('div');
        info.textContent = selectedUnits.length + ' units selected.';
        ordersMenu.appendChild(info);
    } else {
        const orders = [
            { label: 'Defend', value: 'defend' },
            { label: 'Skirmish', value: 'skirmish' },
            { label: 'Attack', value: 'attack' },
            { label: 'Hold Fire', value: 'holdfire' },
            { label: 'Dig In', value: 'digin' },
            { label: 'Fallback', value: 'fallback' },
            { label: 'Charge', value: 'charge' }
        ];
        orders.forEach(order => {
            let btn = document.createElement('button');
            btn.textContent = order.label;
            btn.style.width = '90px';
            btn.style.margin = '4px 0';
            btn.onclick = () => {
                issueOrder(type, idx, order.value);
            };
            ordersMenu.appendChild(btn);
        });
    }
}
function showMenuScreen() {
    const gameContainer = document.getElementById('game-container');
    if (gameContainer) gameContainer.style.display = 'none';
    let menu = document.createElement('div');
    menu.id = 'menu-screen';
    menu.style.position = 'fixed';
    menu.style.left = '0';
    menu.style.top = '0';
    menu.style.width = '100vw';
    menu.style.height = '100vh';
    menu.style.background = 'linear-gradient(180deg, #232323 80%, #444 100%)';
    menu.style.display = 'flex';
    menu.style.flexDirection = 'column';
    menu.style.justifyContent = 'center';
    menu.style.alignItems = 'center';
    menu.style.zIndex = 2000;
    let title = document.createElement('h1');
    title.textContent = 'Trench Warfare';
    title.style.color = '#fff';
    title.style.marginBottom = '2em';
    menu.appendChild(title);
    let playBtn = document.createElement('button');
    playBtn.textContent = 'Play';
    playBtn.style.fontSize = '1.5em';
    playBtn.style.margin = '0.5em';
    playBtn.style.padding = '0.5em 2em';
    menu.appendChild(playBtn);
    let tutorialBtn = document.createElement('button');
    tutorialBtn.textContent = 'Tutorial';
    tutorialBtn.style.fontSize = '1.2em';
    tutorialBtn.style.margin = '0.5em';
    tutorialBtn.style.padding = '0.5em 2em';
    menu.appendChild(tutorialBtn);
    let aboutBtn = document.createElement('button');
    aboutBtn.textContent = 'About';
    aboutBtn.style.fontSize = '1.2em';
    aboutBtn.style.margin = '0.5em';
    aboutBtn.style.padding = '0.5em 2em';
    menu.appendChild(aboutBtn);
    tutorialBtn.onclick = () => {
        let tutModal = document.createElement('div');
        tutModal.style.position = 'fixed';
        tutModal.style.left = '0';
        tutModal.style.top = '0';
        tutModal.style.width = '100vw';
        tutModal.style.height = '100vh';
        tutModal.style.background = 'rgba(0,0,0,0.8)';
        tutModal.style.display = 'flex';
        tutModal.style.flexDirection = 'column';
        tutModal.style.justifyContent = 'center';
        tutModal.style.alignItems = 'center';
        tutModal.style.zIndex = 3000;
        let tutBox = document.createElement('div');
        tutBox.style.background = '#232323';
        tutBox.style.color = '#fff';
        tutBox.style.padding = '2em';
        tutBox.style.borderRadius = '12px';
        tutBox.style.maxWidth = '90vw';
        tutBox.style.maxHeight = '80vh';
        tutBox.style.overflowY = 'auto';
        tutBox.innerHTML = `<h2>Tutorial</h2><ul style='font-size:1.1em;line-height:1.6em;text-align:left;'><li>Use the sidebar to select units, issue orders, and manage resources.</li><li>Click and drag to select groups.</li><li>Use artillery and construction to gain an advantage.</li><li>Capture the enemy farmhouse to win!</li></ul>`;
        let closeBtn = document.createElement('button');
        closeBtn.textContent = 'Close';
        closeBtn.style.marginTop = '1.5em';
        closeBtn.style.fontSize = '1.1em';
        closeBtn.onclick = () => tutModal.remove();
        tutBox.appendChild(closeBtn);
        tutModal.appendChild(tutBox);
        document.body.appendChild(tutModal);
    };
    aboutBtn.onclick = () => {
        alert('Trench Warfare Strategy Game\n\nCreated with Phaser.js.\nDesign and code by you!');
    };
    playBtn.onclick = () => {
        menu.remove();
        if (gameContainer) gameContainer.style.display = '';
        if (!window._phaserGameStarted) {
            window._phaserGameStarted = true;
            new Phaser.Game(config);
        }
    };
    document.body.appendChild(menu);
}
showMenuScreen();
window.unitMenu = document.getElementById('unit-menu');
window.ordersMenu = document.getElementById('orders-menu');

// --- Camera Pan/Zoom and Unit Selection ---
let selectedUnits = [];
let selectionRect = null;
let selectionStart = null;
let isSelecting = false;
let isPanning = false;
let panStart = { x: 0, y: 0 };
let camStart = { x: 0, y: 0 };

function enableUnitSelectionAndPan(scene) {
    const cam = scene.cameras.main;
    scene.input.on('pointerdown', function(pointer) {
        if (pointer.button === 0 && !artilleryActive && !constructionActive) {
            if (pointer.event.shiftKey) {
                isSelecting = true;
                selectionStart = { x: pointer.worldX, y: pointer.worldY };
                if (selectionRect) selectionRect.destroy();
                selectionRect = scene.add.graphics();
            } else {
                isPanning = true;
                panStart.x = pointer.x;
                panStart.y = pointer.y;
                camStart.x = cam.scrollX;
                camStart.y = cam.scrollY;
            }
        }
    });
    scene.input.on('pointerup', function(pointer) {
        if (isSelecting && selectionRect) {
            const x1 = Math.min(selectionStart.x, pointer.worldX);
            const y1 = Math.min(selectionStart.y, pointer.worldY);
            const x2 = Math.max(selectionStart.x, pointer.worldX);
            const y2 = Math.max(selectionStart.y, pointer.worldY);
            selectedUnits = playerUnits.filter(u => u.active && u.x >= x1 && u.x <= x2 && u.y >= y1 && u.y <= y2);
            selectionRect.clear();
            selectionRect.destroy();
            selectionRect = null;
            selectionStart = null;
            isSelecting = false;
            renderOrdersMenu('unit', null);
        }
        isPanning = false;
    });
    scene.input.on('pointermove', function(pointer) {
        if (isSelecting && selectionRect) {
            selectionRect.clear();
            selectionRect.lineStyle(2, 0x00ff00, 1);
            selectionRect.strokeRect(
                Math.min(selectionStart.x, pointer.worldX),
                Math.min(selectionStart.y, pointer.worldY),
                Math.abs(pointer.worldX - selectionStart.x),
                Math.abs(pointer.worldY - selectionStart.y)
            );
        } else if (isPanning) {
            cam.scrollX = camStart.x - (pointer.x - panStart.x) / cam.zoom;
            cam.scrollY = camStart.y - (pointer.y - panStart.y) / cam.zoom;
        }
    });
    // Mouse wheel zoom
    scene.input.manager.canvas.addEventListener('wheel', function (event) {
        event.preventDefault();
        let newZoom = cam.zoom;
        if (event.deltaY < 0) {
            newZoom = Math.min(cam.zoom + 0.1, 2.5);
        } else {
            newZoom = Math.max(cam.zoom - 0.1, 0.5);
        }
        cam.setZoom(newZoom);
    }, { passive: false });
}
