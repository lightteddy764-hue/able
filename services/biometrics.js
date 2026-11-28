/**
 * ABLE Biometric & Environmental Intelligence Engine
 * Computes Mind-Body Score, detects stress spikes, fuses weather/AQI data,
 * and generates non-diagnostic wellness recommendations.
 */

function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
}

function classifyAqi(aqi) {
    if (aqi == null || isNaN(aqi)) return '';
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Sensitive Groups';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
}

function scoreSleep(sleep = {}) {
    if (typeof sleep.qualityScore === 'number' && !isNaN(sleep.qualityScore)) {
        return clamp(Math.round(sleep.qualityScore), 0, 100);
    }
    const mins = Number(sleep.durationMins);
    if (!mins || isNaN(mins)) return 70;
    const durationScore = clamp((mins / 450) * 85, 20, 92);
    const deepBonus = sleep.deepMins ? clamp((sleep.deepMins / 90) * 8, 0, 8) : 4;
    return clamp(Math.round(durationScore + deepBonus), 0, 100);
}

function classifySleepLabel(score) {
    if (score >= 82) return 'Restorative';
    if (score >= 65) return 'Fair';
    return 'Light / Interrupted';
}

function computeMindBodyMetrics({ tier1 = {}, tier2 = {}, environment = {}, dailyStepGoal = 8000, waterGoalMl = 2500 }) {
    const hr = tier1.heartRate || {};
    const hrvMs = typeof tier1.hrvMs === 'number' ? tier1.hrvMs : null;
    const restingHr = typeof hr.resting === 'number' ? hr.resting : null;
    const currentHr = typeof hr.current === 'number' ? hr.current : restingHr;
    const steps = Number(tier1.steps) || 0;
    const sleepScore = scoreSleep(tier1.sleep);

    let recoveryScore = 72;
    if (hrvMs !== null) {
        recoveryScore = clamp(Math.round(25 + hrvMs), 15, 100);
    }
    if (restingHr !== null) {
        if (restingHr > 85) recoveryScore = clamp(recoveryScore - 15, 10, 100);
        else if (restingHr < 62) recoveryScore = clamp(recoveryScore + 6, 10, 100);
    }

    const goal = Math.max(1000, Number(dailyStepGoal) || 8000);
    const activityScore = clamp(Math.round((steps / goal) * 100), 10, 100);

    let mindBodyScore = Math.round(recoveryScore * 0.40 + sleepScore * 0.35 + activityScore * 0.25);

    if (typeof environment.aqi === 'number' && environment.aqi > 180) {
        mindBodyScore = clamp(mindBodyScore - 4, 0, 100);
    }

    let stressScore = 0;
    if (hrvMs !== null && hrvMs < 30) stressScore += 2;
    else if (hrvMs !== null && hrvMs < 42) stressScore += 1;

    if (currentHr !== null && restingHr !== null && (currentHr - restingHr) >= 22 && (tier1.activeMinutes || 0) < 15) {
        stressScore += 2;
    } else if (currentHr !== null && currentHr >= 98 && steps < 3000) {
        stressScore += 1;
    }

    if (sleepScore < 58) stressScore += 1;

    let stressLevel = 'low';
    if (stressScore >= 4) stressLevel = 'high';
    else if (stressScore === 3) stressLevel = 'elevated';
    else if (stressScore >= 1) stressLevel = 'moderate';

    const stressSpikeDetected = stressLevel === 'high' || stressLevel === 'elevated';
    const recommendations = [];

    if (stressSpikeDetected) {
        recommendations.push({
            id: 'stress-reset',
            category: 'Stress Management',
            priority: 'high',
            title: 'Elevated stress signal detected',
            actionText: `HRV is ${hrvMs ?? '--'} ms with elevated pulse. Take a 2-minute 4-7-8 breathing reset now.`,
            actionUrl: 'body-mind.html',
            icon: '🌬️'
        });
    }

    if (sleepScore < 68) {
        const hrs = tier1.sleep?.durationMins ? (tier1.sleep.durationMins / 60).toFixed(1) : 'short';
        recommendations.push({
            id: 'sleep-recovery',
            category: 'Sleep Recovery',
            priority: 'high',
            title: `Light recovery after ${hrs}h sleep`,
            actionText: 'Switch to gentle yoga or a 10-min Sleep & Calm soundscape instead of high-intensity workouts today.',
            actionUrl: 'music.html',
            icon: '🌙'
        });
    } else {
        recommendations.push({
            id: 'sleep-good',
            category: 'Morning Readiness',
            priority: 'low',
            title: 'Solid overnight recovery',
            actionText: 'Great window for a brisk 20-minute outdoor walk or focus music session.',
            actionUrl: 'body-mind.html',
            icon: '☀️'
        });
    }

    if (steps < goal * 0.6) {
        const remaining = Math.max(0, goal - steps);
        recommendations.push({
            id: 'walk-goal',
            category: 'Movement',
            priority: 'medium',
            title: `${remaining.toLocaleString()} steps left to your daily goal`,
            actionText: environment.aqi && environment.aqi > 150
                ? 'AQI is elevated outside — take a 15-minute indoor walk or light stretching break.'
                : 'A 15-minute brisk walk boosts HRV recovery and improves evening sleep quality.',
            actionUrl: 'self-care.html',
            icon: '🚶'
        });
    }

    if (typeof environment.aqi === 'number' && environment.aqi > 150) {
        recommendations.push({
            id: 'env-aqi',
            category: 'Environmental Intelligence',
            priority: 'high',
            title: `High Air Pollution (AQI ${environment.aqi})`,
            actionText: 'Outdoor pollution can dip HRV recovery. Prefer indoor breathwork and keep hydration up today.',
            actionUrl: 'body-mind.html',
            icon: '🌫️'
        });
    }
    if (typeof environment.uvIndex === 'number' && environment.uvIndex >= 7) {
        recommendations.push({
            id: 'env-uv',
            category: 'Environmental Intelligence',
            priority: 'low',
            title: `High UV Index (${environment.uvIndex})`,
            actionText: 'Schedule outdoor runs before 9 AM or after 5 PM and wear sun protection.',
            actionUrl: 'wearables.html',
            icon: '🕶️'
        });
    }
    if (typeof environment.ambientNoiseDb === 'number' && environment.ambientNoiseDb >= 75) {
        recommendations.push({
            id: 'env-noise',
            category: 'Environmental Intelligence',
            priority: 'medium',
            title: `High ambient noise (${environment.ambientNoiseDb} dB)`,
            actionText: 'Sustained noise raises baseline stress. Try 10 minutes of Focus or Nature ambient audio.',
            actionUrl: 'music.html',
            icon: '🎧'
        });
    }

    if (typeof tier2.glucoseMgDl === 'number' && tier2.glucoseMgDl > 160) {
        recommendations.push({
            id: 'tier2-glucose',
            category: 'CGM Partner Insight',
            priority: 'medium',
            title: `Post-meal glucose trend (${tier2.glucoseMgDl} mg/dL via CGM)`,
            actionText: 'A relaxed 10–15 minute walk after meals supports steady energy. Track trends alongside your care routine.',
            actionUrl: 'self-care.html',
            icon: '🩸'
        });
    }
    if (tier2.bloodPressure?.systolic && tier2.bloodPressure.systolic >= 135) {
        recommendations.push({
            id: 'tier2-bp',
            category: 'BP Cuff Partner Insight',
            priority: 'medium',
            title: `Elevated BP cuff reading (${tier2.bloodPressure.systolic}/${tier2.bloodPressure.diastolic || '--'} mmHg)`,
            actionText: 'Pause for 5 minutes of slow paced breathing and log another relaxed cuff check later today.',
            actionUrl: 'body-mind.html',
            icon: '💓'
        });
    }

    const waterMl = Number(tier2.waterMl) || 0;
    if (waterMl < waterGoalMl * 0.5) {
        recommendations.push({
            id: 'water-intake',
            category: 'Hydration',
            priority: 'low',
            title: 'Hydration reminder',
            actionText: `You have logged ${waterMl} ml of your ${waterGoalMl} ml daily water target. Drink a glass now.`,
            actionUrl: 'wearables.html',
            icon: '💧'
        });
    }

    return {
        mindBodyScore: clamp(mindBodyScore, 0, 100),
        stressLevel,
        stressSpikeDetected,
        sleepQualityLabel: classifySleepLabel(sleepScore),
        sleepScore,
        recommendations
    };
}

