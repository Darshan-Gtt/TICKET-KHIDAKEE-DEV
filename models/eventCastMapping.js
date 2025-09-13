const mongoose = require('mongoose');

const eventCastMappingSchema = new mongoose.Schema({
    TYPE_ID: { type: String, required: false },
    TYPE_NAME: { type: String, required: false },
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventMaster', required: false },
    CAST_ID: { type: String, required: false },
    CAST_NAME: { type: String, required: false },
    CAST_PHOTO: { type: String, required: false },
    ROLE_ID: { type: String, required: false },
    ROLE_NAME: { type: String, required: false },

}, {
    timestamps: true
});

const eventCastMapping = mongoose.model('eventCastMapping', eventCastMappingSchema);
module.exports = eventCastMapping;
