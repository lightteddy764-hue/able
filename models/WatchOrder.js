const mongoose = require('mongoose');

const watchOrderSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    planId: { type: String, required: true, default: 'annual_watch' },
    watchModel: { type: String, default: 'ABLE Pulse Watch v1 (White-Label Edition)' },
    strapColor: {
        type: String,
        enum: ['Obsidian Black', 'Warm Sand', 'Sage Green'],
        default: 'Obsidian Black'
    },
    shippingAddress: {
        fullName: { type: String, required: true, trim: true },
        phone: { type: String, required: true, trim: true },
        line1: { type: String, required: true, trim: true },
        city: { type: String, required: true, trim: true },
        state: { type: String, default: '', trim: true },
        postalCode: { type: String, required: true, trim: true },
        country: { type: String, default: 'India', trim: true }
    },
    status: {
        type: String,
        enum: ['pending_dispatch', 'packed', 'shipped', 'delivered', 'cancelled'],
        default: 'pending_dispatch'
    },
    paymentProvider: { type: String, enum: ['razorpay', 'stripe', 'sandbox'], default: 'sandbox' },
    paymentId: { type: String, default: '' },
    amountInr: { type: Number, default: 0 },
    amountUsd: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('WatchOrder', watchOrderSchema);
