const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
    userId: String,
    type: { type: String, enum: ['deposit', 'redemption'], default: 'deposit' },
    weight: Number, // 0 for redemption
    points: Number, // Negative for redemption if you want, or just abs value. Let's send negative for redemption.
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Transaction', TransactionSchema);
