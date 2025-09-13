const express = require('express');
const router = express.Router();
const couponTypeMasterService = require('../../Services/CouponModule/couponType');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(couponTypeMasterService.get))
.post('/create',couponTypeMasterService.validate(),asyncHandler(couponTypeMasterService.create))
.put('/update',couponTypeMasterService.validate(),asyncHandler(couponTypeMasterService.update))


module.exports = router;