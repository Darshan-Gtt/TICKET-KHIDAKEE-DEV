const express = require('express');
const router = express.Router();
const eventRatingReviewMappingService = require('../../Services/Website Management/eventRatingReviewMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(eventRatingReviewMappingService.get))
    .post('/create',  asyncHandler(eventRatingReviewMappingService.create))
    .put('/update', asyncHandler(eventRatingReviewMappingService.update))
	.post('/getEventRatingReviewData', asyncHandler(eventRatingReviewMappingService.getEventRatingReviewData))

module.exports = router;