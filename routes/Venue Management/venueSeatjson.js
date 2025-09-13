const express = require('express');
const router = express.Router();
const venueSeatjsonService = require('../../Services/Venue Management/venueSeatjson');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueSeatjsonService.get))
    .post('/create', asyncHandler(venueSeatjsonService.create))
    .put('/update', asyncHandler(venueSeatjsonService.update))
    .put('/updateSeatJson', asyncHandler(venueSeatjsonService.updateSeatJson))
    .post('/getSeatLayoutJson', asyncHandler(venueSeatjsonService.getSeatLayoutJson))
	.post('/getVenueLayoutByIds', asyncHandler(venueSeatjsonService.getVenueLayoutByIds))

module.exports = router;