const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const { computeMindBodyMetrics, classifyAqi } = require('../services/biometrics');

test('Biometrics engine: stress spike, Tier 2 partner nudges, and high AQI', () => {
    assert.equal(classifyAqi(35), 'Good');
    assert.equal(classifyAqi(180), 'Unhealthy');

    const result = computeMindBodyMetrics({
        tier1: {
            heartRate: { current: 102, resting: 68 },
            hrvMs: 24,
            sleep: { durationMins: 320, deepMins: 40 },
            steps: 2400,
            activeMinutes: 5
        },
        tier2: {
            glucoseMgDl: 175,
            bloodPressure: { systolic: 142, diastolic: 88 },
            waterMl: 500
        },
        environment: { aqi: 185, uvIndex: 8, ambientNoiseDb: 78 },
        dailyStepGoal: 8000,
        waterGoalMl: 2500
    });

    assert.equal(result.stressSpikeDetected, true);
    assert.equal(result.stressLevel, 'high');
    assert.ok(result.mindBodyScore >= 0 && result.mindBodyScore <= 100);

    const ids = new Set(result.recommendations.map(r => r.id));
    assert.ok(ids.has('stress-reset'));
    assert.ok(ids.has('sleep-recovery'));
    assert.ok(ids.has('env-aqi'));
    assert.ok(ids.has('env-uv'));
    assert.ok(ids.has('env-noise'));
    assert.ok(ids.has('tier2-glucose'));
    assert.ok(ids.has('tier2-bp'));
    assert.ok(ids.has('water-intake'));
});

test('End-to-end API integration: health, wearable lifecycle, dashboard, and subscription + watch order', async (t) => {
    require('dotenv').config();
    const app = require('../server');
    const User = require('../models/User');
    const WearableReading = require('../models/WearableReading');
    const WatchOrder = require('../models/WatchOrder');

    // Wait briefly for mongoose connection from server.js if still connecting
    if (mongoose.connection.readyState === 2) {
        await new Promise((resolve) => mongoose.connection.once('connected', resolve));
    }

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    let createdUserId = null;
    const testEmail = `able_test_${Date.now()}@example.com`;

    t.after(async () => {
        if (createdUserId) {
            await Promise.all([
                WearableReading.deleteMany({ userId: createdUserId }),
                WatchOrder.deleteMany({ userId: createdUserId }),
                User.findByIdAndDelete(createdUserId)
            ]);
        }
        await new Promise((resolve) => server.close(resolve));
        await mongoose.disconnect();
    });

    async function api(path, opts = {}) {
        const res = await fetch(`${baseUrl}${path}`, {
            ...opts,
            headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }
        });
        const json = await res.json();
        return { status: res.status, json };
    }

    // 1. Health endpoint
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);

    // 2. Public plans
    const plansRes = await api('/api/subscription/plans');
    assert.equal(plansRes.status, 200);
    assert.equal(plansRes.json.plans.length, 3);
    assert.equal(plansRes.json.plans.find(p => p.id === 'annual_watch').watchIncluded, true);

    // 3. Chat validation
    const badChat = await api('/api/chat', { method: 'POST', body: JSON.stringify({ message: '' }) });
    assert.equal(badChat.status, 400);

    // 4. Signup
    const signup = await api('/api/signup', {
        method: 'POST',
        body: JSON.stringify({ name: 'Test User', email: testEmail, password: 'TestPassword1!' })
    });
    assert.equal(signup.status, 201);
    const token = signup.json.token;
    createdUserId = signup.json.user.id;
    const auth = { Authorization: `Bearer ${token}` };

    // 5. Connect wearable
    const conn = await api('/api/wearable/connect', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ provider: 'able_watch', deviceName: 'ABLE Test Watch', consentAccepted: true })
    });
    assert.equal(conn.status, 200);
    assert.equal(conn.json.wearable.connected, true);

    // 6. Sync biometric reading
    const syncRes = await api('/api/wearable/sync', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({
            provider: 'able_watch',
            tier1: { heartRate: { current: 74, resting: 65 }, hrvMs: 54, steps: 6200, sleep: { durationMins: 430 }, spo2: 98 },
            environment: { city: 'Mumbai', aqi: 95, temperatureC: 29, humidity: 60, uvIndex: 4, barometricPressureHpa: 1012 }
        })
    });
    assert.equal(syncRes.status, 201);
    assert.ok(syncRes.json.reading.computed.mindBodyScore > 0);

    // 7. Water log & session snapshot
    const waterRes = await api('/api/wearable/water', { method: 'POST', headers: auth, body: JSON.stringify({ addMl: 350 }) });
    assert.equal(waterRes.status, 200);
    assert.equal(waterRes.json.reading.tier2.waterMl, 350);

    const snapRes = await api('/api/wearable/session-snapshot', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ sessionType: 'Box Breathing', durationMins: 5, beforeHr: 84, afterHr: 70, beforeHrv: 40, afterHrv: 52 })
    });
    assert.equal(snapRes.status, 200);
    assert.equal(snapRes.json.hrDelta, 14);

    // 8. Demo seed + trends
    const demoRes = await api('/api/wearable/demo-seed', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ scenario: 'stress_spike' })
    });
    assert.equal(demoRes.status, 201);
    assert.equal(demoRes.json.count, 7);

    const trendsRes = await api('/api/wearable/trends?days=7', { headers: auth });
    assert.equal(trendsRes.status, 200);
    assert.ok(trendsRes.json.readings.length >= 7);

    // 9. Subscription validation & activation with Free Watch order
    const badUpgrade = await api('/api/subscription/activate', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ planId: 'annual_watch' })
    });
    assert.equal(badUpgrade.status, 400);

    const upgrade = await api('/api/subscription/activate', {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({
            planId: 'annual_watch',
            strapColor: 'Warm Sand',
            shippingAddress: {
                fullName: 'Test User',
                phone: '9876543210',
                line1: '101 Marine Drive',
                city: 'Mumbai',
                state: 'Maharashtra',
                postalCode: '400001'
            }
        })
    });
    assert.equal(upgrade.status, 200);
    assert.equal(upgrade.json.plan, 'premium');
    assert.equal(upgrade.json.subscription.watchIncluded, true);
    assert.equal(upgrade.json.watchOrder.strapColor, 'Warm Sand');

    // 10. Dashboard reflects wearable & stats
    const dash = await api('/api/dashboard', { headers: auth });
    assert.equal(dash.status, 200);
    assert.equal(dash.json.wearableSummary.connected, true);
    assert.ok(dash.json.communityStats);

    // 11. Disconnect & purge biometric data
    const disc = await api('/api/wearable/disconnect?purgeData=true', { method: 'DELETE', headers: auth });
    assert.equal(disc.status, 200);
    assert.equal(disc.json.purged, true);

    const afterStatus = await api('/api/wearable/status', { headers: auth });
    assert.equal(afterStatus.status, 200);
    assert.equal(afterStatus.json.wearable.connected, false);
    assert.equal(afterStatus.json.totalReadings, 0);

    // 12. 404 JSON fallback
    const notFound = await api('/api/does-not-exist-xyz');
    assert.equal(notFound.status, 404);
});
