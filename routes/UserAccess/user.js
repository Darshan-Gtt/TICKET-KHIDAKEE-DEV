const express = require('express');
const router = express.Router();
const userService = require('../../Services/UserAccess/user');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(userService.get))
    .post('/create', userService.validate(), asyncHandler(userService.create))
    .put('/update', userService.validate(), asyncHandler(userService.update))
    .post('/getForms', asyncHandler(userService.getForms))
	.post('/changePassword',asyncHandler(userService.changePassword))
    .post('/forgetChangePassword',asyncHandler(userService.forgetChangePassword))
    .post('/sendOTP',asyncHandler(userService.sendOTP))
    .post('/verifyOTP',asyncHandler(userService.verifyOTP))
	.post('/resendEmail',asyncHandler(userService.resendEmail))
	
	.post('/getUnmappedScheduledEvents',asyncHandler(userService.getUnmappedScheduledEvents))
	.post('/getMappedScheduledEvents',asyncHandler(userService.getMappedScheduledEvents))
	.post('/mapEvents',asyncHandler(userService.mapEvents))
	.post('/unMapEvents',asyncHandler(userService.unMapEvents))

module.exports = router;