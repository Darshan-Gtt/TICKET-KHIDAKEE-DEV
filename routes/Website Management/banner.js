const express = require('express');
const router = express.Router();
const bannerMasterService = require('../../Services/Website Management/banner');
const asyncHandler = require("../../utilities/asyncHandler");



router.post('/get', asyncHandler(bannerMasterService.get))
router.post('/create', bannerMasterService.validate(), asyncHandler(bannerMasterService.createBanner))
router.put('/update', bannerMasterService.validate(), asyncHandler(bannerMasterService.updateBanner))
router.post('/createBanner', asyncHandler(bannerMasterService.createBanner))
router.put('/updateBanner', asyncHandler(bannerMasterService.updateBanner))
router.post('/getunmappedBanner', asyncHandler(bannerMasterService.getunmappedBanner))

module.exports = router;