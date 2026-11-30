/**
 * Interactive Hero Mindfulness & Neural Synapse Canvas
 * Renders flowing sine-wave ribbons, rotating hexagons, a neural synapse network
 * with cascading cyan pulses, cursor-attracted particles, and 8-mode click bursts.
 */
(function initHeroInteractiveCanvas() {
    const hero = document.querySelector('.hero');
    const canvas = document.getElementById('heroInteractiveCanvas');
    if (!hero || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const PALETTE = ['#ea580c', '#8b5cf6', '#10b981', '#06b6d4', '#f59e0b'];
    const BURST_MODES = ['ring', 'polygon', 'spiral', 'starburst', 'bloom', 'shockwave', 'orbit', 'lattice'];

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let time = 0;
    let pointer = { x: -9999, y: -9999, active: false };
    let lastMoveRippleAt = 0;

    let particles = [];
    let nodes = [];
    let pulses = [];
    let bursts = [];
    let hexagons = [];
    let modeBag = [];

    function nextBurstMode() {
        if (!modeBag.length) {
            modeBag = [...BURST_MODES];
            for (let i = modeBag.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [modeBag[i], modeBag[j]] = [modeBag[j], modeBag[i]];
            }
        }
        return modeBag.pop();
    }

    function resize() {
        const rect = hero.getBoundingClientRect();
        width = Math.max(320, Math.round(rect.width));
        height = Math.max(420, Math.round(rect.height));
        dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        initEntities();
    }

    function initEntities() {
        const targetParticles = Math.min(Math.floor(width / 16), 85);
        particles = Array.from({ length: targetParticles }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.65,
            vy: (Math.random() - 0.5) * 0.65,
            r: 2 + Math.random() * 2.4,
            phase: Math.random() * Math.PI * 2,
            color: PALETTE[Math.floor(Math.random() * PALETTE.length)]
        }));

        const targetNodes = Math.min(Math.max(Math.floor(width / 140), 8), 16);
        nodes = Array.from({ length: targetNodes }, (_, idx) => ({
            id: idx,
            x: 40 + Math.random() * Math.max(80, width - 80),
            y: 40 + Math.random() * Math.max(80, height - 80),
            vx: (Math.random() - 0.5) * 0.32,
            vy: (Math.random() - 0.5) * 0.32,
            phase: Math.random() * Math.PI * 2,
            neighbors: []
        }));

        hexagons = [
            { bx: width * 0.08, by: height * 0.28, r: 24, color: '#ea580c', speed: 0.004, drift: 0.6 },
            { bx: width * 0.45, by: height * 0.42, r: 22, color: '#8b5cf6', speed: -0.0035, drift: 1.9 },
            { bx: width * 0.38, by: height * 0.80, r: 20, color: '#10b981', speed: 0.003, drift: 3.1 }
        ];
    }

    function updateNeighbors() {
        for (let i = 0; i < nodes.length; i++) {
            const dists = [];
            for (let j = 0; j < nodes.length; j++) {
                if (i === j) continue;
                const dx = nodes[j].x - nodes[i].x;
                const dy = nodes[j].y - nodes[i].y;
                dists.push({ idx: j, d2: dx * dx + dy * dy });
            }
            dists.sort((a, b) => a.d2 - b.d2);
            nodes[i].neighbors = dists.slice(0, 2).map(d => d.idx);
        }
    }

    function spawnBurst(x, y, isClick) {
        const mode = nextBurstMode();
        const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        bursts.push({
            x,
            y,
            mode,
            color,
            sides: 3 + Math.floor(Math.random() * 5),
            radius: isClick ? 12 : 6,
            maxRadius: isClick ? (190 + Math.random() * 90) : (75 + Math.random() * 45),
            alpha: isClick ? 0.75 : 0.6,
            speed: isClick ? 3.4 : 1.8,
            angle: Math.random() * Math.PI * 2
        });
        if (bursts.length > 24) bursts.shift();
    }

    function fireCascadeFrom(startIdx, hopsLeft, visited) {
        if (hopsLeft <= 0 || !nodes[startIdx]) return;
        const src = nodes[startIdx];
        visited.add(startIdx);
        src.neighbors.forEach(nIdx => {
            pulses.push({ from: startIdx, to: nIdx, t: 0, speed: 0.024, hopsLeft: hopsLeft - 1, visited });
        });
        if (pulses.length > 48) pulses.splice(0, pulses.length - 48);
    }

    function triggerClickCascade(x, y) {
        let bestIdx = -1;
        let bestD2 = 260 * 260;
        for (let i = 0; i < nodes.length; i++) {
            const dx = nodes[i].x - x;
            const dy = nodes[i].y - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < bestD2) {
                bestD2 = d2;
                bestIdx = i;
            }
        }
        if (bestIdx !== -1) {
            fireCascadeFrom(bestIdx, 3, new Set());
        }
    }

    function drawWaveRibbons() {
        const waves = [
            { yBase: height * 0.52, amp: 24, freq: 0.0038, speed: 0.012, c1: 'rgba(234,88,12,0.12)', c2: 'rgba(139,92,246,0.10)' },
            { yBase: height * 0.66, amp: 30, freq: 0.0032, speed: -0.010, c1: 'rgba(139,92,246,0.10)', c2: 'rgba(16,185,129,0.09)' },
            { yBase: height * 0.80, amp: 22, freq: 0.0044, speed: 0.014, c1: 'rgba(6,182,212,0.08)', c2: 'rgba(234,88,12,0.10)' }
        ];

        waves.forEach((w, idx) => {
            const grad = ctx.createLinearGradient(0, w.yBase - w.amp, width, height);
            grad.addColorStop(0, w.c1);
            grad.addColorStop(1, w.c2);

            ctx.beginPath();
            ctx.moveTo(0, height);
            for (let x = 0; x <= width; x += 24) {
                const y = w.yBase + Math.sin(x * w.freq + time * w.speed + idx) * w.amp;
                ctx.lineTo(x, y);
            }
            ctx.lineTo(width, height);
            ctx.closePath();
            ctx.fillStyle = grad;
            ctx.fill();
        });
    }

    function drawHexagons() {
        hexagons.forEach((hex, idx) => {
            const cx = hex.bx + Math.sin(time * 0.008 + hex.drift) * 14;
            const cy = hex.by + Math.cos(time * 0.007 + hex.drift) * 10;
            const rot = time * hex.speed + idx;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);
            ctx.strokeStyle = hex.color;
            ctx.globalAlpha = 0.28;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3;
                const px = Math.cos(a) * hex.r;
                const py = Math.sin(a) * hex.r;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();

            ctx.fillStyle = hex.color;
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    function bezierPoint(p0, cp, p1, t) {
        const mt = 1 - t;
        return {
            x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x,
            y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y
        };
    }

    function drawSynapses() {
        nodes.forEach(n => {
            n.x += n.vx;
            n.y += n.vy;
            if (n.x < 24 || n.x > width - 24) n.vx *= -1;
            if (n.y < 24 || n.y > height - 24) n.vy *= -1;
        });
        updateNeighbors();

        // Draw curved connections
        ctx.lineWidth = 1;
        nodes.forEach(a => {
            a.neighbors.forEach(nIdx => {
                const b = nodes[nIdx];
                if (!b) return;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2 - 18;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(mx, my, b.x, b.y);
                ctx.strokeStyle = 'rgba(139, 92, 246, 0.14)';
                ctx.stroke();
            });
        });

        // Random ambient pulse (1% chance per frame)
        if (nodes.length > 1 && Math.random() < 0.01) {
            const randIdx = Math.floor(Math.random() * nodes.length);
            fireCascadeFrom(randIdx, 1, new Set());
        }

        // Update & draw traveling cyan pulses
        for (let i = pulses.length - 1; i >= 0; i--) {
            const p = pulses[i];
            const a = nodes[p.from];
            const b = nodes[p.to];
            if (!a || !b) { pulses.splice(i, 1); continue; }
            p.t += p.speed;
            if (p.t >= 1) {
                if (p.hopsLeft > 0 && !p.visited.has(p.to)) {
                    fireCascadeFrom(p.to, p.hopsLeft, p.visited);
                }
                pulses.splice(i, 1);
                continue;
            }
            const cp = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 18 };
            const pos = bezierPoint(a, cp, b, p.t);
            const g = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 10);
            g.addColorStop(0, 'rgba(6, 182, 212, 0.95)');
            g.addColorStop(1, 'rgba(6, 182, 212, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw pulsing purple nodes
        nodes.forEach(n => {
            const glowR = 11 + Math.sin(time * 0.05 + n.phase) * 3;
            const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, glowR);
            g.addColorStop(0, 'rgba(139, 92, 246, 0.72)');
            g.addColorStop(0.4, 'rgba(139, 92, 246, 0.25)');
            g.addColorStop(1, 'rgba(139, 92, 246, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(n.x, n.y, glowR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#8b5cf6';
            ctx.beginPath();
            ctx.arc(n.x, n.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    function drawParticles() {
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (pointer.active) {
                const dx = pointer.x - p.x;
                const dy = pointer.y - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 4 && dist < 200) {
                    const pull = ((200 - dist) / 200) * 0.14;
                    p.vx += (dx / dist) * pull;
                    p.vy += (dy / dist) * pull;
                }
            }
            p.vx *= 0.985;
            p.vy *= 0.985;
            if (Math.hypot(p.vx, p.vy) < 0.25) {
                p.vx += (Math.random() - 0.5) * 0.06;
                p.vy += (Math.random() - 0.5) * 0.06;
            }
            p.x += p.vx;
            p.y += p.vy;

            if (p.x < 6) { p.x = 6; p.vx *= -1; }
            if (p.x > width - 6) { p.x = width - 6; p.vx *= -1; }
            if (p.y < 6) { p.y = 6; p.vy *= -1; }
            if (p.y > height - 6) { p.y = height - 6; p.vy *= -1; }
        }

        // Faint lines between nearby particles (< 140px)
        const maxD2 = 140 * 140;
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[j].x - particles[i].x;
                const dy = particles[j].y - particles[i].y;
                const d2 = dx * dx + dy * dy;
                if (d2 < maxD2) {
                    const alpha = (1 - Math.sqrt(d2) / 140) * 0.14;
                    ctx.strokeStyle = `rgba(234, 88, 12, ${alpha.toFixed(3)})`;
                    ctx.lineWidth = 0.8;
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }

        // Render particles
        particles.forEach(p => {
            const pulseR = p.r + Math.sin(time * 0.06 + p.phase) * 0.7;
            ctx.save();
            ctx.globalAlpha = 0.58;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(1, pulseR), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });
    }

    function drawBursts() {
        for (let i = bursts.length - 1; i >= 0; i--) {
            const b = bursts[i];
            b.radius += b.speed;
            const progress = b.radius / b.maxRadius;
            if (progress >= 1) {
                bursts.splice(i, 1);
                continue;
            }
            const fade = b.alpha * (1 - progress);
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.strokeStyle = b.color;
            ctx.fillStyle = b.color;
            ctx.globalAlpha = Math.max(0, fade);
            ctx.lineWidth = 1.5;

            if (b.mode === 'ring') {
                ctx.beginPath();
                ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(0, 0, b.radius * 0.62, 0, Math.PI * 2);
                ctx.stroke();
            } else if (b.mode === 'polygon') {
                ctx.rotate(b.angle + progress * 0.9);
                ctx.beginPath();
                for (let k = 0; k < b.sides; k++) {
                    const a = (k * Math.PI * 2) / b.sides;
                    const px = Math.cos(a) * b.radius;
                    const py = Math.sin(a) * b.radius;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
            } else if (b.mode === 'spiral') {
                ctx.rotate(b.angle);
                ctx.beginPath();
                const turns = 2.6;
                const steps = 48;
                for (let k = 0; k <= steps; k++) {
                    const t = k / steps;
                    const ang = t * Math.PI * 2 * turns;
                    const rr = t * b.radius;
                    const px = Math.cos(ang) * rr;
                    const py = Math.sin(ang) * rr;
                    if (k === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.stroke();
            } else if (b.mode === 'starburst') {
                ctx.rotate(b.angle);
                for (let k = 0; k < 10; k++) {
                    const a = (k * Math.PI * 2) / 10;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * b.radius * 0.3, Math.sin(a) * b.radius * 0.3);
                    ctx.lineTo(Math.cos(a) * b.radius, Math.sin(a) * b.radius);
                    ctx.stroke();
                }
            } else if (b.mode === 'bloom') {
                ctx.rotate(b.angle + progress * 0.5);
                for (let k = 0; k < 6; k++) {
                    const a = (k * Math.PI) / 3;
                    ctx.beginPath();
                    ctx.ellipse(
                        Math.cos(a) * b.radius * 0.5,
                        Math.sin(a) * b.radius * 0.5,
                        b.radius * 0.45,
                        b.radius * 0.18,
                        a,
                        0,
                        Math.PI * 2
                    );
                    ctx.stroke();
                }
            } else if (b.mode === 'shockwave') {
                ctx.lineWidth = Math.max(0.8, 4 * (1 - progress));
                ctx.beginPath();
                ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(0, 0, b.radius * 0.78, 0, Math.PI * 2);
                ctx.stroke();
            } else if (b.mode === 'orbit') {
                ctx.beginPath();
                ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
                ctx.stroke();
                for (let k = 0; k < 7; k++) {
                    const a = b.angle + progress * 2.2 + (k * Math.PI * 2) / 7;
                    ctx.beginPath();
                    ctx.arc(Math.cos(a) * b.radius, Math.sin(a) * b.radius, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (b.mode === 'lattice') {
                const half = b.radius * 0.75;
                ctx.save();
                ctx.rotate(b.angle + progress * 0.8);
                ctx.strokeRect(-half, -half, half * 2, half * 2);
                ctx.restore();
                ctx.save();
                ctx.rotate(-b.angle - progress * 0.8);
                const inner = half * 0.65;
                ctx.strokeRect(-inner, -inner, inner * 2, inner * 2);
                ctx.restore();
            }
            ctx.restore();
        }
    }

    function toHeroCoords(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
        return { x, y };
    }

    window.addEventListener('mousemove', (e) => {
        const pt = toHeroCoords(e.clientX, e.clientY);
        if (!pt) {
            pointer.active = false;
            return;
        }
        pointer.x = pt.x;
        pointer.y = pt.y;
        pointer.active = true;
        const now = performance.now();
        if (now - lastMoveRippleAt > 65 && Math.random() < 0.25) {
            lastMoveRippleAt = now;
            spawnBurst(pt.x, pt.y, false);
        }
    });

    window.addEventListener('mouseleave', () => {
        pointer.active = false;
    });

    window.addEventListener('mousedown', (e) => {
        const pt = toHeroCoords(e.clientX, e.clientY);
        if (!pt) return;
        spawnBurst(pt.x, pt.y, true);
        triggerClickCascade(pt.x, pt.y);
    });

    window.addEventListener('resize', resize);

    function loop() {
        time += 1;
        ctx.clearRect(0, 0, width, height);
        drawWaveRibbons();
        drawHexagons();
        drawSynapses();
        drawParticles();
        drawBursts();
        requestAnimationFrame(loop);
    }

    resize();
    if (!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        requestAnimationFrame(loop);
    } else {
        drawWaveRibbons();
        drawHexagons();
    }
})();
