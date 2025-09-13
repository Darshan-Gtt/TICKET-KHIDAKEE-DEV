const express = require('express');
const router = express.Router();
const blogService = require('../../Services/Website Management/blog');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(blogService.get))
.post('/create',blogService.validate(),asyncHandler(blogService.create))
.put('/update',blogService.validate(),asyncHandler(blogService.update))
.put('/blogAction',asyncHandler(blogService.blogAction))
.post('/getBlogCount',asyncHandler(blogService.getBlogCount))
.post('/addBlog',asyncHandler(blogService.addBlog))
.post('/getEvents',asyncHandler(blogService.getEvents))
.post('/getBlogLikeDetails', asyncHandler(blogService.getBlogLikeDetails))

module.exports = router;