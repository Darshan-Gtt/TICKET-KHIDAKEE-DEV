const express = require('express');
const router = express.Router();
const memberEmailPreferencesService = require('../../Services/Website Management/memberEmailPreferences');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberEmailPreferencesService.get))
    .post('/create', memberEmailPreferencesService.validate(), asyncHandler(memberEmailPreferencesService.create))
    .put('/update', memberEmailPreferencesService.validate(), asyncHandler(memberEmailPreferencesService.update))

module.exports = router;