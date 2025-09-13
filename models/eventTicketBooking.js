const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const eventTicketBooking = new mongoose.Schema({
    EVENT_DETAILS_ID: { type: mongoose.Schema.Types.ObjectId, required: true },
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, required: true },
    SEAT_LAYOUT_JSON: { type: String, required: true },
    TOTAL_SEATS: { type: Number, default: null },
    AVAILABLE_FOR_BOOKING: { type: Number, default: 0 },
    BOOKED_SEATS: { type: Number, default: 0 },
    RESERVED_SEATS: { type: Number, default: 0 },
    TOTAL_REVENUE: { type: String, default: "0" },
    SHOW_DATE: { type: Date, required: true },
    SHOW_TIME: { type: String, required: true },
    VENUE_ID: { type: String, required: true },
    VENUE_CITY_ID: { type: Number, required: true },
    VENUE_CITY: { type: String, required: true },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
    BOOKING_FEE: { type: Number, required: false },
    BOOKING_FEE_TYPE: { type: String },
    PUBLISH_FOR_GUEST: { type: Boolean, default: false },
    PUBLISHED_QR_CODE: { type: String, required: false, default: null },
    BOOKING_DATE_START: { type: String, required: false, default: null },
    BOOKING_DATE_END: { type: String, required: false, default: null },
    CHECK_DATE_START: { type: String, required: false, default: null },
    EARLY_ACCESS_DATE: { type: String, required: false, default: null },
    IS_EARLY_ACCESS_REQUIRED: { type: Boolean, default: false },
    DURATION: { type: Number, required: false, default: 0 },
	RESERVER_SEAT_BOOKINGS:{ type: Number, required: false, default: 0 },
	VENUE_RESERVED_SEATS: { type: String, required: false, default: 0 },
    RESERVATION_MODE: { type: String, required: false, default: null },
	TOTAL_BOOKING_FEE:  { type: Number, default: null },
    TOTAL_CGST : { type: Number, default: 0 },
    TOTAL_SGST : { type: Number, default: 0 },
    TOTAL_IGST :  { type: Number, default: 0 },
    TOTAL_BASE_PRICE :  { type: Number, default: 0 },
	USER_ID: { type: Number, required: false },
	USER_TYPE: {type: String, required: false},
	LOAD_FROM_TUGOZ: {type: String, required: false,default: false},
	TUGOZ_LAYOUT_ID: {type: String, required: false,default: null},
	COUPON_DISCOUNT: { type: String, default: "0" },
	MEMBERSHIP_DISCOUNT: { type: String, default: "0" },
}, {
    timestamps: true
});

module.exports = mongoose.model('eventTicketBooking', eventTicketBooking);