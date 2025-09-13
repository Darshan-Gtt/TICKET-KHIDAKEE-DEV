const express = require('express');
const router = express.Router();
const couponService = require('../../Services/CouponModule/coupon');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(couponService.get))
.post('/create',couponService.validate(),asyncHandler(couponService.create))
.put('/update',couponService.validate(),asyncHandler(couponService.update))
.post('/getMembershipWithCoupon',couponService.validate(),asyncHandler(couponService.getMembershipWithCoupon))
.post('/clearMembershipCoupon',couponService.validate(),asyncHandler(couponService.clearMembershipCoupon))

module.exports = router;