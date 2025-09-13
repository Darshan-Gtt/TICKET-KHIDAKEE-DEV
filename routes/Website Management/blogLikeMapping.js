const express = require('express');
const router = express.Router();
const blogLikeMappingService = require('../../Services/Website Management/blogLikeMapping')
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(blogLikeMappingService.get))
    .post('/create',  asyncHandler(blogLikeMappingService.create))
    .put('/update',  asyncHandler(blogLikeMappingService.update))
    .post('/like',  asyncHandler(blogLikeMappingService.like))
module.exports = router;