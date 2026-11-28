const express = require('express');
const crypto = require('crypto');
const WatchOrder = require('../models/WatchOrder');

const PLANS = [
    {
        id: 'free',
        name: 'Free Wellness Plan',
        billingCycle: 'none',
        priceInr: 0,
        priceUsd: 0,
        watchIncluded: false,
        tagline: 'AI Assessment, Community Access & Basic Resources',
        features: [
            'WHODAS 2.0 Wellness Assessment',
            'Community Circles & Stories',
            'Daily Mood & Task Tracking',
            'Basic AI Companion Support'
        ]
    },
    {
        id: 'premium_monthly',
        name: 'ABLE Premium Monthly',
        billingCycle: 'monthly',
        priceInr: 499,
        priceUsd: 12,
        watchIncluded: false,
        tagline: 'Full platform + sync your own Apple Watch, Garmin, Fitbit or Wear OS',
        features: [
            'Everything in Free',
            'Sync Apple Watch / Health Connect / Garmin',
            'Daily Mind-Body Score & Stress Alerts',
            'Full Yoga, Music & Nutrition Library',
            'Priority Therapist Booking'
        ]
    },
    {
        id: 'annual_watch',
        name: 'ABLE Pro + Free ABLE Watch',
        billingCycle: 'annual',
        priceInr: 5999,
        priceUsd: 79,
        watchIncluded: true,
        badge: 'Best Value · Free Smartwatch Included',
        tagline: '12 months of ABLE Pro + complimentary ABLE Pulse Watch delivered to you',
        features: [
            'Free ABLE Pulse Watch v1 (HR, HRV, Sleep, Steps, SpO2)',
            'Live Environmental AQI & Stress-Spike Nudges',
            'Tier 2 CGM & Bluetooth BP Cuff Partner Insights',
            'Unlimited Wellness Playground & Soundscapes',
            'Priority 1-on-1 Therapist Booking'
        ]
    }
];

