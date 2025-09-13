const express = require('express');
const router = express.Router();
const memberWhatsappPreferencesService = require('../../Services/Website Management/memberWhatsappPreferences');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberWhatsappPreferencesService.get))
    .post('/create', memberWhatsappPreferencesService.validate(), asyncHandler(memberWhatsappPreferencesService.create))
    .put('/update', memberWhatsappPreferencesService.validate(), asyncHandler(memberWhatsappPreferencesService.update))

module.exports = router;