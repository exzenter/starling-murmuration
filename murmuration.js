// ============================================
// STARLING MURMURATION - Canvas Animation
// ============================================

// Canvas Setup
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Resize canvas to fill window
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ============================================
// CONFIGURATION & STATE
// ============================================

const config = {
    // General
    birdCount: 500,
    renderMode: 'detailed', // 'detailed' or 'simplified'
    theme: 'dusk',
    showFps: true,

    // Flocking
    separation: 1.5,
    alignment: 1.0,
    cohesion: 1.0,
    perception: 50,
    maxSpeed: 4,
    maxForce: 0.2,

    // Interaction
    mouseBehavior: 'repel', // 'none', 'attract', 'repel'
    mouseRadius: 100,
    mouseStrength: 2,
    clickStrength: 5,

    // Visual Mode
    visualMode: 'classic', // 'classic', 'predator', 'tornado', 'pulse', 'abstract'

    // Predator Mode
    fearRadius: 150,
    fleeStrength: 3,

    // Tornado Mode
    vortexStrength: 2,
    spiralTightness: 0.02,
    vortexRadius: 200,

    // Pulse Mode
    pulseFrequency: 0.02,
    pulseAmplitude: 2,
    waveSpeed: 3,

    // Abstract Mode
    trailLength: 10,
    colorCycle: 1,
    glowIntensity: 0.5,

    // Border Behavior
    borderMode: 'soft', // 'soft', 'hard', 'wrap', 'none'
    borderMargin: 100,
    turnForce: 0.5,
    centerPull: 0,
    antiClump: 0.5,
    borderDensity: 15,
    allowOffscreen: true,

    // Performance
    physicsSkip: 1,        // Update physics every N frames
    maxNeighbors: 20,      // Limit neighbors checked per bird
    disableSeparation: false,
    disableMouse: false,
    disableClick: false,
    batchRender: true      // Use batched path rendering
};

// Color themes
const themes = {
    dusk: {
        background: ['#1a1a2e', '#16213e'],
        bird: 'rgba(20, 20, 30, 0.9)',
        birdAlt: 'rgba(40, 40, 60, 0.8)'
    },
    sunset: {
        background: ['#ff6b35', '#f7c59f', '#efefd0'],
        bird: 'rgba(30, 20, 20, 0.9)',
        birdAlt: 'rgba(50, 30, 30, 0.8)'
    },
    night: {
        background: ['#0f0f23', '#1a1a3e'],
        bird: 'rgba(200, 200, 220, 0.6)',
        birdAlt: 'rgba(150, 150, 180, 0.5)'
    },
    neon: {
        background: ['#0a0a0a', '#1a1a1a'],
        bird: 'rgba(0, 255, 136, 0.8)',
        birdAlt: 'rgba(255, 0, 128, 0.8)'
    },
    minimal: {
        background: ['#ffffff', '#f0f0f0'],
        bird: 'rgba(30, 30, 30, 0.85)',
        birdAlt: 'rgba(60, 60, 60, 0.75)'
    }
};

// State
let birds = [];
let mouse = { x: null, y: null, active: false };
let clickEffects = [];
let time = 0;
let fps = 0;
let frameCount = 0;
let lastFpsUpdate = performance.now();

// Spatial grid for performance
let spatialGrid = {};
let gridCellSize = 50;

// ============================================
// VECTOR UTILITIES
// ============================================

class Vector {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    sub(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    mult(n) {
        this.x *= n;
        this.y *= n;
        return this;
    }

    div(n) {
        if (n !== 0) {
            this.x /= n;
            this.y /= n;
        }
        return this;
    }

    mag() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const m = this.mag();
        if (m > 0) this.div(m);
        return this;
    }

    limit(max) {
        const m = this.mag();
        if (m > max) {
            this.normalize().mult(max);
        }
        return this;
    }

    setMag(n) {
        return this.normalize().mult(n);
    }

    copy() {
        return new Vector(this.x, this.y);
    }

    static sub(v1, v2) {
        return new Vector(v1.x - v2.x, v1.y - v2.y);
    }

    static dist(v1, v2) {
        return Math.sqrt((v1.x - v2.x) ** 2 + (v1.y - v2.y) ** 2);
    }

    static random() {
        const angle = Math.random() * Math.PI * 2;
        return new Vector(Math.cos(angle), Math.sin(angle));
    }
}

// ============================================
// BIRD CLASS
// ============================================

