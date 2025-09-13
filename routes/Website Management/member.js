const express = require('express');
const router = express.Router();
const memberService = require('../../Services/Website Management/member');
const asyncHandler = require("../../utilities/asyncHandler");

router
    .post('/get', asyncHandler(memberService.get))
    .post('/create', asyncHandler(memberService.create))
    .put('/update', asyncHandler(memberService.update))
    .post('/logout', asyncHandler(memberService.logout))
    .post('/profileVerifyOTP', asyncHandler(memberService.profileVerifyOTP))
	.post('/createAdditionalMember', asyncHandler(memberService.createAdditionalMember))
.post('/profileOTP', asyncHandler(memberService.profileOTP))

module.exports = router;