function mapWeatherCode(code) {
    if (code == null) return 'Clear';
    if (code === 0) return 'Clear Sky';
    if (code <= 3) return 'Partly Cloudy';
    if (code <= 48) return 'Foggy / Hazy';
    if (code <= 67) return 'Rainy';
    if (code <= 77) return 'Snow';
    if (code <= 82) return 'Rain Showers';
    return 'Thunderstorm';
}

async function fetchLiveEnvironment({ lat, lon, city }) {
    const safeLat = typeof lat === 'number' && !isNaN(lat) ? lat : 19.0760;
    const safeLon = typeof lon === 'number' && !isNaN(lon) ? lon : 72.8777;
    const fallback = {
        city: city || 'Mumbai',
        aqi: 92,
        aqiCategory: 'Moderate',
        uvIndex: 5,
        temperatureC: 29,
        humidity: 64,
        barometricPressureHpa: 1011,
        weatherCondition: 'Partly Cloudy'
    };

    try {
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${safeLat}&longitude=${safeLon}&current=temperature_2m,relative_humidity_2m,surface_pressure,uv_index,weather_code`;
        const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${safeLat}&longitude=${safeLon}&current=us_aqi`;

        const [wRes, aRes] = await Promise.all([
            fetch(weatherUrl, { signal: AbortSignal.timeout(3500) }),
            fetch(aqiUrl, { signal: AbortSignal.timeout(3500) })
        ]);

        const wJson = wRes.ok ? await wRes.json() : null;
        const aJson = aRes.ok ? await aRes.json() : null;

        const wCur = wJson?.current || {};
        const aCur = aJson?.current || {};
        const aqi = typeof aCur.us_aqi === 'number' ? Math.round(aCur.us_aqi) : fallback.aqi;

        return {
            city: city || (lat ? 'Local Area' : fallback.city),
            aqi,
            aqiCategory: classifyAqi(aqi),
            uvIndex: typeof wCur.uv_index === 'number' ? Number(wCur.uv_index.toFixed(1)) : fallback.uvIndex,
            temperatureC: typeof wCur.temperature_2m === 'number' ? Number(wCur.temperature_2m.toFixed(1)) : fallback.temperatureC,
            humidity: typeof wCur.relative_humidity_2m === 'number' ? Math.round(wCur.relative_humidity_2m) : fallback.humidity,
            barometricPressureHpa: typeof wCur.surface_pressure === 'number' ? Math.round(wCur.surface_pressure) : fallback.barometricPressureHpa,
            weatherCondition: mapWeatherCode(wCur.weather_code)
        };
    } catch (_) {
        return fallback;
    }
}

module.exports = {
    computeMindBodyMetrics,
    fetchLiveEnvironment,
    classifyAqi,
    scoreSleep
};
