const express = require('express');
const router = express.Router();
const extraInformationMappingService = require('../../Services/Website Management/extraInformationMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(extraInformationMappingService.get))
.post('/create',extraInformationMappingService.validate(),asyncHandler(extraInformationMappingService.create))
.put('/update',extraInformationMappingService.validate(),asyncHandler(extraInformationMappingService.update))
.post('/addBulk',asyncHandler(extraInformationMappingService.addBulk))



module.exports = router;