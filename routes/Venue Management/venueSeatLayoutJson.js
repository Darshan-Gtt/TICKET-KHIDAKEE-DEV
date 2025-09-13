const express = require('express');
const router = express.Router();
const venueSeatLayoutJsonService = require('../../Services/Venue Management/venueSeatLayoutJson');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueSeatLayoutJsonService.get))
    .post('/create', asyncHandler(venueSeatLayoutJsonService.create))
    .put('/update', asyncHandler(venueSeatLayoutJsonService.update))

module.exports = router;