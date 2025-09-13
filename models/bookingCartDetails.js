const mongoose = require('mongoose');

const bookingCartDetailsSchema = new mongoose.Schema({
    MEMBER_ID: { type: Number, required: true },
    SECTION_NAME: { type: String, required: true },
    NO_OF_SEATS: { type: String, required: true },
    SEAT_NUMBERS: { type: String, required: false },
    RAZ_ORDER_ID: { type: String, default: null }, // Razorpay order ID if applicable,
    BOOKING_CART_ID: { type: String, required: true },
    BASE_AMOUNT: { type: mongoose.Schema.Types.Decimal128, default: false },
    BOOKING_FEE_TAX: { type: mongoose.Schema.Types.Decimal128, default: false },
    TOTAL_AMOUNT: { type: mongoose.Schema.Types.Decimal128, default: false },
    BOOKING_FEE: { type: mongoose.Schema.Types.Decimal128, default: false }
}, {
    timestamps: true
});

const bookingCartDetails = mongoose.model('bookingcartdetails', bookingCartDetailsSchema);
module.exports = bookingCartDetails;
