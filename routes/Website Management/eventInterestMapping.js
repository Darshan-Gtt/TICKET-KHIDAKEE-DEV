const express = require('express');
const router = express.Router();
const eventInterestMappingService = require('../../Services/Website Management/eventInterestMapping')
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(eventInterestMappingService.get))
    .post('/create',  asyncHandler(eventInterestMappingService.create))
    .put('/update',  asyncHandler(eventInterestMappingService.update))
	 .post('/getWishlistData',  asyncHandler(eventInterestMappingService.getWishlistData))
	

module.exports = router;