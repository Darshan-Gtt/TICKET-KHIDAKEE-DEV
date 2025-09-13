const express = require('express');
const router = express.Router();
const subCategoryService = require('../../Services/Masters/subCategory');
const asyncHandler = require("../../utilities/asyncHandler");


router
    .post('/get', asyncHandler(subCategoryService.get))
    .post('/create', subCategoryService.validate(), asyncHandler(subCategoryService.create))
    .put('/update', subCategoryService.validate(), asyncHandler(subCategoryService.update))

module.exports = router;