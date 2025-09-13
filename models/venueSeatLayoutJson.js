const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const venueSeatLayoutJsonSchema = new mongoose.Schema({
    VENUE_LAYOUT_DETAILS_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'venuelayoutdetails', required: true },
    VENUE_ID: { type: String, required: true },
    SECTION_ID: { type: String, required: true },//IN BOTH CASE CHARTED AND SEMI-CHARTED
    SECTION_SEAT_JSON: { type: String, required: true },// IN CHARTED CASE(Layout Json)
    SECTION_NAME: { type: String, required: true },//IN BOTH CASE CHARTED AND SEMI-CHARTED
    LABEL_TYPE: { type: String, required: false, default: null }, //IN CHARTED CASE (seat number, seat number with row name, sequentially(zig-zag))
    SEMI_CHARTED_CAPACITY: { type: Number, required: false, default: 0 },//IN SEMI-CHARTED CASE
    SEMI_CHARTED_PRICE: { type: String, required: false, default: "0" },//IN SEMI-CHARTED CASE
    ROW_TYPE: { type: String, required: false, default: null },     // IN CHARTED CASE - LEFT TO RIGHT, RIGHT TO LEFT
    COLUMN_TYPE: { type: String, required: false, default: null }, // IN CHARTED CASE - TOP TO BOTTOM, BOTTOM TO TOP
    SECTION_SEAT_RATE: { type: String, required: true },   //IN CHARTED CASE - 500 per Seat, 400 per Seat
    SEAT_TYPE: { type: String, required: false, default: null }, //IN CHARTED CASE - CIRCLE / SQUARE
    SECTION_TYPE: { type: String, required: false, default: null }, //IN CHARTED CASE - REGULAR, RECLINER, VIP, WHEELCHAIR, COMPANION, RESERVERD
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate },
}, {
    timestamps: true
});

const VenueSection = mongoose.model('venueSeatLayoutJson', venueSeatLayoutJsonSchema);
module.exports = VenueSection;
