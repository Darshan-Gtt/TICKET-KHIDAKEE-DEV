const express = require('express');
const router = express.Router();
const seatLayoutGroupNamesService = require('../../Services/Venue Management/seatLayoutGroupNames');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(seatLayoutGroupNamesService.get))
    .post('/create', seatLayoutGroupNamesService.validate(), asyncHandler(seatLayoutGroupNamesService.create))
    .put('/update', seatLayoutGroupNamesService.validate(), asyncHandler(seatLayoutGroupNamesService.update))

module.exports = router;