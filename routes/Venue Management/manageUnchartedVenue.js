const express = require('express');
const router = express.Router();
const manageUnchartedVenueService = require('../../Services/Venue Management/manageUnchartedVenue');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(manageUnchartedVenueService.get))
    .post('/create', asyncHandler(manageUnchartedVenueService.create))
    .put('/update', asyncHandler(manageUnchartedVenueService.update))
    .post('/manageSeats', asyncHandler(manageUnchartedVenueService.manageSeats))
module.exports = router;