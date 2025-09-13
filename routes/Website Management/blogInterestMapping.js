const express = require('express');
const router = express.Router();
const blogInterestMappingService = require('../../Services/Website Management/blogInterestMapping')
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(blogInterestMappingService.get))
    .post('/create',  asyncHandler(blogInterestMappingService.create))
    .put('/update',  asyncHandler(blogInterestMappingService.update))
    .post('/getInterestCount', asyncHandler(blogInterestMappingService.getInterestCount))

module.exports = router;