const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6 },
    phone: { type: String, default: '' },
    bio: { type: String, default: '' },
    avatar: { type: String, default: '' },

    // Personal Info
    gender: { type: String, enum: ['male', 'female', 'non-binary', 'prefer-not-to-say', ''], default: '' },
    dateOfBirth: { type: Date },
    age: { type: Number },
    hobbies: [{ type: String }],
    interests: [{ type: String }],
    
    // Wellness Data
    assessment: {
        completed: { type: Boolean, default: false },
        whodasScore: { type: Number, default: 0 },
        severityLevel: { type: String, enum: ['', 'mild', 'moderate', 'severe'], default: '' },
        whodasAnswers: { type: Object, default: {} },
        completedAt: { type: Date }
    },
    
    // Preferences
    wellnessGoals: [{ type: String }],
    preferredSessionType: { type: String, default: 'video' },
    preferredSchedule: { type: String, default: 'morning' },
    
    // Mood tracking
    moodHistory: [{
        mood: { type: String },
        date: { type: Date, default: Date.now }
    }],
    
    // Settings
    notifications: {
        sessions: { type: Boolean, default: true },
        community: { type: Boolean, default: true },
        wellness: { type: Boolean, default: false },
        storyReactions: { type: Boolean, default: true },
        security: { type: Boolean, default: true },
        marketing: { type: Boolean, default: false }
    },
    privacy: {
        profileVisible: { type: Boolean, default: true },
        anonymousMode: { type: Boolean, default: false },
        twoFactor: { type: Boolean, default: false }
    },
    appearance: {
        darkMode: { type: Boolean, default: false },
        reduceAnimations: { type: Boolean, default: false },
        compactView: { type: Boolean, default: false },
        textSize: { type: String, enum: ['small', 'normal', 'large'], default: 'normal' }
    },
    
    // Subscription
    plan: { type: String, enum: ['free', 'premium', 'enterprise'], default: 'free' },
    planExpiresAt: { type: Date },
    subscription: {
        planId: { type: String, enum: ['free', 'premium_monthly', 'annual_watch'], default: 'free' },
        billingCycle: { type: String, enum: ['none', 'monthly', 'annual'], default: 'none' },
        watchIncluded: { type: Boolean, default: false },
        paymentProvider: { type: String, default: '' },
        lastPaymentId: { type: String, default: '' },
        autoRenew: { type: Boolean, default: false }
    },
    isBlocked: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'deactivated', 'deleted'], default: 'active' },

    // Wearable & Biometric Integration
    wearable: {
        connected: { type: Boolean, default: false },
        primaryProvider: { type: String, default: '' },
        deviceName: { type: String, default: '' },
        partnerDevices: [{ type: String }],
        permissions: {
            heartRate: { type: Boolean, default: true },
            hrv: { type: Boolean, default: true },
            sleep: { type: Boolean, default: true },
            steps: { type: Boolean, default: true },
            spo2: { type: Boolean, default: true },
            environment: { type: Boolean, default: true }
        },
        consentAcceptedAt: { type: Date },
        lastSyncAt: { type: Date },
        dailyStepGoal: { type: Number, default: 8000 },
        waterGoalMl: { type: Number, default: 2500 }
    },
    
    // Activity
    streak: { type: Number, default: 0 },
    lastActive: { type: Date, default: Date.now },
    completedTasks: { type: Number, default: 0 },
    sessionsBooked: { type: Number, default: 0 },
    
    // Recent Activity Log
    recentActivity: [{
        type: { type: String }, // checkin, task, challenge, story, session, profile, mood
        title: { type: String },
        description: { type: String },
        icon: { type: String, default: '📋' },
        page: { type: String }, // self-care, parenting, child-support, etc.
        createdAt: { type: Date, default: Date.now }
    }],

    // Community
    joinedCircles: [{ type: mongoose.Schema.Types.ObjectId, ref: 'FeaturedCircle' }],
    rsvpEvents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'UpcomingEvent' }],
    bookmarkedStories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Story' }],

    // Music Preferences
    musicPreferences: {
        preferredCategory: { type: String, default: 'Sleep Music' },
        customPlaylistUrl: { type: String, default: '' },
        customPlaylistLabel: { type: String, default: '' }
    },

    // Care Hub Progress
    careProgress: {
        selfCareCheckIns: { type: Number, default: 0 },
        selfCareTasksCompleted: { type: Number, default: 0 },
        parentingChallengesStarted: { type: Number, default: 0 },
        parentingChallengesCompleted: { type: Number, default: 0 },
        parentingDaysCompleted: { type: Number, default: 0 },
        childProfilesCreated: { type: Number, default: 0 },
        childSupportGuidesViewed: { type: Number, default: 0 },
        lastSelfCareCheckin: { type: Date },
        lastParentingActivity: { type: Date },
        lastChildSupportView: { type: Date }
    }
}, { timestamps: true });

// Hash password before save
userSchema.pre('save', async function() {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 12);
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
