const express = require('express');
const router = express.Router();
const couponMasterService = require('../../Services/Masters/coupon');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(couponMasterService.get))
.post('/create',couponMasterService.validate(),asyncHandler(couponMasterService.create))
.put('/update',couponMasterService.validate(),asyncHandler(couponMasterService.update))


module.exports = router;