function hasRazorpayKeys() {
    return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function createSubscriptionRouter({ authMiddleware, User }) {
    const router = express.Router();

    router.get('/plans', (req, res) => {
        res.json({
            plans: PLANS,
            gatewayMode: hasRazorpayKeys() ? 'razorpay' : 'sandbox'
        });
    });

    router.get('/status', authMiddleware, async (req, res) => {
        try {
            const [user, watchOrders] = await Promise.all([
                User.findById(req.user.id).select('plan planExpiresAt subscription name email phone').lean(),
                WatchOrder.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(5).lean()
            ]);
            if (!user) return res.status(404).json({ error: 'User not found' });

            res.json({
                plan: user.plan || 'free',
                planExpiresAt: user.planExpiresAt || null,
                subscription: user.subscription || { planId: 'free', billingCycle: 'none', watchIncluded: false },
                watchOrders,
                gatewayMode: hasRazorpayKeys() ? 'razorpay' : 'sandbox'
            });
        } catch (err) {
            console.error('Subscription status error:', err);
            res.status(500).json({ error: 'Failed to load subscription status' });
        }
    });

    router.post('/create-order', authMiddleware, async (req, res) => {
        try {
            const { planId } = req.body;
            const plan = PLANS.find(p => p.id === planId && p.id !== 'free');
            if (!plan) return res.status(400).json({ error: 'Invalid paid plan selected' });

            if (hasRazorpayKeys()) {
                const authHeader = 'Basic ' + Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
                const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
                    method: 'POST',
                    headers: {
                        'Authorization': authHeader,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        amount: plan.priceInr * 100,
                        currency: 'INR',
                        receipt: `able_${req.user.id}_${Date.now()}`.slice(0, 40),
                        notes: { planId: plan.id, userId: String(req.user.id) }
                    })
                });
                const rpData = await rpRes.json();
                if (!rpRes.ok) {
                    return res.status(502).json({ error: rpData.error?.description || 'Razorpay order creation failed' });
                }
                return res.json({
                    sandboxMode: false,
                    gateway: 'razorpay',
                    keyId: process.env.RAZORPAY_KEY_ID,
                    orderId: rpData.id,
                    amount: rpData.amount,
                    currency: rpData.currency,
                    plan
                });
            }

            return res.json({
                sandboxMode: true,
                gateway: 'sandbox',
                orderId: `sandbox_ord_${Date.now()}`,
                amount: plan.priceInr * 100,
                currency: 'INR',
                plan
            });
        } catch (err) {
            console.error('Create order error:', err);
            res.status(500).json({ error: 'Failed to initiate checkout' });
        }
    });

    router.post('/activate', authMiddleware, async (req, res) => {
        try {
            const {
                planId,
                strapColor = 'Obsidian Black',
                shippingAddress,
                orderId,
                paymentId,
                signature
            } = req.body;

            const plan = PLANS.find(p => p.id === planId && p.id !== 'free');
            if (!plan) return res.status(400).json({ error: 'Invalid plan' });

            if (plan.watchIncluded) {
                if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.line1 || !shippingAddress.city || !shippingAddress.postalCode) {
                    return res.status(400).json({ error: 'Complete shipping address (name, phone, address, city, postal code) is required for your free ABLE Watch' });
                }
            }

            let paymentProvider = 'sandbox';
            let verifiedPaymentId = paymentId || `sandbox_pay_${Date.now()}`;

            if (hasRazorpayKeys()) {
                if (!orderId || !paymentId || !signature) {
                    return res.status(400).json({ error: 'Missing payment verification signature' });
                }
                const expectedSig = crypto
                    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
                    .update(`${orderId}|${paymentId}`)
                    .digest('hex');
                const sigBuf = Buffer.from(String(signature), 'utf8');
                const expBuf = Buffer.from(expectedSig, 'utf8');
                if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
                    return res.status(400).json({ error: 'Payment signature verification failed' });
                }
                paymentProvider = 'razorpay';
                verifiedPaymentId = paymentId;
            }

            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + (plan.billingCycle === 'annual' ? 365 : 30));

            const user = await User.findByIdAndUpdate(
                req.user.id,
                {
                    $set: {
                        plan: 'premium',
                        planExpiresAt: expiresAt,
                        subscription: {
                            planId: plan.id,
                            billingCycle: plan.billingCycle,
                            watchIncluded: plan.watchIncluded,
                            paymentProvider,
                            lastPaymentId: verifiedPaymentId,
                            autoRenew: true
                        }
                    },
                    $push: {
                        recentActivity: {
                            $each: [{
                                type: 'subscription',
                                title: plan.watchIncluded ? 'Upgraded to ABLE Pro + Free Watch ordered' : 'Upgraded to ABLE Premium',
                                icon: plan.watchIncluded ? '⌚' : '⭐',
                                page: 'settings'
                            }],
                            $slice: -30
                        }
                    }
                },
                { new: true }
            ).select('plan planExpiresAt subscription');

            let watchOrder = null;
            if (plan.watchIncluded) {
                watchOrder = await WatchOrder.create({
                    userId: req.user.id,
                    planId: plan.id,
                    strapColor: ['Obsidian Black', 'Warm Sand', 'Sage Green'].includes(strapColor) ? strapColor : 'Obsidian Black',
                    shippingAddress,
                    paymentProvider,
                    paymentId: verifiedPaymentId,
                    amountInr: plan.priceInr,
                    amountUsd: plan.priceUsd
                });
            }

            res.json({
                message: plan.watchIncluded ? 'Subscription activated & free ABLE Watch order placed!' : 'Premium subscription activated!',
                plan: user.plan,
                planExpiresAt: user.planExpiresAt,
                subscription: user.subscription,
                watchOrder
            });
        } catch (err) {
            console.error('Subscription activate error:', err);
            res.status(500).json({ error: 'Failed to activate subscription' });
        }
    });

    router.post('/cancel', authMiddleware, async (req, res) => {
        try {
            const user = await User.findByIdAndUpdate(
                req.user.id,
                { $set: { 'subscription.autoRenew': false } },
                { new: true }
            ).select('plan planExpiresAt subscription');
            res.json({ message: 'Auto-renewal cancelled. Benefits remain active until expiry date.', subscription: user.subscription, planExpiresAt: user.planExpiresAt });
        } catch (err) {
            console.error('Subscription cancel error:', err);
            res.status(500).json({ error: 'Failed to cancel auto-renewal' });
        }
    });

    return router;
}

module.exports = {
    createSubscriptionRouter,
    PLANS
};
