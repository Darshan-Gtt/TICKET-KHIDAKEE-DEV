const express = require('express');
const router = express.Router();
const memberWatchListDetailsService = require('../../Services/Website Management/memberWatchListDetails');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberWatchListDetailsService.get))
    .post('/create', memberWatchListDetailsService.validate(), asyncHandler(memberWatchListDetailsService.create))
    .put('/update', memberWatchListDetailsService.validate(), asyncHandler(memberWatchListDetailsService.update))

module.exports = router;