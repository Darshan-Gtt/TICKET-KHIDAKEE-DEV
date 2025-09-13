const express = require('express');
const router = express.Router();
const categoryService = require('../../Services/Masters/category');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(categoryService.get))
    .post('/create', categoryService.validate(), asyncHandler(categoryService.create))
    .put('/update', categoryService.validate(), asyncHandler(categoryService.update))

module.exports = router;