const express = require('express');
const router = express.Router();
const tempalteCategoryService = require('../../Services/Config/tempaltecategory');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(tempalteCategoryService.get))
    .post('/create', tempalteCategoryService.validate(), asyncHandler(tempalteCategoryService.create))
    .put('/update', tempalteCategoryService.validate(), asyncHandler(tempalteCategoryService.update))


module.exports = router;