const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = mm.getSystemDate();

const temporarySeatsSchema = new mongoose.Schema({
    EVENT_TICKET_BOOKING_ID: { type: String, required: true },
    NO_OF_SEATS: { type: String, required: true },
    SEAT_NUMBERS: { type: String, required: false },
    TEMP_UNIQUE_ID: { type: String, default: null },
    STATUS: { type: String, required: true }, // P = Pending, A = Available, B = Booked
    CREATED_DATETIME: { type: String, default: null },
    UPDATED_DATETIME: { type: Date, default: null },
    SECTION_NAME: { type: String, default: null },
    HOSTING_TYPE: { type: String, default: null },
    MEMBERSHIP_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'scheduledeventSubscriptionplans', required: false },
    PLAN_ID: { type: Number, default: null },
    USER_ID: { type: Number, default: null },
    MEMBERSHIP_USED_COUNT: { type: Number, default: 0 },
    IS_PLAN_USED: { type: Boolean, default: false },
    SESSION_ID: { type: String, default: null },

}, {
    timestamps: true
});

module.exports = mongoose.model('temporarySeats', temporarySeatsSchema);