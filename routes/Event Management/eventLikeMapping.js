const express = require('express');
const router = express.Router();
const venueService = require('../../Services/Event Management/eventLikeMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueService.get))
    .post('/create', asyncHandler(venueService.create))
    .post('/likeEvent', asyncHandler(venueService.likeEvent))
    .put('/update', asyncHandler(venueService.update))

module.exports = router;