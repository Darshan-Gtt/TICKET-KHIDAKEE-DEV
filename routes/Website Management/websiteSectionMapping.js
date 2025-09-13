const express = require('express');
const router = express.Router();
const websiteSectionMappingService = require('../../Services/Website Management/websiteSectionMapping');
const asyncHandler = require("../../utilities/asyncHandler");

router
.post('/get',asyncHandler(websiteSectionMappingService.get))
.post('/create',websiteSectionMappingService.validate(),asyncHandler(websiteSectionMappingService.create))
.put('/update',websiteSectionMappingService.validate(),asyncHandler(websiteSectionMappingService.update))
.post('/saveSectionWithMappings',asyncHandler(websiteSectionMappingService.saveSectionWithMappings))
.put('/updateSectionWithMappings',asyncHandler(websiteSectionMappingService.updateSectionWithMappings))


module.exports = router;