const mongoose = require('mongoose');

const eventLikeMappingSchema = new mongoose.Schema({
    EVENT_ID: { type: String ,required: true},
    MEMBER_ID: { type: String,required: true},
    STATUS: { type: Boolean, default: true },
    DATE: { type: Date, default: null },
}, {
    timestamps: true
});

const eventLikeMapping = mongoose.model('eventLikeMapping', eventLikeMappingSchema);
module.exports = eventLikeMapping;