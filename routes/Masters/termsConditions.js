const express = require('express');
const router = express.Router();
const teermsConditionsService = require('../../Services/Masters/termsConditions');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(teermsConditionsService.get))
    .post('/create', teermsConditionsService.validate(), asyncHandler(teermsConditionsService.create))
    .put('/update', teermsConditionsService.validate(), asyncHandler(teermsConditionsService.update))

module.exports = router;