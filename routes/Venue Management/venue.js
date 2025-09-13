const express = require('express');
const router = express.Router();
const venueService = require('../../Services/Venue Management/venue');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueService.get))
    .post('/create', asyncHandler(venueService.create))
    .put('/update', asyncHandler(venueService.update))
    .post('/getVenueCount', asyncHandler(venueService.getVenueCount))
	.post('/unMappedVenues', asyncHandler(venueService.unMappedVenues))
    .post('/mapVenues', asyncHandler(venueService.mapVenues))
    .post('/unMapVenues', asyncHandler(venueService.unMapVenues))
    .post('/getvenueMappingData', asyncHandler(venueService.getvenueMappingData))
 .post('/copyVenue', asyncHandler(venueService.copyVenue))
	

module.exports = router;