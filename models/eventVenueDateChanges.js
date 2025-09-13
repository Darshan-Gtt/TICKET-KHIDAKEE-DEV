const mongoose = require('mongoose');
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const eventVenueDateChangesSchema = new mongoose.Schema({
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
    CHANGED_date: { type: Date, default: null },
    IS_VENUE_CHANGES:{ type: Boolean, default: false },
	CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },  //NEW FIELD
	USER_MOBILE_NO: { type: String ,required: false},
}, {
    timestamps: true
});

const eventVenueDateChanges = mongoose.model('eventVenueDateChanges', eventVenueDateChangesSchema);
module.exports = eventVenueDateChanges;