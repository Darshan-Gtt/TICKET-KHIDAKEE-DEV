const express = require('express');
const router = express.Router();
const adBannerMasterService = require('../../Services/Website Management/adBannerMaster');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(adBannerMasterService.get))
.post('/create',adBannerMasterService.validate(),asyncHandler(adBannerMasterService.create))
.put('/update',adBannerMasterService.validate(),asyncHandler(adBannerMasterService.update))
.put('/updateBannerAndReschedule',asyncHandler(adBannerMasterService.updateBannerAndReschedule))
.post('/createBannerAndReschedule',asyncHandler(adBannerMasterService.createBannerAndReschedule))
.post('/getBannersWithEvents',asyncHandler(adBannerMasterService.getBannersWithEvents))

module.exports = router;