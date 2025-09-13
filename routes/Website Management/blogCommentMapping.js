const express = require('express');
const router = express.Router();
const blogCommentMappingService = require('../../Services/Website Management/blogCommentMapping')
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(blogCommentMappingService.get))
    .post('/create',  asyncHandler(blogCommentMappingService.create))
    .put('/update',  asyncHandler(blogCommentMappingService.update))
    .post('/comment',  asyncHandler(blogCommentMappingService.comment))
	.post('/commentAction',  asyncHandler(blogCommentMappingService.commentAction))
	.post('/getBlogCommentData',  asyncHandler(blogCommentMappingService.getBlogCommentData))
	
module.exports = router;