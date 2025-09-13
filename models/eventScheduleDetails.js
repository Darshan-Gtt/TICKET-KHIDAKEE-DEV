const mongoose = require('mongoose');

const eventScheduleDetailsSchema = new mongoose.Schema({
    CLIENT_ID: { type: String, required: false },
    SCHEDULE_EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventschedules', required: false },
    VENUE_ID: { type: String, required: false }, // Consider making this ObjectId if it's a ref to another collection
    SEAT_LAYOUT_JSON: { type: String, required: true },
    BOOKING_STATUS: { type: String, required: false },
    VENUE_CITY: { type: String, required: false },
    VENUE_CITY_ID: { type: Number, required: false },
    FREQUENCY: { type: String },
    RECURRING: { type: String },
    SHOW_DATE: { type: String }, // Consider changing to Date type for better date operations
    SHOW_TIME: { type: String },
    IS_DRAFT: { type: Boolean, default: false },
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventmasters', required: false },
    BOOKED_SEATS: { type: String },
    TAX_AMOUNT: { type: Number, required: false },
    AMOUNT: { type: Number, required: false },
    BOOKING_FEE: { type: Number, required: false },
    BOOKING_FEE_TYPE: { type: String },
    BOOKING_DATE_START: { type: String, required: false, default: null },
    BOOKING_DATE_END: { type: String, required: false, default: null },
    CHECK_DATE_START: { type: String, required: false, default: null },
    EARLY_ACCESS_DATE: { type: String, required: false, default: null },
    STAGE: { type: Number },
    PUBLISH_FOR_GUEST: { type: Boolean, default: false },
    VENUE_NAME: { type: String, required: false },
    PUBLISHED_QR_CODE: { type: String, required: false, default: null },
    IS_EARLY_ACCESS_REQUIRED: { type: Boolean, default: false },
    DURATION: { type: String, required: true },
    VENUE_RESERVED_SEATS: { type: String, required: false, default: 0 },
    RESERVATION_MODE: { type: String, required: false, default: null },
    USER_ID: { type: Number, required: false },
    USER_TYPE: { type: String, required: false },
    LOAD_FROM_TUGOZ: { type: Boolean, required: false, default: false },
    TUGOZ_LAYOUT_ID: { type: String, required: false, default: null },
    IS_DELETE: { type: Boolean, required: false, default: false },
    SCHEDULE_STATUS: { type: String, required: false },
	
	ACTION_DATETIME: { type: String, required: false ,default: null},
    REQUESTED_DATETIME: { type: String, required: false, default: null },
    REQUESTED_ID: { type: String, required: false, default: null },
    REMARK: { type: String, required: false, default: null },
}, {
    timestamps: false
});

// --- ⭐ Add this unique compound index ⭐ ---
// This ensures that for a given SCHEDULE_EVENT_ID, VENUE_ID, SHOW_DATE, and SHOW_TIME,
// there can only be one unique eventScheduleDetails entry.
eventScheduleDetailsSchema.index(
    { SCHEDULE_EVENT_ID: 1, VENUE_ID: 1, SHOW_DATE: 1, SHOW_TIME: 1 },
    { unique: true }
);

// ⚡ Performance indexes
eventScheduleDetailsSchema.index({ SHOW_DATE: 1 });
eventScheduleDetailsSchema.index({ VENUE_ID: 1 });
eventScheduleDetailsSchema.index({ EVENT_ID: 1 });

const eventScheduleDetails = mongoose.model('eventScheduleDetails', eventScheduleDetailsSchema); // Changed name to eventScheduleDetails for clarity
module.exports = eventScheduleDetails;