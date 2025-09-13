const express = require('express');
const router = express.Router();
const venueRatingReviewDetailsService = require('../../Services/Venue Management/venueRatingReviewDetails');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(venueRatingReviewDetailsService.get))
    .post('/create', venueRatingReviewDetailsService.validate(), asyncHandler(venueRatingReviewDetailsService.create))
    .put('/update', venueRatingReviewDetailsService.validate(), asyncHandler(venueRatingReviewDetailsService.update))
	.post('/getVenueRatingReviewData', venueRatingReviewDetailsService.validate(), asyncHandler(venueRatingReviewDetailsService.getVenueRatingReviewData))

module.exports = router;