class Bird {
    constructor(x, y) {
        this.position = new Vector(x, y);
        this.velocity = Vector.random().mult(config.maxSpeed * 0.5);
        this.acceleration = new Vector();
        this.trail = [];
        this.hue = Math.random() * 360;
    }

    // Apply flocking behaviors
    flock(neighbors) {
        let separation = new Vector();
        if (!config.disableSeparation) {
            separation = this.separate(neighbors).mult(config.separation);
        }
        const alignment = this.align(neighbors).mult(config.alignment);
        const cohesion = this.cohere(neighbors).mult(config.cohesion);

        this.acceleration.add(separation);
        this.acceleration.add(alignment);
        this.acceleration.add(cohesion);
    }

    // Separation: steer away from nearby birds
    separate(neighbors) {
        const steer = new Vector();
        let count = 0;
        const desiredSeparation = config.perception * 0.5;

        for (const other of neighbors) {
            const d = Vector.dist(this.position, other.position);
            if (d > 0 && d < desiredSeparation) {
                const diff = Vector.sub(this.position, other.position);
                diff.normalize().div(d);
                steer.add(diff);
                count++;
            }
        }

        if (count > 0) {
            steer.div(count);
            steer.setMag(config.maxSpeed);
            steer.sub(this.velocity);
            steer.limit(config.maxForce);
        }

        return steer;
    }

    // Alignment: steer towards average heading of neighbors
    align(neighbors) {
        const sum = new Vector();
        let count = 0;

        for (const other of neighbors) {
            sum.add(other.velocity);
            count++;
        }

        if (count > 0) {
            sum.div(count);
            sum.setMag(config.maxSpeed);
            const steer = Vector.sub(sum, this.velocity);
            steer.limit(config.maxForce);
            return steer;
        }

        return new Vector();
    }

    // Cohesion: steer towards center of neighbors
    cohere(neighbors) {
        const sum = new Vector();
        let count = 0;

        for (const other of neighbors) {
            sum.add(other.position);
            count++;
        }

        if (count > 0) {
            sum.div(count);
            return this.seek(sum);
        }

        return new Vector();
    }

    // Seek a target location
    seek(target) {
        const desired = Vector.sub(target, this.position);
        desired.setMag(config.maxSpeed);
        const steer = Vector.sub(desired, this.velocity);
        steer.limit(config.maxForce);
        return steer;
    }

    // Flee from a target location
    flee(target, radius, strength) {
        const d = Vector.dist(this.position, target);
        if (d < radius) {
            const desired = Vector.sub(this.position, target);
            desired.setMag(config.maxSpeed * strength);
            const steer = Vector.sub(desired, this.velocity);
            steer.limit(config.maxForce * strength);
            return steer;
        }
        return new Vector();
    }

    // Apply mode-specific behaviors
    applyModeBehavior() {
        switch (config.visualMode) {
            case 'predator':
                if (mouse.active && mouse.x !== null) {
                    const predatorPos = new Vector(mouse.x, mouse.y);
                    const flee = this.flee(predatorPos, config.fearRadius, config.fleeStrength);
                    this.acceleration.add(flee);
                }
                break;

            case 'tornado':
                const center = new Vector(canvas.width / 2, canvas.height / 2);
                const toCenter = Vector.sub(center, this.position);
                const dist = toCenter.mag();

                if (dist < config.vortexRadius) {
                    // Spiral force
                    const angle = Math.atan2(toCenter.y, toCenter.x) + Math.PI / 2;
                    const tangent = new Vector(Math.cos(angle), Math.sin(angle));
                    tangent.mult(config.vortexStrength);

                    // Inward pull
                    toCenter.normalize().mult(config.spiralTightness * dist);

                    this.acceleration.add(tangent);
                    this.acceleration.add(toCenter);
                }
                break;

            case 'pulse':
                const pulseCenter = new Vector(canvas.width / 2, canvas.height / 2);
                const toCenter2 = Vector.sub(pulseCenter, this.position);
                const dist2 = toCenter2.mag();

                // Pulsing wave
                const wave = Math.sin(time * config.pulseFrequency - dist2 * 0.01 * config.waveSpeed);
                toCenter2.normalize().mult(wave * config.pulseAmplitude);
                this.acceleration.add(toCenter2);
                break;

            case 'abstract':
                // Add slight randomness for organic movement
                const noise = Vector.random().mult(0.1);
                this.acceleration.add(noise);
                break;
        }
    }

