const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const eventticketBookingDetails = new mongoose.Schema({
    TICKET_BOOKING_EVENT_ID: { type: mongoose.Schema.Types.ObjectId, required: true },//master id of eventTicketBooking
    USER_ID: { type: Number, required: false }, //loged in user
    USER_TYPE: { type: String, enum: ['C', 'U'], default: null },//C for customer and U for admin
    SEAT_NUMBERS: { type: Array, required: false }, // for charted like A1,B3,...
    AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: true }, //total amount paid
    SECTION_NAME: { type: String, required: false }, // booked seats section name like balcony,...
    EVENT_ID: { type: String },
    BOOKING_DATETIME: { type: Date },
    BOOKING_CODE: { type: String, required: true },
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
    NO_OF_TICKETS:{ type: Number }, // number of booked  tickets,
	IS_SEATS_CHANGED: { type: Boolean, default: false },
    ORGANISER_ID :{ type: Number, required: false },
    PLAN_SEATS :{ type: Number, required: false,default: 0 },
}, {
    timestamps: true
});
 
module.exports = mongoose.model('eventticketbookingdetails', eventticketBookingDetails);