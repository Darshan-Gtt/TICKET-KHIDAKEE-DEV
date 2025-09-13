const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = mm.getSystemDate();

const bookingCartMasterSchema = new mongoose.Schema({
    MEMBER_ID: { type: Number, required: true },
    NO_OF_SEATS: { type: String, required: true },
    CART_DATETIME: { type: Date, default: null },
    RAZ_ORDER_ID: { type: String, required: true },
    CART_AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: true },
    EVENT_TICKET_BOOKING_ID: { type: String, required: true },
    BOOKING_STATUS: { type: String, required: true, default: 'C' }, // C= Cart, B=Booked
    CART_CREATE_DATETIME: { type: Date, default: null },
    CART_UPDATE_DATETIME: { type: Date, default: null },
	EVENT_NAME: { type: String, default: null },
	VENUE_NAME: { type: String, default: null },
	VENUE_CITY: { type: String, default: null },
	SHOW_DATE: { type: Date, default: null },
	SHOW_TIME: { type: String, default: null },
	TRANSACTION_ID: { type: String, default: null },
	MEMBER_NAME:{ type: String, required: true, default: null },
	MEMBER_MOBILE:{ type: String, required: true, default: null },
	MEMBER_EMAIL:{ type: String, required: true, default: null },
	MEMBERSHIP_NAME: { type: String,  default: null  },
	MEMBERSHIP_DISCOUNT: { type: mongoose.Schema.Types.Decimal128,   default: null  },
	COUPON_CODE: { type: String,  default: null  },
	COUPON_DISCOUNT: { type: mongoose.Schema.Types.Decimal128,  default: null  },
}, {
    timestamps: true
});

module.exports = mongoose.model('bookingCartMaster', bookingCartMasterSchema);