    // Handle mouse interaction
    applyMouseInteraction() {
        if (config.mouseBehavior === 'none' || !mouse.active || mouse.x === null) return;

        const mousePos = new Vector(mouse.x, mouse.y);
        const d = Vector.dist(this.position, mousePos);

        if (d < config.mouseRadius) {
            let force;
            if (config.mouseBehavior === 'repel') {
                force = this.flee(mousePos, config.mouseRadius, config.mouseStrength);
            } else {
                force = this.seek(mousePos).mult(config.mouseStrength);
            }
            this.acceleration.add(force);
        }
    }

    // Handle click effects
    applyClickEffects() {
        for (const effect of clickEffects) {
            const d = Vector.dist(this.position, effect.position);
            const effectRadius = effect.radius;

            if (d < effectRadius && d > effectRadius - 50) {
                const flee = this.flee(effect.position, effectRadius, config.clickStrength * effect.strength);
                this.acceleration.add(flee);
            }
        }
    }

    // Keep birds on screen with configurable boundaries
    boundaries() {
        if (config.borderMode === 'none') return;

        const margin = config.borderMargin;
        const force = config.turnForce;
        const x = this.position.x;
        const y = this.position.y;
        const w = canvas.width;
        const h = canvas.height;

        switch (config.borderMode) {
            case 'soft':
                // Gradual steering force that increases as birds get closer to edge
                if (x < margin) {
                    const urgency = 1 - (x / margin);
                    this.acceleration.x += force * urgency * urgency;
                } else if (x > w - margin) {
                    const urgency = 1 - ((w - x) / margin);
                    this.acceleration.x -= force * urgency * urgency;
                }

                if (y < margin) {
                    const urgency = 1 - (y / margin);
                    this.acceleration.y += force * urgency * urgency;
                } else if (y > h - margin) {
                    const urgency = 1 - ((h - y) / margin);
                    this.acceleration.y -= force * urgency * urgency;
                }
                break;

            case 'hard':
                // Hard bounce at edges
                if (!config.allowOffscreen) {
                    if (x < 0) {
                        this.position.x = 0;
                        this.velocity.x *= -0.8;
                    } else if (x > w) {
                        this.position.x = w;
                        this.velocity.x *= -0.8;
                    }
                    if (y < 0) {
                        this.position.y = 0;
                        this.velocity.y *= -0.8;
                    } else if (y > h) {
                        this.position.y = h;
                        this.velocity.y *= -0.8;
                    }
                } else {
                    // Soft bounce within margin
                    if (x < margin) {
                        this.acceleration.x += force * 2;
                    } else if (x > w - margin) {
                        this.acceleration.x -= force * 2;
                    }
                    if (y < margin) {
                        this.acceleration.y += force * 2;
                    } else if (y > h - margin) {
                        this.acceleration.y -= force * 2;
                    }
                }
                break;

            case 'wrap':
                // Teleport to opposite side
                if (x < -50) this.position.x = w + 50;
                else if (x > w + 50) this.position.x = -50;
                if (y < -50) this.position.y = h + 50;
                else if (y > h + 50) this.position.y = -50;
                break;
        }

        // Center pull - gentle attraction to center
        if (config.centerPull > 0) {
            const center = new Vector(w / 2, h / 2);
            const toCenter = Vector.sub(center, this.position);
            toCenter.normalize().mult(config.centerPull * 0.1);
            this.acceleration.add(toCenter);
        }
    }

    // Anti-clumping: disperse if too many birds in border zone
    applyAntiClumping(borderBirdCount, borderZone) {
        if (config.antiClump <= 0) return;

        const x = this.position.x;
        const y = this.position.y;
        const margin = config.borderMargin;
        const w = canvas.width;
        const h = canvas.height;

        // Check if this bird is in border zone
        const inBorderZone = x < margin || x > w - margin || y < margin || y > h - margin;

        if (inBorderZone && borderBirdCount > config.borderDensity) {
            // Calculate escape direction (towards center)
            const center = new Vector(w / 2, h / 2);
            const escape = Vector.sub(center, this.position);

            // Stronger force when more crowded
            const crowdFactor = (borderBirdCount - config.borderDensity) / config.borderDensity;
            escape.normalize().mult(config.antiClump * crowdFactor * 0.5);

            this.acceleration.add(escape);
        }
    }

