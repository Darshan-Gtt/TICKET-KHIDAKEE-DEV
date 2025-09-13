const express = require('express');
const router = express.Router();
const memberSmsPreferencesService = require('../../Services/Website Management/memberSmsPreferences');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberSmsPreferencesService.get))
    .post('/create', memberSmsPreferencesService.validate(), asyncHandler(memberSmsPreferencesService.create))
    .put('/update', memberSmsPreferencesService.validate(), asyncHandler(memberSmsPreferencesService.update))

module.exports = router;