const express = require('express');
const router = express.Router();
const couponCategoryMappingService = require('../../Services/CouponModule/couponCategoryMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(couponCategoryMappingService.get))
    .post('/create', couponCategoryMappingService.validate(), asyncHandler(couponCategoryMappingService.create))
    .put('/update', couponCategoryMappingService.validate(), asyncHandler(couponCategoryMappingService.update))

module.exports = router;