    // Update position and velocity
    update() {
        // Store trail for abstract mode
        if (config.visualMode === 'abstract' && config.trailLength > 0) {
            this.trail.push(this.position.copy());
            if (this.trail.length > config.trailLength) {
                this.trail.shift();
            }
        } else {
            this.trail = [];
        }

        this.velocity.add(this.acceleration);
        this.velocity.limit(config.maxSpeed);
        this.position.add(this.velocity);
        this.acceleration.mult(0);

        // Update hue for color cycling
        if (config.visualMode === 'abstract') {
            this.hue = (this.hue + config.colorCycle) % 360;
        }
    }

    // Render the bird
    render() {
        const theme = themes[config.theme];

        if (config.visualMode === 'abstract') {
            this.renderAbstract(theme);
        } else if (config.renderMode === 'simplified') {
            this.renderSimplified(theme);
        } else {
            this.renderDetailed(theme);
        }
    }

    renderDetailed(theme) {
        const angle = Math.atan2(this.velocity.y, this.velocity.x);
        const size = 8;

        ctx.save();
        ctx.translate(this.position.x, this.position.y);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(size, 0);
        ctx.lineTo(-size * 0.7, -size * 0.4);
        ctx.lineTo(-size * 0.4, 0);
        ctx.lineTo(-size * 0.7, size * 0.4);
        ctx.closePath();

        ctx.fillStyle = theme.bird;
        ctx.fill();

        ctx.restore();
    }

    renderSimplified(theme) {
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = theme.bird;
        ctx.fill();
    }

