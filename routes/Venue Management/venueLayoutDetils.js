const express = require('express');
const router = express.Router();
const venueDetailsService = require('../../Services/Venue Management/venueLayoutDetils');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueDetailsService.get))
    .post('/create', asyncHandler(venueDetailsService.create))
    .put('/update', asyncHandler(venueDetailsService.update))

module.exports = router;