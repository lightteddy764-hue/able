const express = require('express');
const crypto = require('crypto');
const WearableReading = require('../models/WearableReading');
const { computeMindBodyMetrics, fetchLiveEnvironment, classifyAqi } = require('../services/biometrics');

const ALLOWED_PROVIDERS = [
    'able_watch',
    'apple_healthkit',
    'health_connect',
    'fitbit',
    'garmin',
    'terra',
    'abbott_libre',
    'dexcom',
    'omron_bp',
    'withings_bp',
    'manual'
];

function createWearableRouter({ authMiddleware, User }) {
    const router = express.Router();

    // GET current wearable connection + latest biometric intelligence
    router.get('/status', authMiddleware, async (req, res) => {
        try {
            const [user, latestReading, totalReadings] = await Promise.all([
                User.findById(req.user.id).select('wearable plan subscription').lean(),
                WearableReading.findOne({ userId: req.user.id }).sort({ recordedAt: -1 }).lean(),
                WearableReading.countDocuments({ userId: req.user.id })
            ]);
            if (!user) return res.status(404).json({ error: 'User not found' });

            res.json({
                wearable: user.wearable || { connected: false },
                latestReading: latestReading || null,
                totalReadings,
                plan: user.plan || 'free',
                watchIncluded: Boolean(user.subscription?.watchIncluded)
            });
        } catch (err) {
            console.error('Wearable status error:', err);
            res.status(500).json({ error: 'Failed to load wearable status' });
        }
    });

    // POST connect a wearable or Tier 2 partner device (with explicit privacy consent)
    router.post('/connect', authMiddleware, async (req, res) => {
        try {
            const { provider, deviceName, partnerDevices, permissions, consentAccepted, dailyStepGoal, waterGoalMl } = req.body;
            if (!provider || !ALLOWED_PROVIDERS.includes(provider)) {
                return res.status(400).json({ error: 'Unsupported wearable provider' });
            }
            if (consentAccepted === false) {
                return res.status(400).json({ error: 'Explicit biometric sync consent is required' });
            }

            const safePartners = Array.isArray(partnerDevices)
                ? partnerDevices.filter(p => ALLOWED_PROVIDERS.includes(p))
                : undefined;

            const updates = {
                'wearable.connected': true,
                'wearable.primaryProvider': provider,
                'wearable.deviceName': (deviceName || provider.replace('_', ' ')).toString().slice(0, 80),
                'wearable.consentAcceptedAt': new Date()
            };
            if (safePartners !== undefined) updates['wearable.partnerDevices'] = safePartners;
            if (permissions && typeof permissions === 'object') {
                ['heartRate', 'hrv', 'sleep', 'steps', 'spo2', 'environment'].forEach(k => {
                    if (typeof permissions[k] === 'boolean') updates[`wearable.permissions.${k}`] = permissions[k];
                });
            }
            if (dailyStepGoal) updates['wearable.dailyStepGoal'] = Math.max(1000, Math.min(50000, Number(dailyStepGoal)));
            if (waterGoalMl) updates['wearable.waterGoalMl'] = Math.max(500, Math.min(8000, Number(waterGoalMl)));

            const user = await User.findByIdAndUpdate(
                req.user.id,
                {
                    $set: updates,
                    $push: {
                        recentActivity: {
                            $each: [{ type: 'wearable', title: `Connected ${updates['wearable.deviceName']}`, icon: '⌚', page: 'wearables' }],
                            $slice: -30
                        }
                    }
                },
                { new: true }
            ).select('wearable');

            res.json({ message: 'Device connected', wearable: user.wearable });
        } catch (err) {
            console.error('Wearable connect error:', err);
            res.status(500).json({ error: 'Failed to connect device' });
        }
    });

    // DELETE disconnect device (with optional ?purgeData=true for GDPR/DPDP compliance)
    router.delete('/disconnect', authMiddleware, async (req, res) => {
        try {
            const purgeData = req.query.purgeData === 'true';
            await User.findByIdAndUpdate(req.user.id, {
                $set: {
                    'wearable.connected': false,
                    'wearable.primaryProvider': '',
                    'wearable.deviceName': '',
                    'wearable.partnerDevices': []
                }
            });
            if (purgeData) {
                await WearableReading.deleteMany({ userId: req.user.id });
            }
            res.json({ message: purgeData ? 'Device disconnected and biometric data deleted' : 'Device disconnected', purged: purgeData });
        } catch (err) {
            console.error('Wearable disconnect error:', err);
            res.status(500).json({ error: 'Failed to disconnect device' });
        }
    });

    // POST ingest normalized biometric + environmental reading
    router.post('/sync', authMiddleware, async (req, res) => {
        try {
            const { provider = 'able_watch', tier1 = {}, tier2 = {}, environment = {}, lat, lon, city, isDemoData = false } = req.body;
            if (!ALLOWED_PROVIDERS.includes(provider)) {
                return res.status(400).json({ error: 'Invalid provider' });
            }

            const user = await User.findById(req.user.id).select('wearable').lean();
            if (!user) return res.status(404).json({ error: 'User not found' });

            // Enrich missing environmental metrics from Open-Meteo
            const needsEnvFetch = environment.aqi === undefined || environment.temperatureC === undefined;
            const liveEnv = needsEnvFetch ? await fetchLiveEnvironment({ lat, lon, city: environment.city || city }) : {};
            const mergedEnv = {
                ...liveEnv,
                ...environment,
                aqiCategory: environment.aqiCategory || classifyAqi(environment.aqi ?? liveEnv.aqi)
            };

            const computed = computeMindBodyMetrics({
                tier1,
                tier2,
                environment: mergedEnv,
                dailyStepGoal: user.wearable?.dailyStepGoal || 8000,
                waterGoalMl: user.wearable?.waterGoalMl || 2500
            });

            const reading = await WearableReading.create({
                userId: req.user.id,
                provider,
                isDemoData: Boolean(isDemoData),
                recordedAt: req.body.recordedAt ? new Date(req.body.recordedAt) : new Date(),
                tier1,
                tier2,
                environment: mergedEnv,
                computed
            });

            await User.findByIdAndUpdate(req.user.id, {
                $set: {
                    'wearable.connected': true,
                    'wearable.primaryProvider': user.wearable?.primaryProvider || provider,
                    'wearable.lastSyncAt': new Date()
                }
            });

            res.status(201).json({ message: 'Biometric snapshot synced', reading });
        } catch (err) {
            console.error('Wearable sync error:', err);
            res.status(500).json({ error: 'Failed to sync biometric data' });
        }
    });

    // POST log hydration (water intake)
    router.post('/water', authMiddleware, async (req, res) => {
        try {
            const addMl = Number(req.body.addMl);
            if (!addMl || isNaN(addMl) || addMl < 50 || addMl > 3000) {
                return res.status(400).json({ error: 'Water amount must be between 50 and 3000 ml' });
            }
            const user = await User.findById(req.user.id).select('wearable').lean();
            let latest = await WearableReading.findOne({ userId: req.user.id }).sort({ recordedAt: -1 });
            if (!latest) {
                const env = await fetchLiveEnvironment({});
                const tier2 = { waterMl: addMl };
                const computed = computeMindBodyMetrics({ tier1: {}, tier2, environment: env, dailyStepGoal: user?.wearable?.dailyStepGoal, waterGoalMl: user?.wearable?.waterGoalMl });
                latest = await WearableReading.create({ userId: req.user.id, provider: 'manual', tier1: {}, tier2, environment: env, computed });
            } else {
                latest.tier2.waterMl = (latest.tier2.waterMl || 0) + addMl;
                latest.computed = computeMindBodyMetrics({
                    tier1: latest.tier1,
                    tier2: latest.tier2,
                    environment: latest.environment,
                    dailyStepGoal: user?.wearable?.dailyStepGoal,
                    waterGoalMl: user?.wearable?.waterGoalMl
                });
                await latest.save();
            }
            res.json({ message: `Added ${addMl} ml water`, reading: latest });
        } catch (err) {
            console.error('Water log error:', err);
            res.status(500).json({ error: 'Failed to log water intake' });
        }
    });

    // POST Before/After meditation or breathing session biometric comparison
    router.post('/session-snapshot', authMiddleware, async (req, res) => {
        try {
            const { sessionType = '4-7-8 Breathing', durationMins = 5, beforeHr, afterHr, beforeHrv, afterHrv } = req.body;
            if (!beforeHr || !afterHr) {
                return res.status(400).json({ error: 'beforeHr and afterHr are required' });
            }
            const snapshot = {
                sessionType: String(sessionType).slice(0, 60),
                durationMins: Number(durationMins) || 5,
                beforeHr: Number(beforeHr),
                afterHr: Number(afterHr),
                beforeHrv: beforeHrv ? Number(beforeHrv) : undefined,
                afterHrv: afterHrv ? Number(afterHrv) : undefined
            };
            const latest = await WearableReading.findOne({ userId: req.user.id }).sort({ recordedAt: -1 });
            if (latest) {
                latest.sessionSnapshot = snapshot;
                await latest.save();
            } else {
                await WearableReading.create({ userId: req.user.id, provider: 'manual', sessionSnapshot: snapshot });
            }
            const hrDelta = snapshot.beforeHr - snapshot.afterHr;
            const hrvDelta = (snapshot.afterHrv && snapshot.beforeHrv) ? (snapshot.afterHrv - snapshot.beforeHrv) : 0;
            await User.findByIdAndUpdate(req.user.id, {
                $push: {
                    recentActivity: {
                        $each: [{ type: 'session', title: `${snapshot.sessionType}: HR ${hrDelta >= 0 ? '-' + hrDelta : '+' + Math.abs(hrDelta)} bpm`, icon: '🫀', page: 'wearables' }],
                        $slice: -30
                    }
                }
            });
            res.json({ message: 'Session snapshot saved', snapshot, hrDelta, hrvDelta });
        } catch (err) {
            console.error('Session snapshot error:', err);
            res.status(500).json({ error: 'Failed to save session snapshot' });
        }
    });

    // POST generate realistic 7-day sample demo data for investor walkthroughs
    router.post('/demo-seed', authMiddleware, async (req, res) => {
        try {
            const { lat, lon, city, scenario = 'stress_recovery' } = req.body || {};
            const liveEnv = await fetchLiveEnvironment({ lat, lon, city });

            // Remove previous demo-only readings to keep trends clean
            await WearableReading.deleteMany({ userId: req.user.id, isDemoData: true });

            const user = await User.findById(req.user.id).select('wearable').lean();
            const dailyStepGoal = user?.wearable?.dailyStepGoal || 8000;
            const waterGoalMl = user?.wearable?.waterGoalMl || 2500;

            const presets = [
                { daysAgo: 6, rhr: 68, chr: 74, hrv: 46, sleep: 405, deep: 65, rem: 85, steps: 6420, spo2: 98, glucose: 112, bp: [122, 78], water: 1800 },
                { daysAgo: 5, rhr: 67, chr: 72, hrv: 51, sleep: 430, deep: 78, rem: 92, steps: 8150, spo2: 98, glucose: 108, bp: [118, 76], water: 2200 },
                { daysAgo: 4, rhr: 69, chr: 78, hrv: 42, sleep: 365, deep: 52, rem: 74, steps: 5120, spo2: 97, glucose: 134, bp: [126, 82], water: 1500 },
                { daysAgo: 3, rhr: 66, chr: 71, hrv: 55, sleep: 445, deep: 84, rem: 98, steps: 9340, spo2: 99, glucose: 105, bp: [117, 75], water: 2400 },
                { daysAgo: 2, rhr: 65, chr: 70, hrv: 58, sleep: 460, deep: 90, rem: 102, steps: 8890, spo2: 99, glucose: 103, bp: [116, 74], water: 2500 },
                { daysAgo: 1, rhr: 66, chr: 73, hrv: 52, sleep: 420, deep: 72, rem: 88, steps: 7620, spo2: 98, glucose: 115, bp: [120, 78], water: 2100 },
                {
                    daysAgo: 0,
                    rhr: 67,
                    chr: scenario === 'stress_spike' ? 99 : 74,
                    hrv: scenario === 'stress_spike' ? 27 : 54,
                    sleep: scenario === 'stress_spike' ? 335 : 435,
                    deep: scenario === 'stress_spike' ? 42 : 82,
                    rem: scenario === 'stress_spike' ? 68 : 94,
                    steps: scenario === 'stress_spike' ? 2840 : 6840,
                    spo2: 98,
                    glucose: scenario === 'stress_spike' ? 168 : 114,
                    bp: scenario === 'stress_spike' ? [136, 86] : [118, 76],
                    water: 1600
                }
            ];

            const docs = presets.map(p => {
                const dt = new Date();
                dt.setDate(dt.getDate() - p.daysAgo);
                const tier1 = {
                    heartRate: { current: p.chr, resting: p.rhr, min: p.rhr - 6, max: p.chr + 24 },
                    hrvMs: p.hrv,
                    sleep: { durationMins: p.sleep, deepMins: p.deep, lightMins: Math.round(p.sleep * 0.55), remMins: p.rem },
                    steps: p.steps,
                    distanceKm: Number((p.steps * 0.00075).toFixed(1)),
                    caloriesBurned: Math.round(p.steps * 0.042),
                    activeMinutes: Math.round(p.steps / 130),
                    spo2: p.spo2,
                    ecgStatus: 'normal_sinus'
                };
                const tier2 = {
                    glucoseMgDl: p.glucose,
                    glucoseSource: 'Abbott FreeStyle Libre (Demo Partner)',
                    bloodPressure: { systolic: p.bp[0], diastolic: p.bp[1], source: 'Omron Bluetooth Cuff (Demo Partner)' },
                    waterMl: p.water
                };
                const env = { ...liveEnv, ambientNoiseDb: p.daysAgo === 0 && scenario === 'stress_spike' ? 78 : 54 };
                const computed = computeMindBodyMetrics({ tier1, tier2, environment: env, dailyStepGoal, waterGoalMl });
                return {
                    userId: req.user.id,
                    provider: 'able_watch',
                    isDemoData: true,
                    recordedAt: dt,
                    tier1,
                    tier2,
                    environment: env,
                    computed,
                    sessionSnapshot: p.daysAgo === 0 ? {
                        sessionType: 'Box Breathing (5 min)',
                        durationMins: 5,
                        beforeHr: 84,
                        afterHr: 71,
                        beforeHrv: 41,
                        afterHrv: 53
                    } : undefined
                };
            });

            const inserted = await WearableReading.insertMany(docs);
            await User.findByIdAndUpdate(req.user.id, {
                $set: {
                    'wearable.connected': true,
                    'wearable.primaryProvider': 'able_watch',
                    'wearable.deviceName': 'ABLE Pulse Watch v1 (Demo)',
                    'wearable.partnerDevices': ['abbott_libre', 'omron_bp'],
                    'wearable.consentAcceptedAt': new Date(),
                    'wearable.lastSyncAt': new Date()
                }
            });

            res.status(201).json({
                message: 'Sample biometric & environmental history generated for demo',
                count: inserted.length,
                latestReading: inserted[inserted.length - 1]
            });
        } catch (err) {
            console.error('Demo seed error:', err);
            res.status(500).json({ error: 'Failed to generate demo wearable data' });
        }
    });

    // GET 7-day / 30-day biometric + mood correlation trends
    router.get('/trends', authMiddleware, async (req, res) => {
        try {
            const days = Math.min(30, Math.max(3, parseInt(req.query.days, 10) || 7));
            const start = new Date();
            start.setDate(start.getDate() - days);

            const [readings, user] = await Promise.all([
                WearableReading.find({ userId: req.user.id, recordedAt: { $gte: start } }).sort({ recordedAt: 1 }).lean(),
                User.findById(req.user.id).select('moodHistory').lean()
            ]);

            const moodHistory = (user?.moodHistory || []).filter(m => new Date(m.date) >= start);
            res.json({ days, readings, moodHistory });
        } catch (err) {
            console.error('Wearable trends error:', err);
            res.status(500).json({ error: 'Failed to load biometric trends' });
        }
    });

    // POST Terra API Webhook Receiver (fail-closed if webhook secret missing)
    router.post('/webhook/terra', async (req, res) => {
        try {
            const secret = process.env.TERRA_WEBHOOK_SECRET;
            if (!secret && process.env.TERRA_ALLOW_UNSIGNED !== 'true') {
                return res.status(503).json({ error: 'Terra webhook secret not configured on server' });
            }
            if (secret) {
                const sigHeader = req.headers['terra-signature'] || '';
                const expected = crypto.createHmac('sha256', secret).update(JSON.stringify(req.body)).digest('hex');
                if (!sigHeader || !sigHeader.includes(expected)) {
                    return res.status(401).json({ error: 'Invalid Terra webhook signature' });
                }
            }

            const payload = req.body || {};
            const refUserId = payload.user?.reference_id;
            if (!refUserId) return res.status(200).json({ received: true, skipped: 'No reference_id' });

            const entry = Array.isArray(payload.data) ? payload.data[0] : null;
            if (!entry) return res.status(200).json({ received: true, skipped: 'No data entries' });

            const tier1 = {
                heartRate: {
                    resting: entry.heart_rate_data?.summary?.resting_hr_bpm,
                    avg: entry.heart_rate_data?.summary?.avg_hr_bpm,
                    min: entry.heart_rate_data?.summary?.min_hr_bpm,
                    max: entry.heart_rate_data?.summary?.max_hr_bpm
                },
                hrvMs: entry.heart_rate_data?.summary?.avg_hrv_rmssd,
                steps: entry.distance_data?.steps || 0,
                caloriesBurned: entry.calories_data?.total_burned_calories || 0,
                spo2: entry.oxygen_data?.avg_saturation_percentage
            };
            const env = await fetchLiveEnvironment({});
            const computed = computeMindBodyMetrics({ tier1, tier2: {}, environment: env });

            await WearableReading.create({
                userId: refUserId,
                provider: 'terra',
                tier1,
                environment: env,
                computed
            });

            res.status(200).json({ received: true, stored: true });
        } catch (err) {
            console.error('Terra webhook error:', err);
            res.status(500).json({ error: 'Webhook processing error' });
        }
    });

    return router;
}

module.exports = createWearableRouter;
