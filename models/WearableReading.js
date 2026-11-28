const mongoose = require('mongoose');

const wearableReadingSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: {
        type: String,
        enum: [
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
        ],
        default: 'able_watch'
    },
    isDemoData: { type: Boolean, default: false },
    recordedAt: { type: Date, default: Date.now, index: true },

    // Tier 1: Watch-native biometrics
    tier1: {
        heartRate: {
            current: { type: Number },
            resting: { type: Number },
            min: { type: Number },
            max: { type: Number }
        },
        hrvMs: { type: Number },
        sleep: {
            durationMins: { type: Number },
            deepMins: { type: Number },
            lightMins: { type: Number },
            remMins: { type: Number },
            qualityScore: { type: Number }
        },
        steps: { type: Number, default: 0 },
        distanceKm: { type: Number, default: 0 },
        caloriesBurned: { type: Number, default: 0 },
        activeMinutes: { type: Number, default: 0 },
        spo2: { type: Number },
        ecgStatus: {
            type: String,
            enum: ['normal_sinus', 'inconclusive', 'irregular_notice', 'not_measured'],
            default: 'not_measured'
        }
    },

    // Tier 2: Specialist connected devices (CGM, Bluetooth BP cuff, smart bottle)
    tier2: {
        glucoseMgDl: { type: Number },
        glucoseSource: { type: String, default: '' },
        bloodPressure: {
            systolic: { type: Number },
            diastolic: { type: Number },
            source: { type: String, default: '' }
        },
        waterMl: { type: Number, default: 0 }
    },

    // Environmental Intelligence layer (Sensors + AQI/Weather APIs)
    environment: {
        city: { type: String, default: '' },
        aqi: { type: Number },
        aqiCategory: { type: String, default: '' },
        uvIndex: { type: Number },
        temperatureC: { type: Number },
        humidity: { type: Number },
        barometricPressureHpa: { type: Number },
        ambientNoiseDb: { type: Number },
        weatherCondition: { type: String, default: '' }
    },

    // Computed ABLE Mind-Body intelligence
    computed: {
        mindBodyScore: { type: Number, min: 0, max: 100 },
        stressLevel: { type: String, enum: ['low', 'moderate', 'elevated', 'high'], default: 'low' },
        stressSpikeDetected: { type: Boolean, default: false },
        sleepQualityLabel: { type: String, default: '' },
        recommendations: [{
            id: { type: String },
            category: { type: String },
            priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
            title: { type: String },
            actionText: { type: String },
            actionUrl: { type: String },
            icon: { type: String }
        }]
    },

    // Before / After activity session biometric comparison
    sessionSnapshot: {
        sessionType: { type: String },
        durationMins: { type: Number },
        beforeHr: { type: Number },
        afterHr: { type: Number },
        beforeHrv: { type: Number },
        afterHrv: { type: Number }
    }
}, { timestamps: true });

wearableReadingSchema.index({ userId: 1, recordedAt: -1 });

module.exports = mongoose.model('WearableReading', wearableReadingSchema);
