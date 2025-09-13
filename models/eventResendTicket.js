const mongoose = require('mongoose');

const eventResendTicketSchema = new mongoose.Schema({
    DATE: { type: Date, default: null },
    USER_TICKET_BOOKING_ID: { type: String, required: true},
    USER_NAME: { type: String,required: false},
    USER_ID: { type: String,required: true},
    EMAIL_ID: { type: String ,required: false},
    REMARK: { type: String ,required: false,default: null},
    PDF_URL: { type: String, required: false,default: null},
    EVENT_ID: { type: String,required: false,default: null},
    EVENT_NAME: { type: String,required: false,default: null},
    VENUE_ID: { type: String ,required: false,default: null},
    VENUE_NAME: { type: String ,required: false,default: null},
    BOOKING_CODE: { type: String ,required: false,default: null},
    BOOKING_DATETIME: { type: String ,required: false,default: null},
    TRANSACTION_ID: { type: String ,required: false,default: null},
	USER_MOBILE_NO: { type: String ,required: false},
}, {
    timestamps: true
});

const eventResendTicket = mongoose.model('eventResendTicket', eventResendTicketSchema);
module.exports = eventResendTicket;