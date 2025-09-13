const express = require('express');
const router = express.Router();
const venueService = require('../../Services/Event Management/eventCastMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueService.get))
    .post('/create', asyncHandler(venueService.create))
    .put('/update', asyncHandler(venueService.update))
	.post('/deleteventCastService', asyncHandler(venueService.deleteventCastService))


module.exports = router;