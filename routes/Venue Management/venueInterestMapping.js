const express = require('express');
const router = express.Router();
const venueInterestMappingService = require('../../Services/Venue Management/venueInterestMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueInterestMappingService.get))
    .post('/create', venueInterestMappingService.validate(), asyncHandler(venueInterestMappingService.create))
    .put('/update', venueInterestMappingService.validate(), asyncHandler(venueInterestMappingService.update))

module.exports = router;