const express = require('express');
const router = express.Router();
const extraInformationService = require('../../Services/Website Management/extraInformation');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(extraInformationService.get))
.post('/create',extraInformationService.validate(),asyncHandler(extraInformationService.create))
.put('/update',extraInformationService.validate(),asyncHandler(extraInformationService.update))
.post('/createWithUniqueTitle',asyncHandler(extraInformationService.createWithUniqueTitle))
.put('/updateWithUniqueTitle',asyncHandler(extraInformationService.updateWithUniqueTitle))


module.exports = router;