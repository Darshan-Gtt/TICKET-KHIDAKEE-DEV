const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));

const userTicketBookingSchema = new mongoose.Schema({
  TRANSACTION_ID: { type: String, required: false },
  USER_ID: { type: Number, required: true },
  USER_TYPE: { type: String, enum: ['C', 'U'], default: null }, // Customer or Admin
  EVENT_ID: { type: mongoose.Schema.Types.ObjectId, required: true },
  VENUE_ID: { type: mongoose.Schema.Types.ObjectId, required: true },
  SHOW_DATE: { type: String, required: true }, // Format: "YYYY-MM-DD"
  SHOW_TIME: { type: String, required: true }, // Format: "HH:mm"
  TOTAL_AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: true },
  SEAT_NUMBERS: { type: [String], default: [] }, // E.g., ["A1", "A2", "A3"]
  NUMBERS_OF_SEATS: { type: String, default: null }, // E.g., 3,4,8,..
  SECTION_NAMES: { type: [String], default: [] }, // Optional: ["Balcony", "Premium"]
  BOOKING_DATETIME: { type: Date },
  PDF_TICKET_PATH: { type: String, default: null },
  BOOKING_CODE: { type: String, required: true }, // for reference in QR/print
  CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
  IS_REFUNDED: { type: String, default: 'NR' }, // 'I' for Initiated, 'P' for Processed, 'NR' for Not Requested, 'F' for Failed
  REFUND_AMOUNT: { type: mongoose.Schema.Types.Decimal128, default: 0.00 },
  REFUND_REASON: { type: String, default: null },
  REFUND_REQUESTED_DATETIME: { type: Date, default: null },
  PAYMENT_STATUS: { type: String, default: 'Pending' }, // 'Pending' , 'Success', 'Failed'
  RAZ_REFUND_ID: { type: String, default: null }, // Razorpay refund ID if applicable
  AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: true },
  TAX_AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: true },
  CGST: { type: mongoose.Schema.Types.Decimal128, required: false },
  SGST: { type: mongoose.Schema.Types.Decimal128, required: false },
  IGST: { type: mongoose.Schema.Types.Decimal128, required: false }, //only if venue state is not a Maharastra
  RAZ_ORDER_ID: { type: String, default: null }, // Razorpay order ID if applicable,
  RAZ_SIGNATURE: { type: String, default: null }, // Razorpay signature if applicable
  PAYMENT_PLATFORM: { type: String, default: null }, // Razorpay refund ID if applicable
  PAYMENT_METHOD: { type: String, default: null }, // Razorpay refund ID if applicable
  CGSTPrice: { type: mongoose.Schema.Types.Decimal128, required: false },
  SGSTPrice: { type: mongoose.Schema.Types.Decimal128, required: false },
  IGSTPrice: { type: mongoose.Schema.Types.Decimal128, required: false },
  CHECK_IN_COUNT: { type: String, default: 0 },
  CHECK_IN_INITIATE: { type: Date, default: null },
  CHECK_IN_UPDATED_DATETIME: { type: Date },
  CHECK_IN_STATUS: { type: String, default: 'P' }, // PR = Partial, C = Completed, P = Pending
  TRANSACTION_ID: { type: String, required: false },
  TAX_AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: false },
  BOOKING_FEE: { type: Number, required: false },
  BOOKING_FEE_TYPE: { type: String },
  TOTAL_BOOKING_FEE: { type: Number, required: false },
  IS_COMPLIMENTARY: { type: Boolean, required: false, default: false },
  SEAT_IDS: { type: String, required: false },
  RESERVE_TICKET_NOS: { type: Number, default: 0, required: false },
  TICKET_TYPE: { type: String, default: null, required: false },
  BOOKING_DATE_START: { type: String, required: false, default: null },
  BOOKING_DATE_END: { type: String, required: false, default: null },
  CHECK_DATE_START: { type: String, required: false, default: null },
  EARLY_ACCESS_DATE: { type: String, required: false, default: null },
  COUPON_CODE: { type: String, required: false, default: null },
  DISCOUNT: { type: String, required: false, default: null },
  EVENT_SCHEDULE_DETAILS_ID: { type: String, required: false },
  REFUND_PROCESSED_DATETIME: { type: Date, default: null },
  REFUND_FAILED_REASON: { type: String, required: false, default: null },
  ADDITIONAL_USER_NAME: { type: String, required: false, default: null },
  ADDITIONAL_MOBILE_NO: { type: String, required: false, default: null },
  ADDITIONAL_EMAIL_ID: { type: String, required: false, default: null },
  DISCOUNT_TYPE: { type: String, required: false, default: null },
  DISCOUNT_AMOUNT: { type: mongoose.Schema.Types.Decimal128, required: false, default: 0 },
  DISCOUNT_VALUE: { type: mongoose.Schema.Types.Decimal128, required: false, default: 0 },
  PLAN_ID: { type: Number, required: false, default: null },
  PLAN_NAME: { type: String, required: false, default: null },
  DISCOUNT_TICKETS: { type: Number, required: false, default: 0 },
  EVENT_NAME:{ type: String, default: null  },
  BOOKING_DATA:{ type: String, default: null  },
CHECK_IN_USER_ID: { type: Number, required: false },

}, {
  timestamps: true
});

module.exports = mongoose.model('userTicketBooking', userTicketBookingSchema);
