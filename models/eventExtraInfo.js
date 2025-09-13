const mongoose = require('mongoose');
const mm = require("../utilities/globalModule");
const systemDate = new Date(new Date().getTime() + (5.5 * 60 * 60 * 1000));
const eventextrainfoSchema = new mongoose.Schema({
    EVENT_ID: { type: mongoose.Schema.Types.ObjectId, ref: 'eventmasters', required: true },
    TITLE:{type:String,required:true},
    DESCRIPTION:{type:String,required:true},
    SEQUENCE_NO:{type: Number, required: true},
    STATUS:{type: Boolean, default: true},
    CREATED_MODIFIED_DATETIME: { type: Date, default: systemDate }
}, {
    timestamps: true
});

const eventextrainfo = mongoose.model('eventextrainfo', eventextrainfoSchema);
module.exports = eventextrainfo;
