const express = require('express');
const router = express.Router();
const blogViewsDetailsService = require('../../Services/Website Management/blogViewsDetails');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(blogViewsDetailsService.get))
    .post('/create', blogViewsDetailsService.validate(), asyncHandler(blogViewsDetailsService.create))
    .put('/update', blogViewsDetailsService.validate(), asyncHandler(blogViewsDetailsService.update))
	.post('/addViews', asyncHandler(blogViewsDetailsService.addViews))



module.exports = router;