const express = require('express');
const router = express.Router();
const memberInAppPreferencesService = require('../../Services/Website Management/memberInAppPreferences');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberInAppPreferencesService.get))
    .post('/create', memberInAppPreferencesService.validate(), asyncHandler(memberInAppPreferencesService.create))
    .put('/update', memberInAppPreferencesService.validate(), asyncHandler(memberInAppPreferencesService.update))

module.exports = router;