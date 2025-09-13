const express = require('express');
const router = express.Router();
const websiteSectionManagementService = require('../../Services/Website Management/websiteSectionManagement');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(websiteSectionManagementService.get))
    .post('/create', websiteSectionManagementService.validate(), asyncHandler(websiteSectionManagementService.create))
    .put('/update', websiteSectionManagementService.validate(), asyncHandler(websiteSectionManagementService.update))
	.post('/getMappingData', asyncHandler(websiteSectionManagementService.getMappingData))

module.exports = router;