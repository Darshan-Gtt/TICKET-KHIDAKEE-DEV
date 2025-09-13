const express = require('express');
const router = express.Router();
const eventRatingReviewLikesService = require('../../Services/Website Management/eventRatingReviewLikes');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(eventRatingReviewLikesService.get))
    .post('/create',  asyncHandler(eventRatingReviewLikesService.create))
    .put('/update', asyncHandler(eventRatingReviewLikesService.update))
    .post('/getRatingReviewLikeCount', asyncHandler(eventRatingReviewLikesService.getRatingReviewLikeCount))
    
module.exports = router;