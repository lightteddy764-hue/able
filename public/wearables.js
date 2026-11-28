(function() {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = 'login.html'; return; }

    let selectedProvider = 'able_watch';

    function authHeaders() {
        return { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
    }

    function showToast(msg, isError) {
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;bottom:2rem;right:2rem;padding:0.75rem 1.25rem;border-radius:10px;font-size:0.85rem;font-weight:600;z-index:9999;color:white;background:' + (isError ? '#EF4444' : '#111827');
        toast.textContent = msg;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3200);
    }

    function esc(s) {
        return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function loadWearableHub() {
        try {
            const [statusRes, trendsRes] = await Promise.all([
                fetch('/api/wearable/status', { headers: { 'Authorization': 'Bearer ' + token } }),
                fetch('/api/wearable/trends?days=7', { headers: { 'Authorization': 'Bearer ' + token } })
            ]);
            if (statusRes.status === 401) { window.location.href = 'login.html'; return; }
            const statusData = await statusRes.json();
            const trendsData = trendsRes.ok ? await trendsRes.json() : { readings: [] };

            renderStatus(statusData);
            renderTrends(trendsData.readings || []);
        } catch (err) {
            console.error('Wearables load error:', err);
        }
    }

    function renderStatus(data) {
        const w = data.wearable || {};
        const r = data.latestReading;
        const connEl = document.getElementById('connStatusText');
        const disconnectBtn = document.getElementById('disconnectBtn');
        const demoBadge = document.getElementById('demoBadge');
        const promoBanner = document.getElementById('watchPromoBanner');

        if (w.connected) {
            connEl.textContent = '✓ Connected: ' + (w.deviceName || w.primaryProvider);
            connEl.style.color = '#059669';
            disconnectBtn.style.display = 'inline-flex';
        } else {
            connEl.textContent = 'Not Connected';
            connEl.style.color = '#92400E';
            disconnectBtn.style.display = 'none';
        }

        if (data.watchIncluded) {
            promoBanner.style.display = 'none';
        }

        if (!r) return;

        demoBadge.style.display = r.isDemoData ? 'inline-block' : 'none';

        // Ring gauge
        const score = r.computed?.mindBodyScore ?? 0;
        const mbRing = document.getElementById('mbRing');
        const offset = 264 - (264 * (score / 100));
        mbRing.style.strokeDashoffset = offset;
        mbRing.style.stroke = score >= 75 ? '#10B981' : (score >= 55 ? '#F59E0B' : '#EF4444');
        document.getElementById('mbScoreVal').textContent = score;

        const stressLevel = r.computed?.stressLevel || 'low';
        const stressPill = document.getElementById('stressBadge');
        stressPill.textContent = 'Stress: ' + stressLevel.toUpperCase();
        stressPill.className = 'wr-stress-pill ' + stressLevel;

        // Tier 1
        const t1 = r.tier1 || {};
        const hr = t1.heartRate || {};
        document.getElementById('valHr').textContent = (hr.current ?? hr.resting ?? '--') + ' bpm';
        document.getElementById('subHr').textContent = 'Resting: ' + (hr.resting ?? '--') + ' bpm';
        document.getElementById('valHrv').textContent = (t1.hrvMs ?? '--') + ' ms';
        document.getElementById('valSteps').textContent = (t1.steps ?? 0).toLocaleString() + ' steps';
        document.getElementById('subSteps').textContent = `${t1.distanceKm || 0} km · ${t1.caloriesBurned || 0} kcal`;

        const sleepMins = t1.sleep?.durationMins || 0;
        document.getElementById('valSleep').textContent = sleepMins ? (sleepMins / 60).toFixed(1) + ' hrs' : '-- hrs';
        document.getElementById('subSleep').textContent = 'Quality: ' + (r.computed?.sleepQualityLabel || '--');
        if (sleepMins > 0) {
            const deepPct = Math.round(((t1.sleep.deepMins || 0) / sleepMins) * 100);
            const remPct = Math.round(((t1.sleep.remMins || 0) / sleepMins) * 100);
            const lightPct = Math.max(0, 100 - deepPct - remPct);
            document.getElementById('sleepBar').innerHTML =
                `<div class="wr-sleep-deep" style="width:${deepPct}%" title="Deep ${deepPct}%"></div>` +
                `<div class="wr-sleep-rem" style="width:${remPct}%" title="REM ${remPct}%"></div>` +
                `<div class="wr-sleep-light" style="width:${lightPct}%" title="Light ${lightPct}%"></div>`;
        }

        document.getElementById('valSpo2').textContent = (t1.spo2 ?? '--') + '%';
        document.getElementById('subEcg').textContent = 'Rhythm: ' + (t1.ecgStatus || 'not_measured').replace('_', ' ');

        // Tier 2
        const t2 = r.tier2 || {};
        document.getElementById('valGlucose').textContent = t2.glucoseMgDl ? t2.glucoseMgDl + ' mg/dL' : '-- mg/dL';
        if (t2.glucoseSource) document.getElementById('subGlucose').textContent = t2.glucoseSource;
        if (t2.bloodPressure?.systolic) {
            document.getElementById('valBp').textContent = `${t2.bloodPressure.systolic}/${t2.bloodPressure.diastolic || '--'} mmHg`;
            if (t2.bloodPressure.source) document.getElementById('subBp').textContent = t2.bloodPressure.source;
        }
        document.getElementById('valWater').textContent = (t2.waterMl || 0) + ' ml';

        // Recommendations
        const recs = r.computed?.recommendations || [];
        const recList = document.getElementById('recList');
        if (recs.length) {
            recList.innerHTML = recs.map(item => `
                <div class="wr-rec-item ${esc(item.priority)}">
                    <div class="wr-rec-icon">${esc(item.icon || '💡')}</div>
                    <div class="wr-rec-body">
                        <h4>${esc(item.title)}</h4>
                        <p>${esc(item.actionText)}</p>
                    </div>
                    <a class="wr-rec-link" href="${esc(item.actionUrl || 'body-mind.html')}">Open →</a>
                </div>
            `).join('');
        }

        // Environment
        const env = r.environment || {};
        document.getElementById('envCityBadge').textContent = env.city ? `${env.city} · Live` : 'Live Context';
        document.getElementById('envAqi').textContent = env.aqi != null ? `${env.aqi} (${env.aqiCategory || ''})` : '--';
        document.getElementById('envTemp').textContent = env.temperatureC != null ? `${env.temperatureC}°C · ${env.weatherCondition || ''}` : '--';
        document.getElementById('envUv').textContent = env.uvIndex != null ? env.uvIndex : '--';
        document.getElementById('envPressure').textContent = env.barometricPressureHpa != null ? `${env.barometricPressureHpa} hPa` : '--';
        document.getElementById('envHumidity').textContent = env.humidity != null ? `${env.humidity}%` : '--';
        document.getElementById('envNoise').textContent = env.ambientNoiseDb != null ? `${env.ambientNoiseDb} dB` : 'Quiet';

        if (r.sessionSnapshot?.beforeHr) {
            const s = r.sessionSnapshot;
            const hrDiff = s.beforeHr - s.afterHr;
            document.getElementById('ssResult').textContent = `Last session (${s.sessionType}): HR ${s.beforeHr} → ${s.afterHr} bpm (${hrDiff >= 0 ? '-' + hrDiff : '+' + Math.abs(hrDiff)} bpm)`;
        }
    }

    function renderTrends(readings) {
        const svg = document.getElementById('trendsSvg');
        const summary = document.getElementById('trendsSummary');
        if (!readings.length) {
            svg.innerHTML = '<text x="280" y="95" text-anchor="middle" fill="#9CA3AF" font-size="13">No wearable readings yet — click "Load 7-Day Demo Watch" above</text>';
            return;
        }
        const slice = readings.slice(-7);
        const w = 520, h = 130, padX = 40, padY = 20;
        const stepX = slice.length > 1 ? (w - padX * 2) / (slice.length - 1) : 0;

        const mbPts = [];
        const hrvPts = [];
        let labels = '';
        slice.forEach((r, idx) => {
            const x = padX + idx * stepX;
            const mb = r.computed?.mindBodyScore ?? 70;
            const hrv = Math.min(100, r.tier1?.hrvMs ?? 45);
            const yMb = padY + (h - (mb / 100) * h);
            const yHrv = padY + (h - (hrv / 100) * h);
            mbPts.push(`${x},${yMb}`);
            hrvPts.push(`${x},${yHrv}`);
            const dStr = new Date(r.recordedAt).toLocaleDateString('en-US', { weekday: 'short' });
            labels += `<text x="${x}" y="170" text-anchor="middle" font-size="10" fill="#6B7280">${dStr}</text>`;
            labels += `<circle cx="${x}" cy="${yMb}" r="4" fill="#E67E22" stroke="#fff" stroke-width="1.5"/>`;
            labels += `<circle cx="${x}" cy="${yHrv}" r="3.5" fill="#10B981" stroke="#fff" stroke-width="1.5"/>`;
        });

        svg.innerHTML = `
            <line x1="30" y1="${padY + h}" x2="530" y2="${padY + h}" stroke="#E5E7EB" />
            <polyline points="${mbPts.join(' ')}" fill="none" stroke="#E67E22" stroke-width="2.5" stroke-linecap="round"/>
            <polyline points="${hrvPts.join(' ')}" fill="none" stroke="#10B981" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>
            ${labels}
            <text x="40" y="14" font-size="10" font-weight="700" fill="#E67E22">● Mind-Body Score</text>
            <text x="165" y="14" font-size="10" font-weight="700" fill="#10B981">● HRV (ms)</text>
        `;
        const avgMb = Math.round(slice.reduce((s, r) => s + (r.computed?.mindBodyScore || 70), 0) / slice.length);
        summary.textContent = `${slice.length}-day average Mind-Body Score: ${avgMb}/100.`;
    }

    window.seedDemo = async function(scenario) {
        try {
            const res = await fetch('/api/wearable/demo-seed', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ scenario: scenario === 'stress_spike' ? 'stress_spike' : 'stress_recovery' })
            });
            const data = await res.json();
            if (!res.ok) return showToast(data.error || 'Failed to seed demo data', true);
            showToast(scenario === 'stress_spike' ? '⚡ Simulated stress spike synced!' : '✓ 7-day sample watch data loaded');
            loadWearableHub();
        } catch (err) {
            showToast('Network error', true);
        }
    };

    window.logWater = async function(addMl) {
        try {
            const res = await fetch('/api/wearable/water', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ addMl })
            });
            if (!res.ok) return showToast('Could not log water', true);
            showToast(`💧 Added ${addMl} ml water`);
            loadWearableHub();
        } catch (_) {
            showToast('Network error', true);
        }
    };

    window.saveSessionSnapshot = async function() {
        const body = {
            sessionType: document.getElementById('ssType').value,
            durationMins: Number(document.getElementById('ssMins').value),
            beforeHr: Number(document.getElementById('ssBeforeHr').value),
            afterHr: Number(document.getElementById('ssAfterHr').value),
            beforeHrv: Number(document.getElementById('ssBeforeHrv').value),
            afterHrv: Number(document.getElementById('ssAfterHrv').value)
        };
        try {
            const res = await fetch('/api/wearable/session-snapshot', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) return showToast(data.error || 'Save failed', true);
            showToast(`✓ Recorded: HR changed by ${-data.hrDelta} bpm`);
            loadWearableHub();
        } catch (_) {
            showToast('Network error', true);
        }
    };

    window.selectProvider = function(el) {
        document.querySelectorAll('.wr-provider-card').forEach(c => c.classList.remove('selected'));
        el.classList.add('selected');
        selectedProvider = el.dataset.provider;
    };

    window.connectSelectedProvider = async function() {
        const consent = document.getElementById('consentCheck').checked;
        if (!consent) return showToast('Please check the consent box first', true);
        const label = document.querySelector(`.wr-provider-card[data-provider="${selectedProvider}"] h4`)?.textContent || selectedProvider;
        try {
            const res = await fetch('/api/wearable/connect', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify({ provider: selectedProvider, deviceName: label, consentAccepted: true })
            });
            const data = await res.json();
            if (!res.ok) return showToast(data.error || 'Connection failed', true);
            showToast(`✓ Connected ${label}`);
            loadWearableHub();
        } catch (_) {
            showToast('Network error', true);
        }
    };

    window.disconnectDevice = async function() {
        if (!confirm('Disconnect your wearable and delete synced biometric history?')) return;
        try {
            const res = await fetch('/api/wearable/disconnect?purgeData=true', {
                method: 'DELETE',
                headers: { 'Authorization': 'Bearer ' + token }
            });
            if (!res.ok) return showToast('Disconnect failed', true);
            showToast('Device disconnected & biometric history deleted');
            location.reload();
        } catch (_) {
            showToast('Network error', true);
        }
    };

    window.openManualSyncModal = () => { document.getElementById('syncModal').style.display = 'flex'; };
    window.closeManualSyncModal = () => { document.getElementById('syncModal').style.display = 'none'; };

    window.submitManualSync = async function() {
        const steps = Number(document.getElementById('mSteps').value) || 0;
        const payload = {
            provider: selectedProvider,
            city: document.getElementById('mCity').value.trim() || 'Mumbai',
            tier1: {
                heartRate: {
                    current: Number(document.getElementById('mChr').value) || 74,
                    resting: Number(document.getElementById('mRhr').value) || 66
                },
                hrvMs: Number(document.getElementById('mHrv').value) || 50,
                steps,
                distanceKm: Number((steps * 0.00075).toFixed(1)),
                caloriesBurned: Math.round(steps * 0.042),
                sleep: { durationMins: Number(document.getElementById('mSleep').value) || 420 },
                spo2: Number(document.getElementById('mSpo2').value) || 98
            },
            tier2: {}
        };
        const glu = Number(document.getElementById('mGlucose').value);
        if (glu) { payload.tier2.glucoseMgDl = glu; payload.tier2.glucoseSource = 'Connected CGM'; }
        const sys = Number(document.getElementById('mSys').value);
        const dia = Number(document.getElementById('mDia').value);
        if (sys && dia) { payload.tier2.bloodPressure = { systolic: sys, diastolic: dia, source: 'Bluetooth BP Cuff' }; }

        try {
            const res = await fetch('/api/wearable/sync', {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!res.ok) return showToast(data.error || 'Sync failed', true);
            closeManualSyncModal();
            showToast('✓ Biometrics synced & Mind-Body Score updated');
            loadWearableHub();
        } catch (_) {
            showToast('Network error', true);
        }
    };

    loadWearableHub();
})();
