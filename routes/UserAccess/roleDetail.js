const express = require('express');
const router = express.Router();
const roleDetailService = require('../../Services/UserAccess/roleDetail');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(roleDetailService.get))
    .post('/addBulk', asyncHandler(roleDetailService.addBulk))
    .post('/getData', asyncHandler(roleDetailService.getMappingData))
    .post('/checkAccess', asyncHandler(roleDetailService.checkAccess))
	//.post('/getOrganizerMappingData', roleDetailService.getOrganizerMappingData)
module.exports = router;