    renderAbstract(theme) {
        // Draw trail
        if (this.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(this.trail[0].x, this.trail[0].y);

            for (let i = 1; i < this.trail.length; i++) {
                ctx.lineTo(this.trail[i].x, this.trail[i].y);
            }

            ctx.strokeStyle = `hsla(${this.hue}, 80%, 60%, ${0.3 * config.glowIntensity})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        // Draw bird with glow
        if (config.glowIntensity > 0) {
            ctx.shadowColor = `hsl(${this.hue}, 80%, 60%)`;
            ctx.shadowBlur = 10 * config.glowIntensity;
        }

        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = `hsl(${this.hue}, 80%, 60%)`;
        ctx.fill();

        ctx.shadowBlur = 0;
    }
}

// ============================================
// SPATIAL GRID (Performance Optimization)
// ============================================

function updateSpatialGrid() {
    spatialGrid = {};
    gridCellSize = config.perception;

    for (const bird of birds) {
        const cellX = Math.floor(bird.position.x / gridCellSize);
        const cellY = Math.floor(bird.position.y / gridCellSize);
        const key = `${cellX},${cellY}`;

        if (!spatialGrid[key]) {
            spatialGrid[key] = [];
        }
        spatialGrid[key].push(bird);
    }
}

function getNeighbors(bird) {
    const neighbors = [];
    const cellX = Math.floor(bird.position.x / gridCellSize);
    const cellY = Math.floor(bird.position.y / gridCellSize);
    const maxN = config.maxNeighbors;

    // Check surrounding cells
    outerLoop:
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const key = `${cellX + dx},${cellY + dy}`;
            const cell = spatialGrid[key];

            if (cell) {
                for (const other of cell) {
                    if (other !== bird) {
                        const d = Vector.dist(bird.position, other.position);
                        if (d < config.perception) {
                            neighbors.push(other);
                            if (neighbors.length >= maxN) break outerLoop;
                        }
                    }
                }
            }
        }
    }

    return neighbors;
}

// ============================================
// CLICK EFFECTS
// ============================================

class ClickEffect {
    constructor(x, y) {
        this.position = new Vector(x, y);
        this.radius = 0;
        this.maxRadius = 300;
        this.speed = 8;
        this.strength = 1;
    }

    update() {
        this.radius += this.speed;
        this.strength = 1 - (this.radius / this.maxRadius);
        return this.radius < this.maxRadius;
    }

    render() {
        ctx.beginPath();
        ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${this.strength * 0.3})`;
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

// ============================================
// INITIALIZATION
// ============================================

function initBirds() {
    birds = [];
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const spawnRadius = Math.min(canvas.width, canvas.height) * 0.3;

    for (let i = 0; i < config.birdCount; i++) {
        // Spawn in a cluster
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.random() * spawnRadius;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        birds.push(new Bird(x, y));
    }
}

// ============================================
// RENDERING
// ============================================

function drawBackground() {
    const theme = themes[config.theme];
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);

    if (theme.background.length === 2) {
        gradient.addColorStop(0, theme.background[0]);
        gradient.addColorStop(1, theme.background[1]);
    } else {
        gradient.addColorStop(0, theme.background[0]);
        gradient.addColorStop(0.5, theme.background[1]);
        gradient.addColorStop(1, theme.background[2]);
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawPredator() {
    if (config.visualMode === 'predator' && mouse.active && mouse.x !== null) {
        // Draw predator silhouette (hawk)
        ctx.save();
        ctx.translate(mouse.x, mouse.y);

        // Fear radius indicator
        ctx.beginPath();
        ctx.arc(0, 0, config.fearRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 50, 50, 0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Hawk shape
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-10, -15);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 15);
        ctx.closePath();
        ctx.fillStyle = 'rgba(100, 50, 50, 0.8)';
        ctx.fill();

        ctx.restore();
    }
}

function drawVortexCenter() {
    if (config.visualMode === 'tornado') {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;

        ctx.beginPath();
        ctx.arc(centerX, centerY, config.vortexRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Spiral indicator
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 6; a += 0.1) {
            const r = a * 5;
            const x = centerX + Math.cos(a + time * 0.02) * r;
            const y = centerY + Math.sin(a + time * 0.02) * r;
            if (a === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.stroke();
    }
}

// ============================================
// MAIN ANIMATION LOOP
// ============================================

function animate() {
    time++;

    // Clear and draw background
    drawBackground();

    // Update spatial grid
    updateSpatialGrid();

    // Update and render click effects
    clickEffects = clickEffects.filter(effect => {
        effect.render();
        return effect.update();
    });

    // Draw mode-specific elements
    drawVortexCenter();

    // Count birds in border zones for anti-clumping
    let borderBirdCount = 0;
    const margin = config.borderMargin;
    for (const bird of birds) {
        const x = bird.position.x;
        const y = bird.position.y;
        if (x < margin || x > canvas.width - margin || y < margin || y > canvas.height - margin) {
            borderBirdCount++;
        }
    }

    // Update all birds (with physics skip for performance)
    const doPhysics = (time % config.physicsSkip === 0);

    if (doPhysics) {
        for (const bird of birds) {
            const neighbors = getNeighbors(bird);
            bird.flock(neighbors);
            bird.applyModeBehavior();
            if (!config.disableMouse) bird.applyMouseInteraction();
            if (!config.disableClick) bird.applyClickEffects();
            bird.boundaries();
            bird.applyAntiClumping(borderBirdCount);
        }
    }

    // Always update position
    for (const bird of birds) {
        bird.update();
    }

    // Render all birds (with batch rendering option)
    if (config.batchRender && config.renderMode === 'simplified' && config.visualMode !== 'abstract') {
        // Batch render all dots in one path
        const theme = themes[config.theme];
        ctx.fillStyle = theme.bird;
        ctx.beginPath();
        for (const bird of birds) {
            ctx.moveTo(bird.position.x + 2, bird.position.y);
            ctx.arc(bird.position.x, bird.position.y, 2, 0, Math.PI * 2);
        }
        ctx.fill();
    } else {
        for (const bird of birds) {
            bird.render();
        }
    }

    // Draw predator on top
    drawPredator();

    // FPS calculation
    frameCount++;
    const now = performance.now();
    if (now - lastFpsUpdate >= 1000) {
        fps = frameCount;
        frameCount = 0;
        lastFpsUpdate = now;
        document.getElementById('fps-counter').textContent = `${fps} FPS`;
    }

    requestAnimationFrame(animate);
}

// ============================================
// UI CONTROLS
// ============================================

function setupControls() {
    const panel = document.getElementById('settings-panel');
    const toggleBtn = document.getElementById('toggle-panel');

    // Toggle panel
    toggleBtn.addEventListener('click', () => {
        panel.classList.toggle('collapsed');
    });

    // Bird count
    const birdCountSlider = document.getElementById('bird-count');
    birdCountSlider.addEventListener('input', (e) => {
        config.birdCount = parseInt(e.target.value);
        document.getElementById('bird-count-value').textContent = config.birdCount;
    });
    birdCountSlider.addEventListener('change', () => {
        initBirds();
    });

    // Render mode
    document.getElementById('render-mode').addEventListener('change', (e) => {
        config.renderMode = e.target.value;
    });

    // Theme
    document.getElementById('theme').addEventListener('change', (e) => {
        config.theme = e.target.value;
    });

    // Show FPS
    document.getElementById('show-fps').addEventListener('change', (e) => {
        config.showFps = e.target.checked;
        document.getElementById('fps-counter').classList.toggle('hidden', !config.showFps);
    });

    // Visual mode
    document.getElementById('visual-mode').addEventListener('change', (e) => {
        config.visualMode = e.target.value;
        updateModeSettings();
    });

    // Performance settings
    setupSlider('physics-skip', 'physicsSkip');
    setupSlider('max-neighbors', 'maxNeighbors');
    document.getElementById('disable-separation').addEventListener('change', (e) => {
        config.disableSeparation = e.target.checked;
    });
    document.getElementById('disable-mouse').addEventListener('change', (e) => {
        config.disableMouse = e.target.checked;
    });
    document.getElementById('disable-click').addEventListener('change', (e) => {
        config.disableClick = e.target.checked;
    });
    document.getElementById('batch-render').addEventListener('change', (e) => {
        config.batchRender = e.target.checked;
    });

    // Flocking parameters
    setupSlider('separation', 'separation');
    setupSlider('alignment', 'alignment');
    setupSlider('cohesion', 'cohesion');
    setupSlider('perception', 'perception');
    setupSlider('max-speed', 'maxSpeed');
    setupSlider('max-force', 'maxForce');

    // Interaction
    document.getElementById('mouse-behavior').addEventListener('change', (e) => {
        config.mouseBehavior = e.target.value;
    });
    setupSlider('mouse-radius', 'mouseRadius');
    setupSlider('mouse-strength', 'mouseStrength');
    setupSlider('click-strength', 'clickStrength');

    // Mode-specific: Predator
    setupSlider('fear-radius', 'fearRadius');
    setupSlider('flee-strength', 'fleeStrength');

    // Mode-specific: Tornado
    setupSlider('vortex-strength', 'vortexStrength');
    setupSlider('spiral-tightness', 'spiralTightness');
    setupSlider('vortex-radius', 'vortexRadius');

    // Mode-specific: Pulse
    setupSlider('pulse-frequency', 'pulseFrequency');
    setupSlider('pulse-amplitude', 'pulseAmplitude');
    setupSlider('wave-speed', 'waveSpeed');

    // Mode-specific: Abstract
    setupSlider('trail-length', 'trailLength');
    setupSlider('color-cycle', 'colorCycle');
    setupSlider('glow-intensity', 'glowIntensity');

    // Border behavior
    document.getElementById('border-mode').addEventListener('change', (e) => {
        config.borderMode = e.target.value;
    });
    setupSlider('border-margin', 'borderMargin');
    setupSlider('turn-force', 'turnForce');
    setupSlider('center-pull', 'centerPull');
    setupSlider('anti-clump', 'antiClump');
    setupSlider('border-density', 'borderDensity');
    document.getElementById('allow-offscreen').addEventListener('change', (e) => {
        config.allowOffscreen = e.target.checked;
    });

    // Reset button
    document.getElementById('reset-btn').addEventListener('click', resetToDefaults);

    // Initialize mode settings visibility
    updateModeSettings();
}

function setupSlider(elementId, configKey) {
    const slider = document.getElementById(elementId);
    if (!slider) return;

    slider.addEventListener('input', (e) => {
        config[configKey] = parseFloat(e.target.value);
        const valueSpan = document.getElementById(`${elementId}-value`);
        if (valueSpan) {
            valueSpan.textContent = e.target.value;
        }
    });
}

function updateModeSettings() {
    // Hide all mode-specific settings
    document.querySelectorAll('.mode-settings').forEach(el => {
        el.classList.remove('active');
    });

    // Show relevant settings
    const settingsId = `${config.visualMode}-settings`;
    const settingsEl = document.getElementById(settingsId);
    if (settingsEl) {
        settingsEl.classList.add('active');
    }
}

function resetToDefaults() {
    // Reset config to defaults
    config.birdCount = 500;
    config.renderMode = 'detailed';
    config.theme = 'dusk';
    config.showFps = true;
    config.separation = 1.5;
    config.alignment = 1.0;
    config.cohesion = 1.0;
    config.perception = 50;
    config.maxSpeed = 4;
    config.maxForce = 0.2;
    config.mouseBehavior = 'repel';
    config.mouseRadius = 100;
    config.mouseStrength = 2;
    config.clickStrength = 5;
    config.visualMode = 'classic';
    config.fearRadius = 150;
    config.fleeStrength = 3;
    config.vortexStrength = 2;
    config.spiralTightness = 0.02;
    config.vortexRadius = 200;
    config.pulseFrequency = 0.02;
    config.pulseAmplitude = 2;
    config.waveSpeed = 3;
    config.trailLength = 10;
    config.colorCycle = 1;
    config.glowIntensity = 0.5;
    config.borderMode = 'soft';
    config.borderMargin = 100;
    config.turnForce = 0.5;
    config.centerPull = 0;
    config.antiClump = 0.5;
    config.borderDensity = 15;
    config.allowOffscreen = true;
    config.physicsSkip = 1;
    config.maxNeighbors = 20;
    config.disableSeparation = false;
    config.disableMouse = false;
    config.disableClick = false;
    config.batchRender = true;

    // Update UI
    document.getElementById('bird-count').value = config.birdCount;
    document.getElementById('bird-count-value').textContent = config.birdCount;
    document.getElementById('render-mode').value = config.renderMode;
    document.getElementById('theme').value = config.theme;
    document.getElementById('show-fps').checked = config.showFps;
    document.getElementById('fps-counter').classList.remove('hidden');
    document.getElementById('visual-mode').value = config.visualMode;

    // Reset all sliders
    resetSlider('separation', config.separation);
    resetSlider('alignment', config.alignment);
    resetSlider('cohesion', config.cohesion);
    resetSlider('perception', config.perception);
    resetSlider('max-speed', config.maxSpeed);
    resetSlider('max-force', config.maxForce);
    resetSlider('mouse-radius', config.mouseRadius);
    resetSlider('mouse-strength', config.mouseStrength);
    resetSlider('click-strength', config.clickStrength);
    resetSlider('fear-radius', config.fearRadius);
    resetSlider('flee-strength', config.fleeStrength);
    resetSlider('vortex-strength', config.vortexStrength);
    resetSlider('spiral-tightness', config.spiralTightness);
    resetSlider('vortex-radius', config.vortexRadius);
    resetSlider('pulse-frequency', config.pulseFrequency);
    resetSlider('pulse-amplitude', config.pulseAmplitude);
    resetSlider('wave-speed', config.waveSpeed);
    resetSlider('trail-length', config.trailLength);
    resetSlider('color-cycle', config.colorCycle);
    resetSlider('glow-intensity', config.glowIntensity);

    // Reset border settings
    document.getElementById('border-mode').value = config.borderMode;
    resetSlider('border-margin', config.borderMargin);
    resetSlider('turn-force', config.turnForce);
    resetSlider('center-pull', config.centerPull);
    resetSlider('anti-clump', config.antiClump);
    resetSlider('border-density', config.borderDensity);
    document.getElementById('allow-offscreen').checked = config.allowOffscreen;

    // Reset performance settings
    resetSlider('physics-skip', config.physicsSkip);
    resetSlider('max-neighbors', config.maxNeighbors);
    document.getElementById('disable-separation').checked = config.disableSeparation;
    document.getElementById('disable-mouse').checked = config.disableMouse;
    document.getElementById('disable-click').checked = config.disableClick;
    document.getElementById('batch-render').checked = config.batchRender;

    document.getElementById('mouse-behavior').value = config.mouseBehavior;

    updateModeSettings();
    initBirds();
}

function resetSlider(elementId, value) {
    const slider = document.getElementById(elementId);
    if (slider) {
        slider.value = value;
        const valueSpan = document.getElementById(`${elementId}-value`);
        if (valueSpan) {
            valueSpan.textContent = value;
        }
    }
}

// ============================================
// MOUSE & CLICK HANDLING
// ============================================

canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
});

canvas.addEventListener('mouseleave', () => {
    mouse.active = false;
});

canvas.addEventListener('click', (e) => {
    clickEffects.push(new ClickEffect(e.clientX, e.clientY));
});

// Touch support
canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    mouse.x = touch.clientX;
    mouse.y = touch.clientY;
    mouse.active = true;
});

canvas.addEventListener('touchend', () => {
    mouse.active = false;
});

canvas.addEventListener('touchstart', (e) => {
    const touch = e.touches[0];
    clickEffects.push(new ClickEffect(touch.clientX, touch.clientY));
});

// ============================================
// START
// ============================================

setupControls();
initBirds();
animate();
